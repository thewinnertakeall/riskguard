"""Catálogo de las 7 consultas SPARQL del Parcial 1 (+1 sobre inferencia) y ejecutor seguro."""
import re
from semantic.graph_loader import load_graph, rg_ns
from semantic.reasoning import materialize

PREFIXES = ("PREFIX rg: <{RG}>\nPREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n"
            "PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>\n")

CATALOG = {
    "q1": {"title": "Todos los riesgos", "rf": "RF-10", "params": [], "query":
           "SELECT ?risk ?name ?score ?level WHERE { ?risk a rg:Risk ; rg:name ?name ; "
           "rg:riskScore ?score ; rg:riskLevel ?level . } ORDER BY DESC(?score)"},
    "q2": {"title": "Riesgos críticos (clase inferida CriticalRisk)", "rf": "RF-10", "params": [], "query":
           "SELECT ?risk ?name ?score WHERE { ?risk a rg:CriticalRisk ; rg:name ?name ; "
           "rg:riskScore ?score . } ORDER BY DESC(?score)"},
    "q3": {"title": "Causa, control e incidente de cada riesgo", "rf": "RF-08", "params": [], "query":
           "SELECT ?riskName ?causeName ?controlName ?incidentTitle WHERE { ?risk a rg:Risk ; "
           "rg:name ?riskName ; rg:hasCause ?cause ; rg:hasControl ?control ; rg:hasIncident ?incident . "
           "?cause rg:name ?causeName . ?control rg:name ?controlName . ?incident rg:title ?incidentTitle . }"},
    "q4": {"title": "Riesgos sin control asociado", "rf": "RF-10", "params": [], "query":
           "SELECT ?risk ?name WHERE { ?risk a rg:Risk ; rg:name ?name . "
           "FILTER NOT EXISTS { ?risk rg:hasControl ?c } }"},
    "q5": {"title": "Riesgos de un proceso (parámetro: nombre contiene...)", "rf": "RF-10",
           "params": ["process"], "query":
           "SELECT ?risk ?name ?level WHERE { ?risk a rg:Risk ; rg:name ?name ; rg:riskLevel ?level ; "
           "rg:belongsToProcess ?p . ?p rg:name ?pname . "
           "FILTER(CONTAINS(LCASE(STR(?pname)), LCASE(\"{PROCESS}\"))) }"},
    "q6": {"title": "Causas asociadas a múltiples riesgos", "rf": "RF-10", "params": [], "query":
           "SELECT ?cause ?causeName (COUNT(?risk) AS ?totalRiesgos) WHERE { ?risk rg:hasCause ?cause . "
           "?cause rg:name ?causeName . } GROUP BY ?cause ?causeName HAVING (COUNT(?risk) > 1)"},
    "q7": {"title": "Controles de riesgos críticos (menor efectividad primero)", "rf": "RF-10",
           "params": [], "query":
           "SELECT ?control ?controlName ?effectiveness WHERE { ?risk a rg:CriticalRisk ; "
           "rg:hasControl ?control . ?control rg:name ?controlName ; rg:effectiveness ?effectiveness . } "
           "ORDER BY ASC(?effectiveness)"},
    "q8": {"title": "Riesgos prioritarios inferidos (PriorityRisk)", "rf": "RF-02", "params": [], "query":
           "SELECT ?risk ?name ?score WHERE { ?risk a rg:PriorityRisk ; rg:name ?name ; "
           "rg:riskScore ?score . } ORDER BY DESC(?score)"},
}
MAX_ROWS = 500


def _graph():
    g = load_graph()
    materialize(g)
    return g


def _exec(g, text):
    res = g.query(text)
    if res.type == "ASK":
        return {"vars": ["ask"], "rows": [{"ask": bool(res.askAnswer)}], "count": 1}
    names = [str(v) for v in res.vars]
    rows = []
    for row in res:
        rows.append({n: (str(row[v]) if row[v] is not None else None) for n, v in zip(names, res.vars)})
        if len(rows) >= MAX_ROWS:
            break
    return {"vars": names, "rows": rows, "count": len(rows)}


def list_queries():
    rg = str(rg_ns(load_graph()))
    return [{"id": k, "title": v["title"], "rf": v["rf"], "params": v["params"],
             "query": (PREFIXES + v["query"]).replace("{RG}", rg)} for k, v in CATALOG.items()]


def run(query_id, params=None):
    spec = CATALOG[query_id]
    g = _graph()
    text = (PREFIXES + spec["query"]).replace("{RG}", str(rg_ns(g)))
    if "process" in spec["params"]:
        val = str((params or {}).get("process", "")).replace("\\", "").replace('"', "")
        text = text.replace("{PROCESS}", val)
    return _exec(g, text)


def run_custom(text):
    if re.search(r"\b(SERVICE|INSERT|DELETE|LOAD|CLEAR|DROP)\b", text, re.I):
        raise ValueError("Solo se permiten consultas de lectura (SELECT/ASK).")
    g = _graph()
    return _exec(g, (PREFIXES.replace("{RG}", str(rg_ns(g)))) + text)

