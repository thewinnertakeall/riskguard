from domain.entities.risk import Risk
from application.services.risk_service import RiskService

class FakeRiskRepository:
    def __init__(self):
        self.risks = [
            Risk(
                id=1,
                code="RISK-001",
                name="Electrical contact",
                probability=4,
                impact=5,
                description="Electrical contact risk",
                category="Safety"
            )
        ]

    def find_by_code(self, code: str):
        for r in self.risks:
            if r.code == code:
                return r
        return None

    def list_all(self):
        return self.risks

def test_risk_service_get_risk():
    service = RiskService(FakeRiskRepository())
    risk = service.get_risk("RISK-001")
    assert risk is not None
    assert risk.code == "RISK-001"
