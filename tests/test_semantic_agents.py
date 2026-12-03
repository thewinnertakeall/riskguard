import pytest
from rdflib import RDF
from semantic.feedback_store import FeedbackStore
from semantic.graph_loader import load_graph, rg_ns
from semantic.reasoning import infer, report
from semantic import sparql_catalog
from agents.user_profile_agent import UserProfileAgent, user_nodes, risk_categories
from agents.profile_recommendation_agent import ProfileRecommendationAgent


@pytest.fixture
def agents(tmp_path):
    store = FeedbackStore(tmp_path / "fb.ttl")
    pa = UserProfileAgent(store)
    return store, pa, ProfileRecommendationAgent(store, pa)


@pytest.fixture
def user():
    codes = sorted(user_nodes(load_graph()))
    assert codes, "No hay perfiles en data/riskguard_users.ttl"
    return codes[0]


def test_critical_inferred_matches_threshold():
    g = load_graph(); rg = rg_ns(g)
    for r in infer(g).subjects(RDF.type, rg.CriticalRisk):
        assert int(g.value(r, rg.riskScore)) >= 17


def test_every_catalog_query_runs():
    for qid, spec in sparql_catalog.CATALOG.items():
        out = sparql_catalog.run(qid, {"process": "a"} if spec["params"] else None)
        assert "rows" in out


def test_q2_equals_inference():
    assert sparql_catalog.run("q2")["count"] == len(report()["classes"]["CriticalRisk"])


def test_custom_query_rejects_writes():
    with pytest.raises(ValueError):
        sparql_catalog.run_custom("DELETE WHERE { ?s ?p ?o }")


def test_recommendations_sorted(agents, user):
    _, _, rec = agents
    recs = rec.analyze({"user_code": user, "top_k": 5})["recommendations"]
    assert 0 < len(recs) <= 5
    assert [r["affinity"] for r in recs] == sorted((r["affinity"] for r in recs), reverse=True)


def test_dislike_excludes_risk(agents, user):
    _, pa, rec = agents
    top = rec.analyze({"user_code": user})["recommendations"][0]["code"]
    pa.record_interaction(user, top, -1)
    after = rec.analyze({"user_code": user, "top_k": 50})
    assert top not in [r["code"] for r in after["recommendations"]]
    assert top in after["excluded_disliked"]


def test_likes_raise_affinity_of_category(agents, user):
    _, pa, rec = agents
    g = load_graph(); cats = risk_categories(g, rg_ns(g))
    interests = {i.lower() for i in pa.analyze({"user_code": user})["interests"]}
    target = next((c for c in sorted(set(cats.values())) if c.lower() not in interests), None)
    if target is None:
        pytest.skip("El usuario ya tiene todas las categorías como interés")
    liked = [c for c, cat in cats.items() if cat == target][:2]
    before = {r["code"]: r["affinity"] for r in rec.analyze({"user_code": user, "top_k": 100})["recommendations"]}
    for c in liked:
        profile = pa.record_interaction(user, c, 1)
    assert profile["learned_weights"][target] > 0
    after = {r["code"]: r["affinity"] for r in rec.analyze({"user_code": user, "top_k": 100})["recommendations"]}
    assert all(after[c] > before[c] for c in liked)


def test_feedback_persisted_as_rdf(agents, user, tmp_path):
    store, pa, _ = agents
    risk = next(iter(risk_categories(load_graph(), rg_ns(load_graph()))))
    pa.record_interaction(user, risk, 1)
    reloaded = FeedbackStore(tmp_path / "fb.ttl")
    assert reloaded.ratings(user) == {risk: 1}


def test_unknown_risk_rejected(agents, user):
    with pytest.raises(ValueError):
        agents[1].record_interaction(user, "NO-EXISTE", 1)

