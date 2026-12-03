"""Razonamiento: axiomas OWL (equivalentClass con restricción sobre riskScore) + reglas
equivalentes materializadas con SPARQL/Python (OWL-RL no soporta facetas de datatype).
Uso: python -m semantic.reasoning"""
from itertools import combinations
from rdflib import BNode, Graph, Literal, OWL, RDF, RDFS, XSD
from rdflib.collection import Collection
from semantic.graph_loader import INFERRED_FILE, load_graph, rg_ns, risk_code

LEVELS = [("LowRisk", "Low", 1, 4), ("MediumRisk", "Medium", 5, 9),
          ("HighRisk", "High", 10, 16), ("CriticalRisk", "Critical", 17, 25)]
PRIORITY_MIN = 10  # High o Critical -> requiere atención prioritaria (RF-02)


def _axioms(out, rg):
    names = [c for c, *_ in LEVELS]
    for cname, _, lo, hi in LEVELS:
        cls = rg[cname]
        out.add((cls, RDF.type, OWL.Class))
        out.add((cls, RDFS.subClassOf, rg.Risk))
        f1, f2, lst, dt, res = BNode(), BNode(), BNode(), BNode(), BNode()
        out.add((f1, XSD["minInclusive"], Literal(lo)))
        out.add((f2, XSD["maxInclusive"], Literal(hi)))
        Collection(out, lst, [f1, f2])
        out.add((dt, RDF.type, RDFS.Datatype))
        out.add((dt, OWL.onDatatype, XSD.integer))
        out.add((dt, OWL.withRestrictions, lst))
        out.add((res, RDF.type, OWL.Restriction))
        out.add((res, OWL.onProperty, rg.riskScore))
        out.add((res, OWL.someValuesFrom, dt))
        out.add((cls, OWL.equivalentClass, res))
    for a, b in combinations(names, 2):
        out.add((rg[a], OWL.disjointWith, rg[b]))
    for extra in ("PriorityRisk", "UncontrolledRisk"):
        out.add((rg[extra], RDF.type, OWL.Class))
        out.add((rg[extra], RDFS.subClassOf, rg.Risk))


def infer(base):
    rg = rg_ns(base)
    out = Graph()
    out.bind("rg", rg)
    _axioms(out, rg)
    for risk, score in base.subject_objects(rg.riskScore):
        s = int(score)
        for cname, _, lo, hi in LEVELS:
            if lo <= s <= hi:
                out.add((risk, RDF.type, rg[cname]))
        if s >= PRIORITY_MIN:
            out.add((risk, RDF.type, rg.PriorityRisk))
        if (risk, rg.hasControl, None) not in base:   # regla de mundo cerrado
            out.add((risk, RDF.type, rg.UncontrolledRisk))
    for risk, ctrl in base.subject_objects(rg.hasControl):   # inversa: mitigates
        out.add((ctrl, rg.mitigates, risk))
    return out


def materialize(g):
    inf = infer(g)
    for t in inf:
        g.add(t)
    return inf


def report(base=None):
    base = base or load_graph()
    rg = rg_ns(base)
    inf = infer(base)
    classes = {c: [] for c in [x[0] for x in LEVELS] + ["PriorityRisk", "UncontrolledRisk"]}
    for c in classes:
        classes[c] = sorted(risk_code(base, rg, r) for r in inf.subjects(RDF.type, rg[c]))
    mism = []
    for r, score in base.subject_objects(rg.riskScore):
        exp = next((lvl for _, lvl, lo, hi in LEVELS if lo <= int(score) <= hi), None)
        stored = base.value(r, rg.riskLevel)
        if stored is not None and exp and str(stored).lower() != exp.lower():
            mism.append({"code": risk_code(base, rg, r), "score": int(score),
                         "stored_level": str(stored), "inferred_level": exp})
    return {"inferred_triples": len(inf), "classes": classes, "mismatches": mism}


if __name__ == "__main__":
    g = load_graph()
    inf = infer(g)
    inf.serialize(destination=str(INFERRED_FILE), format="turtle")
    rep = report(g)
    print(f"Triples inferidos: {rep['inferred_triples']} -> {INFERRED_FILE}")
    for c, codes in rep["classes"].items():
        print(f"  {c}: {codes}")
    print("Inconsistencias nivel guardado vs inferido:", rep["mismatches"] or "ninguna")
