from domain.entities.risk import Risk

def test_risk_classification():
    risk = Risk(
        id=1,
        code="RISK-001",
        name="Electrical contact",
        probability=4,
        impact=5,
        description="Electrical contact risk",
        category="Safety"
    )
    assert risk.score.value == 20
