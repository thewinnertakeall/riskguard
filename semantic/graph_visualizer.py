from pathlib import Path
from rdflib import Graph, URIRef, Literal
from rdflib.namespace import RDF, RDFS, OWL
from semantic.storage.rdf_storage import SPARQL_LOCK

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RDF_FILE = PROJECT_ROOT / "data" / "riskguard.ttl"
ONTOLOGY_FILE = PROJECT_ROOT / "semantic" / "ontology.ttl"

RG_NS = "http://riskguard.org/ontology#"

PREFIXES = """PREFIX rg: <http://riskguard.org/ontology#>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX owl: <http://www.w3.org/2002/07/owl#>
PREFIX xsd: <http://www.w3.org/2001/XMLSchema#>
"""

DOMAIN_CLASSES = {
    "Risk", "LowRisk", "MediumRisk", "HighRisk", "CriticalRisk",
    "Cause", "RootCause", "ImmediateCause", "ContributingFactor",
    "Control", "PreventiveControl", "DetectiveControl", "CorrectiveControl",
    "Incident", "Process", "Area", "Location"
}

IGNORED_TYPES = {
    str(OWL.Class), str(OWL.ObjectProperty), str(OWL.DatatypeProperty),
    str(OWL.Ontology), str(OWL.Restriction), str(RDFS.Class)
}


def _short_name(uri_or_val) -> str:
    s = str(uri_or_val)
    if "#" in s:
        return s.split("#")[-1]
    if "/" in s:
        parts = s.rstrip("/").split("/")
        if len(parts) >= 2 and parts[-2] in DOMAIN_CLASSES:
            return f"{parts[-2]}/{parts[-1]}"
        return parts[-1]
    return s


def _load_combined_graph() -> Graph:
    g = Graph()
    if ONTOLOGY_FILE.exists():
        g.parse(str(ONTOLOGY_FILE), format="turtle")
    if RDF_FILE.exists():
        g.parse(str(RDF_FILE), format="turtle")
    return g


def build_visual_graph() -> dict:
    g = _load_combined_graph()
    nodes_map = {}
    edges = []

    # Identificar instancias del dominio
    for s, _, o in g.triples((None, RDF.type, None)):
        if not isinstance(s, URIRef):
            continue
        o_str = str(o)
        if o_str in IGNORED_TYPES:
            continue
        type_short = _short_name(o)
        if type_short not in DOMAIN_CLASSES and not o_str.startswith(RG_NS):
            continue

        s_id = _short_name(s)
        if s_id not in nodes_map:
            nodes_map[s_id] = {
                "id": s_id,
                "uri": str(s),
                "type": type_short,
                "types": [type_short],
                "label": s_id,
                "properties": {}
            }
        elif type_short not in nodes_map[s_id]["types"]:
            nodes_map[s_id]["types"].append(type_short)
            # Priorizar subclase específica sobre clase padre
            if nodes_map[s_id]["type"] in ("Risk", "Cause", "Control"):
                nodes_map[s_id]["type"] = type_short

    # Extraer propiedades de datos y relaciones entre instancias
    for s, p, o in g:
        if not isinstance(s, URIRef):
            continue
        s_id = _short_name(s)
        if s_id not in nodes_map:
            continue

        pred = _short_name(p)
        if isinstance(o, Literal):
            val = str(o)
            nodes_map[s_id]["properties"][pred] = val
            if pred in ("code", "name", "title"):
                code = nodes_map[s_id]["properties"].get("code")
                title = (
                    nodes_map[s_id]["properties"].get("name")
                    or nodes_map[s_id]["properties"].get("title")
                )
                if code and title:
                    nodes_map[s_id]["label"] = f"{code}: {title}"
                elif title or code:
                    nodes_map[s_id]["label"] = title or code
        elif isinstance(o, URIRef) and p != RDF.type:
            o_id = _short_name(o)
            if o_id in nodes_map and pred != "mitigates":
                edges.append({
                    "id": f"{s_id}-{pred}-{o_id}",
                    "source": s_id,
                    "target": o_id,
                    "predicate": pred
                })

    return {
        "nodes": list(nodes_map.values()),
        "edges": edges,
        "total_triples": len(g)
    }


def execute_sparql_select(raw_query: str) -> dict:
    q = (raw_query or "").strip()
    if not q:
        raise ValueError("La consulta SPARQL está vacía.")

    upper = q.upper()
    for forbidden in ("INSERT", "DELETE", "DROP", "CLEAR", "LOAD", "CREATE", "COPY", "MOVE"):
        if forbidden in upper:
            raise ValueError(f"Operación no permitida en modo consulta: {forbidden}")

    full_query = q if "PREFIX RG:" in upper else f"{PREFIXES}\n{q}"
    g = _load_combined_graph()

    with SPARQL_LOCK:
        res = g.query(full_query)
        vars_list = [str(v) for v in (res.vars or [])]
        rows = []
        for row in res:
            row_dict = {}
            for var in vars_list:
                val = row.get(var)
                row_dict[var] = _short_name(val) if isinstance(val, URIRef) else (str(val) if val is not None else "—")
            rows.append(row_dict)

    return {
        "variables": vars_list,
        "rows": rows,
        "count": len(rows)
    }
