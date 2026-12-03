"""Carga y utilidades comunes para los grafos RDF de RiskGuard."""
import re
from pathlib import Path
from rdflib import Graph, Literal, Namespace, RDF

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
BASE_FILES = [
    DATA / "riskguard.ttl",
    DATA / "riskguard_users.ttl",
    ROOT / "semantic" / "ontology.ttl",
    ROOT / "semantic" / "recmind_ontology.ttl",
]
FEEDBACK_FILE = DATA / "riskguard_feedback.ttl"
INFERRED_FILE = DATA / "riskguard_inferred.ttl"


def local(term):
    return re.split(r"[#/]", str(term).rstrip("/#"))[-1]


def display(g, term):
    """Texto legible: literal, su name/label, o el nombre local del URI."""
    if isinstance(term, Literal):
        return str(term)
    for p, o in g.predicate_objects(term):
        if local(p).lower() in {"name", "label"} and isinstance(o, Literal):
            return str(o)
    return local(term)


def load_graph(extra=()):
    g = Graph()
    for f in [*BASE_FILES, *extra]:
        if Path(f).exists():
            g.parse(str(f), format="turtle")
    return g


def rg_ns(g):
    for prefix, ns in g.namespaces():
        if prefix == "rg":
            return Namespace(str(ns))
    for _, o in g.subject_objects(RDF.type):
        if local(o) == "Risk":
            return Namespace(str(o)[: -len("Risk")])
    raise RuntimeError("No se encontró el namespace rg: en los TTL")


def risk_code(g, rg, risk):
    v = g.value(risk, rg.code)
    return str(v) if v is not None else local(risk)

