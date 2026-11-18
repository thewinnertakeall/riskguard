from domain.entities.risk import Risk


def make(probability, impact):
    return Risk(
        id=1, code="RISK-001", name="x", description="",
        category="Safety", probability=probability, impact=impact,
    )


def test_classify_matches_persisted_labels():
    assert make(1, 1).classify() == "Low"        # score 1
    assert make(2, 3).classify() == "Medium"     # score 6
    assert make(3, 4).classify() == "High"       # score 12
    assert make(4, 5).classify() == "Critical"   # score 20
