"""Siembra el catálogo con las fuentes reales. Idempotente (upsert por code)."""
import shutil, sqlite3, sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from rdflib import Graph
from app.dataset_catalog.domain.entities.dataset_source import build_dataset_source
from scripts.rf06.config import SOURCE_NAME, SOURCE_URL

DB = ROOT / "data" / "riskguard.db"
backup = ROOT / "data" / "backups" / f"riskguard.db.before-catalog-{datetime.now():%Y%m%d-%H%M%S}"
backup.parent.mkdir(exist_ok=True)
shutil.copy2(DB, backup)
print("copia:", backup)
con = sqlite3.connect(DB)


def triples(rel):
    return len(Graph().parse(ROOT / rel))


tablas = [t for (t,) in con.execute(
    "select name from sqlite_master where type='table' and name!='sqlite_sequence'")]
total = sum(con.execute(f'select count(*) from "{t}"').fetchone()[0] for t in tablas)
ext = con.execute("select count(*) from external_risk_data").fetchone()[0]

DATASETS = [
    ("DS-SQLITE-001", "Base operativa RiskGuard",
     "Riesgos, controles, incidentes, ISO 27001 y usuarios. Registros = filas totales.",
     "sqlite", "data/riskguard.db", total),
    ("DS-RDF-001", "Grafo de conocimiento de riesgos",
     "Riesgos, controles e incidentes sincronizados de SQL a RDF. Registros = tripletas.",
     "rdf", "data/riskguard.ttl", triples("data/riskguard.ttl")),
    ("DS-RDF-002", "Perfiles de usuario RDF",
     "Usuarios, roles, áreas e intereses para la recomendación SPARQL. Registros = tripletas.",
     "rdf", "data/riskguard_users.ttl", triples("data/riskguard_users.ttl")),
    ("DS-RDF-003", "Ontología RiskGuard",
     "Clases y propiedades OWL del dominio de riesgos. Registros = tripletas.",
     "rdf", "semantic/ontology.ttl", triples("semantic/ontology.ttl")),
    ("DS-RDF-004", "Ontología de recomendación",
     "Ontología de recomendación por perfil de usuario. Registros = tripletas.",
     "rdf", "semantic/recmind_ontology.ttl", triples("semantic/recmind_ontology.ttl")),
    ("DS-API-001", SOURCE_NAME,
     "Estadísticas públicas de riesgos laborales cargadas por el ETL RF-06; base del análisis RF-07.",
     "api", SOURCE_URL, ext),
]

now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")
for code, name, desc, stype, loc, n in DATASETS:
    build_dataset_source(stype, loc)
    con.execute(
        """insert into dataset_catalog
           (code,name,description,source_type,source_location,record_count,active,created_at,updated_at)
           values (?,?,?,?,?,?,1,?,?)
           on conflict(code) do update set record_count=excluded.record_count,
             updated_at=excluded.updated_at""",
        (code, name, desc, stype, loc, n, now, now))
    print(f"{code:14} {stype:7} {n:>7}  {loc}")
con.commit()
