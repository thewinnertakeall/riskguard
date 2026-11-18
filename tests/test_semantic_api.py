"""
RiskGuard - Unit Tests para la API Semántica (FastAPI)
Ubicación: tests/test_semantic_api.py
"""

import pytest
from fastapi.testclient import TestClient
from api.semantic_router import app

@pytest.fixture
def client():
    """Fixture que provee un TestClient de FastAPI."""
    return TestClient(app)

def test_health_check_endpoint(client):
    """Verifica que el endpoint /health responda status 200 y OK."""
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "rdf_file" in data

def test_get_critical_risks_endpoint(client):
    """Verifica el endpoint GET /api/v1/semantic/risks/critical."""
    response = client.get("/api/v1/semantic/risks/critical")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) > 0
    
    first_risk = data[0]
    assert "code" in first_risk
    assert "name" in first_risk
    assert "score" in first_risk

def test_get_risk_traceability_existing_risk_endpoint(client):
    """Verifica la trazabilidad semántica vía HTTP para RISK-001."""
    response = client.get("/api/v1/semantic/traceability/RISK-001")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) > 0
    
    trace = data[0]
    assert trace["riskName"] == "Ataque cibernético a los sistemas de información"
    assert "controlName" in trace
    assert "incidentCode" in trace

def test_get_risk_traceability_not_found_endpoint(client):
    """Verifica respuesta 404 para un código de riesgo inexistente."""
    response = client.get("/api/v1/semantic/traceability/NON-EXISTENT-RISK")
    assert response.status_code == 404
    data = response.json()
    assert "detail" in data
