"""ProfileRecommendationAgent: consulta RDF con SPARQL y recomienda según el perfil."""
from semantic.graph_loader import load_graph, rg_ns, display, risk_code
from semantic.feedback_store import FeedbackStore
from agents.user_profile_agent import UserProfileAgent

SPARQL = """
PREFIX rg: <{RG}>
PREFIX rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT DISTINCT ?risk ?name ?cat ?score ?level WHERE {
  ?risk rdf:type/rdfs:subClassOf* rg:Risk ;
        rg:name ?name ; rg:category ?cat ;
        rg:riskScore ?score ; rg:riskLevel ?level .
}
"""


class ProfileRecommendationAgent:
    name = "ProfileRecommendationAgent"

    def __init__(self, store=None, profile_agent=None):
        self.store = store or FeedbackStore()
        self.profile_agent = profile_agent or UserProfileAgent(self.store)

    def analyze(self, context):
        code = context["user_code"]
        top_k = int(context.get("top_k", 5))
        profile = context.get("user_profile") or self.profile_agent.analyze({"user_code": code})
        g = load_graph()
        rg = rg_ns(g)
        interests = {i.lower() for i in profile["interests"]}
        areas = {a.lower() for a in profile["area"]}
        procs = {p.lower() for p in profile["process"]}
        weights, ratings = profile["learned_weights"], profile["ratings"]
        recs, excluded = [], []
        for risk, name, cat, score, level in g.query(SPARQL.replace("{RG}", str(rg))):
            rc, cat, score = risk_code(g, rg, risk), str(cat), int(score)
            if ratings.get(rc, 0) < 0:
                excluded.append(rc)
                continue
            aff, why = round(score / 25, 2), [f"severidad {score}/25"]
            if cat.lower() in interests:
                aff += 2
                why.append(f"categoría de interés: {cat}")
            w = weights.get(cat, 0)
            if w:
                aff += 0.75 * w
                why.append(f"aprendido de tus calificaciones ({w:+d})")
            r_areas = {display(g, o).lower() for o in g.objects(risk, rg.belongsToArea)}
            r_procs = {display(g, o).lower() for o in g.objects(risk, rg.belongsToProcess)}
            if areas & r_areas:
                aff += 1.5
                why.append("coincide con tu área")
            if procs & r_procs:
                aff += 1.5
                why.append("coincide con tu proceso")
            recs.append({"code": rc, "name": str(name), "category": cat, "risk_level": str(level),
                         "risk_score": score, "affinity": round(aff, 2),
                         "user_rating": ratings.get(rc), "reasons": why})
        recs.sort(key=lambda r: (-r["affinity"], -r["risk_score"]))
        return {"agent": self.name, "user_code": code, "profile": profile,
                "recommendations": recs[:top_k], "excluded_disliked": excluded}

