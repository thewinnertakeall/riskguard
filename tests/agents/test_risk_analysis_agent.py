from agents.agent_factory import AgentFactory
from agents.risk_analysis_agent import RiskAnalysisAgent
from agents.coordinator_agent import CoordinatorAgent


class FakeSemanticRepository:

    def __init__(self):
        self.calls = []

    def find_risk(self, code):
        self.calls.append("find_risk")
        return {
            "uri": "http://riskguard.org/resource/RISK-TEST",
            "code": code,
            "name": "Test risk",
            "description": "Test description",
            "category": "Technological",
            "probability": 4,
            "impact": 5,
            "score": 20,
            "level": "Critical",
            "status": "Active",
        }

    def get_causes(self, risk_uri):
        self.calls.append("get_causes")
        return []

    def get_controls(self, risk_uri):
        self.calls.append("get_controls")
        return []

    def get_incidents(self, risk_uri):
        self.calls.append("get_incidents")
        return []

    def get_inferred_status(self, risk_uri):
        self.calls.append("get_inferred_status")
        return {
            "critical": True,
            "priority": True,
            "priority_attention": True,
        }


def test_risk_agent_delegates_queries_to_repository():
    repository = FakeSemanticRepository()
    agent = RiskAnalysisAgent(repository)

    result = agent.analyze("RISK-TEST")

    assert result["success"] is True
    assert result["risk"]["code"] == "RISK-TEST"

    assert result["inferred"]["critical"] is True
    assert result["inferred"]["priority"] is True
    assert result["inferred"]["priority_attention"] is True

    assert repository.calls == [
        "find_risk",
        "get_causes",
        "get_controls",
        "get_incidents",
        "get_inferred_status",
    ]


def test_agent_factory_injects_semantic_repository():
    repository = FakeSemanticRepository()

    agent = AgentFactory.create(
        "risk",
        semantic_repository=repository
    )

    assert isinstance(agent, RiskAnalysisAgent)
    assert agent.semantic_repository is repository


def test_coordinator_receives_semantic_repository():
    repository = FakeSemanticRepository()

    coordinator = CoordinatorAgent(
        semantic_repository=repository
    )

    assert coordinator.semantic_repository is repository
