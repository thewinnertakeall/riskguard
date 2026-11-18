from pathlib import Path

import pytest
from rdflib import Graph, Literal, Namespace
from rdflib.namespace import RDF

from semantic.storage import RDFStorage


RG = Namespace("http://riskguard.org/ontology#")


def create_test_graph():
    graph = Graph()
    graph.bind("rg", RG)

    risk = RG["risk/RISK-TEST-001"]

    graph.add((risk, RDF.type, RG.Risk))
    graph.add((risk, RG.code, Literal("RISK-TEST-001")))
    graph.add((risk, RG.name, Literal("Test risk")))

    return graph


def test_save_and_load_rdf(tmp_path):
    rdf_file = tmp_path / "riskguard.ttl"
    storage = RDFStorage(rdf_file)

    graph = create_test_graph()

    result = storage.save(graph)

    assert result["success"] is True
    assert result["triples"] == 3
    assert rdf_file.exists()

    recovered = storage.load()

    assert len(recovered) == 3
    assert (
        RG["risk/RISK-TEST-001"],
        RG.code,
        Literal("RISK-TEST-001")
    ) in recovered


def test_storage_status(tmp_path):
    storage = RDFStorage(tmp_path / "riskguard.ttl")

    assert storage.status()["status"] == "missing"

    storage.save(create_test_graph())

    status = storage.status()

    assert status["success"] is True
    assert status["status"] == "available"
    assert status["triples"] == 3


def test_missing_file_raises_error(tmp_path):
    storage = RDFStorage(tmp_path / "missing.ttl")

    with pytest.raises(FileNotFoundError):
        storage.load()


def test_invalid_graph_type_is_rejected(tmp_path):
    storage = RDFStorage(tmp_path / "riskguard.ttl")

    with pytest.raises(TypeError):
        storage.save("not an RDF graph")


def test_existing_graph_is_replaced(tmp_path):
    rdf_file = tmp_path / "riskguard.ttl"
    storage = RDFStorage(rdf_file)

    storage.save(create_test_graph())

    new_graph = Graph()
    new_graph.add((
        RG["risk/RISK-TEST-002"],
        RDF.type,
        RG.Risk
    ))

    storage.save(new_graph)

    recovered = storage.load()

    assert len(recovered) == 1
    assert (
        RG["risk/RISK-TEST-002"],
        RDF.type,
        RG.Risk
    ) in recovered
