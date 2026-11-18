from agents.base_agent import BaseAgent
from infrastructure.semantic.rdf_semantic_repository import (
    RDFSemanticRepository,
)


class RiskAnalysisAgent(BaseAgent):
    """
    Agent responsible for semantic analysis of occupational risks.

    Semantic queries and reasoning are delegated to the repository.
    """

    def __init__(self, semantic_repository=None):
        super().__init__("RiskAnalysisAgent")

        self.semantic_repository = (
            semantic_repository
            if semantic_repository is not None
            else RDFSemanticRepository()
        )

    def find_risk(self, risk_code):
        return self.semantic_repository.find_risk(risk_code)

    def get_causes(self, risk_uri):
        return self.semantic_repository.get_causes(risk_uri)

    def get_controls(self, risk_uri):
        return self.semantic_repository.get_controls(risk_uri)

    def get_incidents(self, risk_uri):
        return self.semantic_repository.get_incidents(risk_uri)

    def get_inferred_status(self, risk_uri):
        return self.semantic_repository.get_inferred_status(risk_uri)

    def analyze(self, risk_code):
        risk = self.find_risk(risk_code)

        if not risk:
            return {
                "success": False,
                "message": f"Risk {risk_code} was not found."
            }

        risk_uri = risk["uri"]

        causes = self.get_causes(risk_uri)
        controls = self.get_controls(risk_uri)
        incidents = self.get_incidents(risk_uri)
        inferred = self.get_inferred_status(risk_uri)

        return {
            "success": True,
            "agent": self.name,
            "risk": risk,
            "causes": causes,
            "controls": controls,
            "incidents": incidents,
            "inferred": inferred
        }


# ============================================================
# DISPLAY
# ============================================================

def display_analysis(result):

    print()
    print("=" * 70)
    print("RISKGUARD - RISK ANALYSIS AGENT")
    print("=" * 70)

    if not result["success"]:

        print(
            result["message"]
        )

        return


    risk = result["risk"]

    print()
    print("RISK")
    print("-" * 70)

    print(
        f"Code        : {risk['code']}"
    )

    print(
        f"Name        : {risk['name']}"
    )

    print(
        f"Category    : {risk['category']}"
    )

    print(
        f"Probability : {risk['probability']}"
    )

    print(
        f"Impact      : {risk['impact']}"
    )

    print(
        f"Score       : {risk['score']}"
    )

    print(
        f"Level       : {risk['level']}"
    )

    print(
        f"Status      : {risk['status']}"
    )


    print()
    print("CAUSES")
    print("-" * 70)

    for cause in result["causes"]:

        print(
            f"- {cause['name']} "
            f"({cause['type']})"
        )


    print()
    print("CONTROLS")
    print("-" * 70)

    for control in result["controls"]:

        print(
            f"- {control['name']}"
        )

        print(
            f"  Type: {control['type']}"
        )

        print(
            f"  Hierarchy: {control['hierarchy']}"
        )

        print(
            f"  Effectiveness: "
            f"{control['effectiveness']}"
        )


    print()
    print("INCIDENTS")
    print("-" * 70)

    for incident in result["incidents"]:

        print(
            f"- {incident['title']}"
        )

        print(
            f"  Type: {incident['type']}"
        )

        print(
            f"  Severity: {incident['severity']}"
        )

        print(
            f"  Status: {incident['status']}"
        )

        print(
            f"  Date: {incident['date']}"
        )


    print()
    print("SEMANTIC INFERENCE")
    print("-" * 70)

    inferred = result["inferred"]

    print(
        f"CriticalRisk             : "
        f"{inferred['critical']}"
    )

    print(
        f"PriorityRisk             : "
        f"{inferred['priority']}"
    )

    print(
        f"requiresPriorityAttention: "
        f"{inferred['priority_attention']}"
    )


    print()
    print("=" * 70)
    print("RISK ANALYSIS COMPLETED")
    print("=" * 70)


# ============================================================
# MAIN
# ============================================================

def main():

    agent = RiskAnalysisAgent()

    result = agent.analyze(
        "RISK-001"
    )

    display_analysis(
        result
    )


if __name__ == "__main__":
    main()
