import pytest
from rdflib import Graph, Literal, URIRef
from rdflib.namespace import RDF

from semantic.recommendation import RecommendationService
from semantic.storage import RDFStorage

RG = "http://riskguard.org/ontology#"


def t(name):
    return URIRef(RG + name)


def e(kind, code):
    return URIRef(f"http://riskguard.org/data/{kind}/{code}")


@pytest.fixture
def service(tmp_path):
    content = Graph()
    area1, area2 = e("area", "A1"), e("area", "A2")
    for area, name in ((area1, "Planta"), (area2, "Oficina")):
        content.add((area, RDF.type, t("Area")))
        content.add((area, t("name"), Literal(name)))
    risks = [
        ("RISK-001", area1, "Safety", 20, "Critical"),
        ("RISK-002", area2, "Safety", 6, "Medium"),
        ("RISK-003", area1, "Finance", 9, "Medium"),
    ]
    for code, area, cat, score, level in risks:
        r = e("risk", code)
        content.add((r, RDF.type, t("Risk")))
        content.add((r, t("code"), Literal(code)))
        content.add((r, t("name"), Literal(f"Riesgo {code}")))
        content.add((r, t("category"), Literal(cat)))
        content.add((r, t("riskScore"), Literal(score)))
        content.add((r, t("riskLevel"), Literal(level)))
        content.add((r, t("belongsToArea"), area))

    users = Graph()
    u = e("user", "USR-X")
    users.add((u, RDF.type, t("User")))
    users.add((u, t("code"), Literal("USR-X")))
    users.add((u, t("name"), Literal("Ana Test")))
    users.add((u, t("worksInArea"), area1))
    users.add((u, t("interestedInCategory"), Literal("Safety")))
    users.add((u, t("hasViewed"), e("risk", "RISK-003")))

    content_store = RDFStorage(tmp_path / "content.ttl")
    users_store = RDFStorage(tmp_path / "users.ttl")
    content_store.save(content)
    users_store.save(users)
    return RecommendationService(content_store, users_store)


def test_profile_is_retrieved(service):
    profile = service.get_profile("USR-X")
    assert profile["name"] == "Ana Test"
    assert profile["areaName"] == "Planta"
    assert profile["interests"] == "Safety"


def test_recommendations_are_ranked_and_exclude_viewed(service):
    rows = service.recommend("USR-X")
    assert [r["riskCode"] for r in rows] == ["RISK-001", "RISK-002"]
    assert [r["matchScore"] for r in rows] == [3, 1]


def test_unknown_user_gets_no_recommendations(service):
    assert service.recommend("NO-EXISTE") == []


def test_invalid_user_code_is_rejected(service):
    with pytest.raises(ValueError):
        service.recommend('USR-X" } # inyección')


def test_reasons_are_clean(service):
    rows = {r["riskCode"]: r["reasons"] for r in service.recommend("USR-X")}
    assert rows["RISK-001"] == "área, categoría"
    assert rows["RISK-002"] == "categoría"
