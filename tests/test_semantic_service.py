"""
RiskGuard - Unit Tests para SemanticService
Ubicación: tests/test_semantic_service.py
"""

import pytest
from pathlib import Path
from application.services.semantic_service import SemanticService

TTL_FILE_PATH = "data/riskguard.ttl"

@pytest.fixture
def semantic_service():
    """Fixture que provee una instancia funcional de SemanticService."""
    assert Path(TTL_FILE_PATH).exists(), f"El archivo triplestore {TTL_FILE_PATH} no existe."
    return SemanticService(TTL_FILE_PATH)

def test_get_critical_risks_structure_and_values(semantic_service):
    """Verifica que get_critical_risks retorne riesgos con nivel Critical y estructura correcta."""
    critical_risks = semantic_service.get_critical_risks()
    
    assert isinstance(critical_risks, list)
    assert len(critical_risks) > 0, "Debería haber al menos un riesgo crítico en el triplestore."
    
    for risk in critical_risks:
        assert "code" in risk
        assert "name" in risk
        assert "score" in risk
        assert isinstance(risk["code"], str)
        assert len(risk["code"]) > 0

def test_get_risk_traceability_existing_risk(semantic_service):
    """Verifica la trazabilidad semántica completa (360°) para un código de riesgo existente."""
    traceability = semantic_service.get_risk_traceability("RISK-001")
    
    assert isinstance(traceability, list)
    assert len(traceability) > 0, "El riesgo RISK-001 debe tener trazabilidad semántica registrada."
    
    item = traceability[0]
    assert "riskName" in item
    assert "areaName" in item
    assert "processName" in item
    assert "controlName" in item
    assert "incidentCode" in item
    assert item["riskName"] == "Ataque cibernético a los sistemas de información"

def test_get_risk_traceability_non_existent_risk(semantic_service):
    """Verifica que la consulta devuelva una lista vacía para un código de riesgo inexistente."""
    traceability = semantic_service.get_risk_traceability("NON-EXISTENT-RISK-999")
    
    assert isinstance(traceability, list)
    assert len(traceability) == 0
