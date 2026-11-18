#!/usr/bin/env python
"""Pobla data/riskguard_users.ttl: esquema de usuarios + datos de muestra."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from rdflib import Graph, Literal, Namespace, URIRef  # noqa: E402
from rdflib.namespace import OWL, RDF, RDFS, XSD  # noqa: E402

from semantic.storage import RDFStorage  # noqa: E402

try:
    from semantic.sql_to_rdf import entity_uri
    ORIGIN = "semantic.sql_to_rdf"
except Exception:
    def entity_uri(kind, code):
        return URIRef(f"http://riskguard.org/data/{kind}/{code}")
    ORIGIN = "fallback"

R = Namespace("http://riskguard.org/ontology#")
USERS_FILE = ROOT / "data" / "riskguard_users.ttl"

SAMPLE_USERS = [
    ("USR-001", "Ana Torres", "Risk Analyst"),
    ("USR-002", "Carlos Ruiz", "Safety Officer"),
    ("USR-003", "María Gómez", "Compliance Auditor"),
    ("USR-004", "Luis Herrera", "Process Owner"),
    ("USR-005", "Sofía Díaz", "Security Lead"),
]


def build_schema(g):
    g.bind("rg", R)
    g.bind("owl", OWL)
    for cls, label in ((R.User, "User"), (R.Content, "Content")):
        g.add((cls, RDF.type, OWL.Class))
        g.add((cls, RDFS.label, Literal(label)))
    for cls in (R.Risk, R.Control, R.Incident):
        g.add((cls, RDFS.subClassOf, R.Content))
    for prop, kind, rng in (
        (R.role, OWL.DatatypeProperty, XSD.string),
        (R.interestedInCategory, OWL.DatatypeProperty, XSD.string),
        (R.worksInArea, OWL.ObjectProperty, R.Area),
        (R.responsibleFor, OWL.ObjectProperty, R.Process),
        (R.hasViewed, OWL.ObjectProperty, R.Content),
    ):
        g.add((prop, RDF.type, kind))
        g.add((prop, RDFS.domain, R.User))
        g.add((prop, RDFS.range, rng))


def build_users(g, content):
    areas = sorted(content.subjects(RDF.type, R.Area), key=str)
    processes = sorted(content.subjects(RDF.type, R.Process), key=str)
    risks = sorted(content.subjects(RDF.type, R.Risk), key=str)
    category = {}
    for risk in risks:
        value = content.value(risk, R.category)
        if value is not None:
            category[risk] = str(value)
    categories = sorted(set(category.values()))

    for i, (code, name, role) in enumerate(SAMPLE_USERS):
        user = entity_uri("user", code)
        g.add((user, RDF.type, R.User))
        g.add((user, R.code, Literal(code)))
        g.add((user, R.name, Literal(name)))
        g.add((user, R.role, Literal(role)))
        if areas:
            g.add((user, R.worksInArea, areas[i % len(areas)]))
        if processes:
            g.add((user, R.responsibleFor, processes[i % len(processes)]))
        interests = set()
        if categories:
            interests = {categories[(i + k) % len(categories)] for k in range(2)}
        for cat in sorted(interests):
            g.add((user, R.interestedInCategory, Literal(cat)))
        for risk in [r for r in risks if category.get(r) in interests][:2]:
            g.add((user, R.hasViewed, risk))
    return len(SAMPLE_USERS)


def main():
    content = RDFStorage().load()
    if not any(content.subjects(RDF.type, R.Risk)):
        raise SystemExit("El namespace no coincide con data/riskguard.ttl")
    g = Graph()
    build_schema(g)
    users = build_users(g, content)
    result = RDFStorage(USERS_FILE).save(g, source="populate_user_profiles")
    print(f"Usuarios      : {users}")
    print(f"Triples       : {result['triples']}")
    print(f"Archivo       : {result['rdf_file']}")
    print(f"SHA-256       : {result['sha256']}")
    print(f"entity_uri de : {ORIGIN}")


if __name__ == "__main__":
    main()
