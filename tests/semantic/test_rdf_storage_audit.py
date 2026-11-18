from rdflib import Graph, Literal, URIRef

from semantic.storage import RDFStorage

RG = "http://riskguard.org/ontology#"


def make_graph(n=1):
    g = Graph()
    for i in range(n):
        g.add((URIRef(f"{RG}risk/RISK-{i:03d}"),
               URIRef(RG + "name"), Literal(f"Riesgo {i}")))
    return g


def test_save_writes_audit_entry(tmp_path):
    s = RDFStorage(tmp_path / "riskguard.ttl")
    r = s.save(make_graph(2), source="test")
    assert r["audit_seq"] == 1
    last = s.history()[-1]
    assert last["sha256"] == r["sha256"]
    assert last["source"] == "test"


def test_integrity_detects_manual_edit(tmp_path):
    s = RDFStorage(tmp_path / "riskguard.ttl")
    s.save(make_graph())
    assert s.verify_integrity()["status"] == "ok"
    s.rdf_file.write_text(s.rdf_file.read_text() + "\n# manipulado\n")
    assert s.verify_integrity()["status"] == "modified_outside_storage"


def test_audit_chain_detects_tampering(tmp_path):
    s = RDFStorage(tmp_path / "riskguard.ttl")
    s.save(make_graph(1))
    s.save(make_graph(2))
    lines = s.audit_file.read_text().splitlines()
    lines[0] = lines[0].replace('"triples": 1', '"triples": 99')
    s.audit_file.write_text("\n".join(lines) + "\n")
    assert s.verify_integrity()["status"] == "audit_chain_broken"


def test_backup_rotation_and_restore(tmp_path):
    s = RDFStorage(tmp_path / "riskguard.ttl", max_backups=2)
    for n in range(1, 5):
        s.save(make_graph(n))
    assert len(s.list_backups()) == 2
    assert s.restore()["triples"] == 3


def test_unchanged_save_creates_no_backup(tmp_path):
    s = RDFStorage(tmp_path / "riskguard.ttl")
    s.save(make_graph(2))
    r = s.save(make_graph(2))
    assert r["unchanged"] is True
    assert s.list_backups() == []
