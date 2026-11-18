from typing import List, Dict, Any
from fastapi import FastAPI, HTTPException
from application.services.semantic_service import SemanticService

app = FastAPI(
    title="RiskGuard Semantic API",
    description="Endpoints para consulta y trazabilidad ontológica en RDF",
    version="1.0.0"
)

semantic_service = SemanticService("data/riskguard.ttl")

@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "rdf_file": "data/riskguard.ttl"}

@app.get("/api/v1/semantic/risks/critical", response_model=List[Dict[str, Any]], tags=["Semantic Risks"])
def get_critical_risks():
    try:
        return semantic_service.get_critical_risks()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error consultando riesgos críticos: {str(e)}")

@app.get("/api/v1/semantic/traceability/{risk_code}", response_model=List[Dict[str, Any]], tags=["Semantic Traceability"])
def get_risk_traceability(risk_code: str):
    traceability = semantic_service.get_risk_traceability(risk_code)
    if not traceability:
        raise HTTPException(
            status_code=404, 
            detail=f"No se encontró trazabilidad ni registro para el código de riesgo: '{risk_code}'"
        )
    return traceability
