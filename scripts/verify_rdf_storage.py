#!/usr/bin/env python
"""Verificación del almacenamiento RDF de RiskGuard.

Uso:  python scripts/verify_rdf_storage.py [--etl]
  --etl  además ejecuta el ETL y comprueba que registra una entrada nueva
         (agrega una línea a la bitácora real).
"""
import os
import re
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from rdflib import Graph, Literal, URIRef  # noqa: E402

from semantic.storage import RDFStorage  # noqa: E402

RG = "http://riskguard.org/ontology#"
storage = RDFStorage()
results = []


def check(name, fn):
    try:
        results.append((True, name, fn() or ""))
    except Exception as exc:
        results.append((False, name, f"{type(exc).__name__}: {exc}"))


def single_class():
    hits = []
    skip = {"venv", "backups", "node_modules", ".git", "__pycache__"}
    for folder, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in skip]
        for f in files:
            if f.endswith(".py"):
                p = Path(folder) / f
                text = p.read_text(encoding="utf-8", errors="ignore")
                if re.search(r"^class RDFStorage\b", text, re.MULTILINE):
                    hits.append(str(p.relative_to(ROOT)))
    assert len(hits) == 1, f"se esperaba 1 clase, hay: {hits}"
    return hits[0]


def rdf_loads():
    g = storage.load()
    assert len(g) > 0, "el grafo está vacío"
    return f"{len(g)} triples, {len(set(g.subjects()))} sujetos"


def sparql_works():
    rows = storage.query(
        "SELECT (COUNT(?s) AS ?n) WHERE { ?s a ?c }"
    )
    n = int(rows[0]["n"])
    assert n > 0
    return f"{n} entidades tipadas"


def integrity_ok():
    v = storage.verify_integrity()
    assert v["status"] == "ok", v["status"]
    last = v["last_save"]
    return (f"{v['audit_entries']} entradas; último guardado "
            f"{last['timestamp']} ({last['source']}); "
            f"sha256 {last['sha256'][:16]}…")


def tamper_detection():
    with tempfile.TemporaryDirectory() as tmp:
        s = RDFStorage(Path(tmp) / "riskguard.ttl")
        s.save(storage.load(), source="verify")
        assert s.verify_integrity()["status"] == "ok"

        original = s.rdf_file.read_text(encoding="utf-8")
        s.rdf_file.write_text(original + "\n# alterado\n", encoding="utf-8")
        assert s.verify_integrity()["status"] == "modified_outside_storage"

        s.rdf_file.write_text(original, encoding="utf-8")
        assert s.verify_integrity()["status"] == "ok"

        lines = s.audit_file.read_text(encoding="utf-8").splitlines()
        lines[0] = lines[0].replace('"source": "verify"', '"source": "falso"')
        s.audit_file.write_text("\n".join(lines) + "\n", encoding="utf-8")
        assert s.verify_integrity()["status"] == "audit_chain_broken"
    return "detecta edición del .ttl y alteración de la bitácora"


def backups_and_restore():
    with tempfile.TemporaryDirectory() as tmp:
        s = RDFStorage(Path(tmp) / "riskguard.ttl", max_backups=2)
        base = storage.load()
        s.save(base)
        work = Graph()
        for t in base:
            work.add(t)
        for i in range(3):
            work.add((URIRef(f"{RG}verify/{i}"), URIRef(RG + "name"),
                      Literal(f"v{i}")))
            s.save(work)
        assert len(s.list_backups()) == 2, "la rotación no limitó a 2"
        restored = s.restore()["triples"]
        assert restored == len(base) + 2, restored
    return "rotación a 2 backups y restauración correcta"


def api_endpoints():
    from fastapi.testclient import TestClient

    from app.main import app

    c = TestClient(app)
    st = c.get("/api/semantic/status").json()
    assert st["success"] and st["integrity"] == "ok", st
    hist = c.get("/api/semantic/history?limit=5").json()["entries"]
    assert hist, "historial vacío"
    assert c.get("/api/semantic/integrity").json()["ok"] is True
    return f"status, history ({len(hist)}) e integrity responden"


def docs_exist():
    assert (ROOT / "docs" / "RDF_STORAGE.md").is_file()
    return "docs/RDF_STORAGE.md"


def pytest_semantic():
    r = subprocess.run(
        [sys.executable, "-m", "pytest", "-q", "tests/semantic"],
        cwd=ROOT, capture_output=True, text=True,
    )
    assert r.returncode == 0, r.stdout[-400:]
    return r.stdout.strip().splitlines()[-1]


def etl_registers():
    before = len(storage.history(limit=1000))
    r = subprocess.run(
        [sys.executable, "-m", "semantic.sql_to_rdf"],
        cwd=ROOT, capture_output=True, text=True,
    )
    assert r.returncode == 0, r.stderr[-400:]
    after = storage.history(limit=1000)
    assert len(after) == before + 1, "el ETL no registró entrada"
    assert after[-1]["source"] == "etl_sql_to_rdf"
    assert storage.verify_integrity()["status"] == "ok"
    return f"entrada #{after[-1]['seq']} registrada por el ETL"


def users_dataset():
    from semantic.recommendation import USERS_FILE
    s = RDFStorage(USERS_FILE)
    v = s.verify_integrity()
    assert v["status"] == "ok", v["status"]
    rows = s.query(
        "SELECT (COUNT(?u) AS ?n) WHERE "
        "{ ?u a <http://riskguard.org/ontology#User> }"
    )
    assert int(rows[0]["n"]) >= 1, "sin usuarios"
    return f"{rows[0]['n']} usuarios; integridad ok ({v['audit_entries']} entradas)"


def recommendations_work():
    from semantic.recommendation import RecommendationService
    svc = RecommendationService()
    code = svc.list_users()[0]["userCode"]
    rows = svc.recommend(code)
    assert rows, "sin recomendaciones"
    assert all(r["matchScore"] > 0 for r in rows)
    return f"{code}: {len(rows)} recomendaciones, primera {rows[0]['riskCode']}"


def jena_store():
    assert (ROOT / "data" / "tdb2").is_dir(), "ejecuta scripts/jena_load.sh"
    return "data/tdb2 presente"


check("Una sola clase RDFStorage", single_class)
check("El archivo RDF carga y tiene datos", rdf_loads)
check("Consulta SPARQL sobre el almacenamiento", sparql_works)
check("Integridad: archivo = último guardado registrado", integrity_ok)
check("Detección de manipulación (sandbox)", tamper_detection)
check("Backups rotativos y restauración (sandbox)", backups_and_restore)
check("Endpoints de la API", api_endpoints)
check("Documentación", docs_exist)
check("Dataset RDF de usuarios (integridad)", users_dataset)
check("Recomendaciones SPARQL", recommendations_work)
check("Triplestore Jena TDB2", jena_store)
check("Tests de tests/semantic", pytest_semantic)
if "--etl" in sys.argv:
    check("El ETL registra su guardado en la bitácora", etl_registers)

lines = [f"Verificación RDF — {datetime.now():%Y-%m-%d %H:%M:%S}", ""]
for ok, name, detail in results:
    lines.append(f"[{'PASS' if ok else 'FAIL'}] {name}")
    if detail:
        lines.append(f"       {detail}")
passed = sum(1 for ok, _, _ in results if ok)
lines += ["", f"Resultado: {passed}/{len(results)} comprobaciones superadas"]
report = "\n".join(lines)
print(report)
(ROOT / "docs" / "rdf_storage_verification.txt").write_text(
    report + "\n", encoding="utf-8")
sys.exit(0 if passed == len(results) else 1)
