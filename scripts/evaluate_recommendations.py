"""Evidencia de Pruebas y Evaluación: ¿el agente generaliza lo aprendido a riesgos NO calificados?"""
import sys, tempfile, datetime
from collections import Counter
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from semantic.feedback_store import FeedbackStore
from semantic.graph_loader import load_graph, rg_ns
from agents.user_profile_agent import UserProfileAgent, user_nodes, risk_categories
from agents.profile_recommendation_agent import ProfileRecommendationAgent

g = load_graph(); cats = risk_categories(g, rg_ns(g))
target = max(sorted(Counter(cats.values())), key=lambda c: Counter(cats.values())[c])
lines = [f"# Evaluación del sistema de recomendación ({datetime.date.today()})", "",
         f"Categoría objetivo: **{target}** (la de más riesgos). Por perfil: 2 likes a los riesgos de esa categoría "
         "peor rankeados + 1 dislike al mejor riesgo de otra categoría.", "",
         "Métrica: afinidad media de los riesgos de la categoría objetivo que NO fueron calificados "
         "(mide si el agente generaliza lo aprendido).", "",
         "| Perfil | Intereses | Likes | Afinidad no calificados antes | después | Δ | Dislike excluido |",
         "|---|---|---|---|---|---|---|"]
for u in sorted(user_nodes(g)):
    with tempfile.TemporaryDirectory() as d:
        store = FeedbackStore(Path(d) / "fb.ttl")
        pa = UserProfileAgent(store); rec = ProfileRecommendationAgent(store, pa)
        base = rec.analyze({"user_code": u, "top_k": 100})["recommendations"]
        in_t = [r["code"] for r in base if cats[r["code"]] == target]
        liked, unrated = in_t[-2:], in_t[:-2]
        other = next(r["code"] for r in base if cats[r["code"]] != target)
        for c in liked:
            pa.record_interaction(u, c, 1)
        pa.record_interaction(u, other, -1)
        after = rec.analyze({"user_code": u, "top_k": 100})
        aff = lambda recs: [r["affinity"] for r in recs if r["code"] in unrated]
        b = sum(aff(base)) / len(unrated); a = sum(aff(after["recommendations"])) / len(unrated)
        ok = other in after["excluded_disliked"]
        lines.append(f"| {u} | {', '.join(after['profile']['interests']) or '-'} | {len(liked)} | "
                     f"{b:.2f} | {a:.2f} | {a-b:+.2f} | {'Sí' if ok else 'NO'} |")
out = Path("docs/evidencias/evaluacion_recomendaciones.md")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines) + "\n")
print("\n".join(lines))
