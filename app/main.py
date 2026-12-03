from app.iso27001.routers.iso_routes import router as iso27001_router
from app.models.iso_control import ISOControl

# ============================================================
# PHASE B - OOP ARCHITECTURE API
# ============================================================

from presentation.api.routes.risk_routes import router as risk_v2_router
from presentation.api.routes.risk_iso_routes import router as risk_iso_router
from presentation.api.routes.evidence_routes import router as evidence_router
from scripts.rf07.router import router as rf07_router

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy.orm import Session

from . import crud
from .database import Base, engine, get_db
from .schemas import (
    AreaCreate,
    AreaResponse,
    CauseCreate,
    CauseResponse,
    CauseUpdate,
    ControlCreate,
    ControlResponse,
    ControlUpdate,
    IncidentCreate,
    IncidentResponse,
    IncidentUpdate,
    LocationCreate,
    LocationResponse,
    ProcessCreate,
    ProcessResponse,
    RiskCreate,
    RiskResponse,
    RiskUpdate,
)


Base.metadata.create_all(bind=engine)


app = FastAPI(
    title="RiskGuard - Occupational Risk Management",
    description=(
        "Integrated occupational risk management "
        "API prepared for RDF, OWL, SPARQL, "
        "reasoning and multi-agent intelligence."
    ),
    version="1.1.0"
)


app.include_router(iso27001_router)

@app.get("/")
def root():
    return {
        "project": "RiskGuard",
        "version": "1.1.0",
        "status": "operational",
        "architecture": [
            "SQL",
            "RDF",
            "OWL",
            "SPARQL",
            "Reasoning",
            "Multi-Agent System"
        ]
    }


# ============================================================
# RISKS
# ============================================================

@app.post(
    "/api/risks",
    response_model=RiskResponse,
    status_code=201
)
def create_risk(
    risk: RiskCreate,
    db: Session = Depends(get_db)
):
    try:
        return crud.create_risk(db, risk)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@app.get(
    "/api/risks",
    response_model=list[RiskResponse]
)
def get_risks(
    db: Session = Depends(get_db)
):
    return crud.get_risks(db)


@app.get(
    "/api/risks/{risk_id}",
    response_model=RiskResponse
)
def get_risk(
    risk_id: int,
    db: Session = Depends(get_db)
):
    risk = crud.get_risk(db, risk_id)

    if not risk:
        raise HTTPException(
            status_code=404,
            detail="Risk not found"
        )

    return risk


@app.put(
    "/api/risks/{risk_id}",
    response_model=RiskResponse
)
def update_risk(
    risk_id: int,
    risk: RiskUpdate,
    db: Session = Depends(get_db)
):
    result = crud.update_risk(
        db,
        risk_id,
        risk
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Risk not found"
        )

    return result


@app.delete("/api/risks/{risk_id}")
def delete_risk(
    risk_id: int,
    db: Session = Depends(get_db)
):
    result = crud.delete_risk(
        db,
        risk_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Risk not found"
        )

    return {
        "message": "Risk deleted successfully",
        "id": risk_id
    }


# ============================================================
# CAUSES
# ============================================================

@app.post(
    "/api/causes",
    response_model=CauseResponse,
    status_code=201
)
def create_cause(
    cause: CauseCreate,
    db: Session = Depends(get_db)
):
    return crud.create_cause(db, cause)


@app.get(
    "/api/causes",
    response_model=list[CauseResponse]
)
def get_causes(
    db: Session = Depends(get_db)
):
    return crud.get_causes(db)


@app.get(
    "/api/causes/{cause_id}",
    response_model=CauseResponse
)
def get_cause(
    cause_id: int,
    db: Session = Depends(get_db)
):
    result = crud.get_cause(
        db,
        cause_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Cause not found"
        )

    return result


@app.put(
    "/api/causes/{cause_id}",
    response_model=CauseResponse
)
def update_cause(
    cause_id: int,
    cause: CauseUpdate,
    db: Session = Depends(get_db)
):
    result = crud.update_cause(
        db,
        cause_id,
        cause
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Cause not found"
        )

    return result


@app.delete("/api/causes/{cause_id}")
def delete_cause(
    cause_id: int,
    db: Session = Depends(get_db)
):
    result = crud.delete_cause(
        db,
        cause_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Cause not found"
        )

    return {
        "message": "Cause deleted successfully",
        "id": cause_id
    }


# ============================================================
# CONTROLS
# ============================================================

@app.post(
    "/api/controls",
    response_model=ControlResponse,
    status_code=201
)
def create_control(
    control: ControlCreate,
    db: Session = Depends(get_db)
):
    return crud.create_control(
        db,
        control
    )


@app.get(
    "/api/controls",
    response_model=list[ControlResponse]
)
def get_controls(
    db: Session = Depends(get_db)
):
    return crud.get_controls(db)


@app.get(
    "/api/controls/{control_id}",
    response_model=ControlResponse
)
def get_control(
    control_id: int,
    db: Session = Depends(get_db)
):
    result = crud.get_control(
        db,
        control_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Control not found"
        )

    return result


@app.put(
    "/api/controls/{control_id}",
    response_model=ControlResponse
)
def update_control(
    control_id: int,
    control: ControlUpdate,
    db: Session = Depends(get_db)
):
    result = crud.update_control(
        db,
        control_id,
        control
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Control not found"
        )

    return result


@app.delete("/api/controls/{control_id}")
def delete_control(
    control_id: int,
    db: Session = Depends(get_db)
):
    result = crud.delete_control(
        db,
        control_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Control not found"
        )

    return {
        "message": "Control deleted successfully",
        "id": control_id
    }


# ============================================================
# INCIDENTS
# ============================================================

@app.post(
    "/api/incidents",
    response_model=IncidentResponse,
    status_code=201
)
def create_incident(
    incident: IncidentCreate,
    db: Session = Depends(get_db)
):
    try:
        return crud.create_incident(db, incident)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


@app.get(
    "/api/incidents",
    response_model=list[IncidentResponse]
)
def get_incidents(
    db: Session = Depends(get_db)
):
    return crud.get_incidents(db)


@app.get(
    "/api/incidents/{incident_id}",
    response_model=IncidentResponse
)
def get_incident(
    incident_id: int,
    db: Session = Depends(get_db)
):
    result = crud.get_incident(
        db,
        incident_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Incident not found"
        )

    return result


@app.put(
    "/api/incidents/{incident_id}",
    response_model=IncidentResponse
)
def update_incident(
    incident_id: int,
    incident: IncidentUpdate,
    db: Session = Depends(get_db)
):
    result = crud.update_incident(
        db,
        incident_id,
        incident
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Incident not found"
        )

    return result


@app.delete("/api/incidents/{incident_id}")
def delete_incident(
    incident_id: int,
    db: Session = Depends(get_db)
):
    result = crud.delete_incident(
        db,
        incident_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Incident not found"
        )

    return {
        "message": "Incident deleted successfully",
        "id": incident_id
    }


# ============================================================
# PROCESSES
# ============================================================

@app.post(
    "/api/processes",
    response_model=ProcessResponse,
    status_code=201
)
def create_process(
    process: ProcessCreate,
    db: Session = Depends(get_db)
):
    return crud.create_process(
        db,
        process
    )


@app.get(
    "/api/processes",
    response_model=list[ProcessResponse]
)
def get_processes(
    db: Session = Depends(get_db)
):
    return crud.get_processes(db)


# ============================================================
# AREAS
# ============================================================

@app.post(
    "/api/areas",
    response_model=AreaResponse,
    status_code=201
)
def create_area(
    area: AreaCreate,
    db: Session = Depends(get_db)
):
    return crud.create_area(
        db,
        area
    )


@app.get(
    "/api/areas",
    response_model=list[AreaResponse]
)
def get_areas(
    db: Session = Depends(get_db)
):
    return crud.get_areas(db)


# ============================================================
# LOCATIONS
# ============================================================

@app.post(
    "/api/locations",
    response_model=LocationResponse,
    status_code=201
)
def create_location(
    location: LocationCreate,
    db: Session = Depends(get_db)
):
    return crud.create_location(
        db,
        location
    )


@app.get(
    "/api/locations",
    response_model=list[LocationResponse]
)
def get_locations(
    db: Session = Depends(get_db)
):
    return crud.get_locations(db)


# ============================================================
# RELATIONSHIPS
# ============================================================

@app.post(
    "/api/risks/{risk_id}/causes/{cause_id}"
)
def assign_cause(
    risk_id: int,
    cause_id: int,
    db: Session = Depends(get_db)
):
    result = crud.assign_cause_to_risk(
        db,
        risk_id,
        cause_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Risk or cause not found"
        )

    return {
        "message": "Cause assigned to risk",
        "risk_id": risk_id,
        "cause_id": cause_id
    }


@app.post(
    "/api/risks/{risk_id}/controls/{control_id}"
)
def assign_control(
    risk_id: int,
    control_id: int,
    db: Session = Depends(get_db)
):
    result = crud.assign_control_to_risk(
        db,
        risk_id,
        control_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Risk or control not found"
        )

    return {
        "message": "Control assigned to risk",
        "risk_id": risk_id,
        "control_id": control_id
    }


@app.post(
    "/api/risks/{risk_id}/incidents/{incident_id}"
)
def assign_incident(
    risk_id: int,
    incident_id: int,
    db: Session = Depends(get_db)
):
    result = crud.assign_incident_to_risk(
        db,
        risk_id,
        incident_id
    )

    if not result:
        raise HTTPException(
            status_code=404,
            detail="Risk or incident not found"
        )

    return {
        "message": "Incident assigned to risk",
        "risk_id": risk_id,
        "incident_id": incident_id
    }


# ============================================================
# MULTI-AGENT API
# ============================================================

from agents.coordinator_agent import CoordinatorAgent
from infrastructure.container.container import ApplicationContainer


# ============================================================
# COMPLETE MULTI-AGENT ANALYSIS
# ============================================================

@app.get("/api/agents/analyze/{risk_code}")
def analyze_risk_with_agents(risk_code: str):

    coordinator = CoordinatorAgent(
        semantic_repository=ApplicationContainer.semantic_repository()
    )

    result = coordinator.analyze(
        risk_code
    )

    return result


# ============================================================
# RECOMMENDATION ONLY
# ============================================================

@app.get("/api/agents/recommend/{risk_code}")
def recommend_risk(risk_code: str):

    coordinator = CoordinatorAgent(
        semantic_repository=ApplicationContainer.semantic_repository()
    )

    result = coordinator.analyze(
        risk_code
    )

    if not result["success"]:

        return result

    return {
        "success": True,
        "risk_code": risk_code,
        "recommendation": result[
            "recommendation"
        ]
    }

# ============================================================
# SEMANTIC KNOWLEDGE GRAPH API
# ============================================================

from semantic.sync import synchronize_knowledge_graph
from app.dataset_catalog.presentation.routes import router as dataset_catalog_router


@app.post("/api/semantic/sync")
def synchronize_semantic_knowledge_graph():
    """
    Synchronize SQL database with the RDF knowledge graph.
    """
    result = synchronize_knowledge_graph()

    return {
        "success": result["success"],
        "message": "Knowledge graph synchronized successfully",
        "rdf_file": result["rdf_file"],
        "triples": result["triples"],
        "format": result["format"],
    }


@app.get("/api/semantic/status")
def semantic_status():
    """
    Return the current semantic knowledge graph status.
    """
    from semantic.storage import RDFStorage

    return RDFStorage().status()


@app.get("/api/semantic/history")
def semantic_history(limit: int = 20):
    """
    Return the most recent RDF storage audit entries.
    """
    from semantic.storage import RDFStorage

    limit = max(1, min(limit, 200))
    return {"entries": RDFStorage().history(limit=limit)}


@app.get("/api/semantic/integrity")
def semantic_integrity():
    """
    Verify the RDF file against the audit log (SHA-256 hash chain).
    """
    from semantic.storage import RDFStorage

    return RDFStorage().verify_integrity()


def _recommendation_service():
    from fastapi import HTTPException
    from semantic.recommendation import RecommendationService

    try:
        service = RecommendationService()
        service.users_storage.load()
        return service
    except FileNotFoundError:
        raise HTTPException(
            status_code=503, detail="User dataset not populated"
        )


@app.get("/api/semantic/users")
def semantic_users():
    """List RDF user profiles."""
    return {"users": _recommendation_service().list_users()}


@app.get("/api/semantic/users/{user_code}")
def semantic_user_profile(user_code: str):
    """Return one user profile stored in RDF."""
    from fastapi import HTTPException

    try:
        profile = _recommendation_service().get_profile(user_code)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    if profile is None:
        raise HTTPException(status_code=404, detail="User not found")
    return profile


@app.get("/api/semantic/recommendations/{user_code}")
def semantic_recommendations(user_code: str, limit: int = 10):
    """Recommend risk content for a user (SPARQL over RDF)."""
    from fastapi import HTTPException

    service = _recommendation_service()
    try:
        if service.get_profile(user_code) is None:
            raise HTTPException(status_code=404, detail="User not found")
        items = service.recommend(user_code, limit)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return {"user": user_code, "count": len(items), "recommendations": items}


from semantic.user_routes import router as semantic_users_router
app.include_router(semantic_users_router)


@app.get("/api/semantic/graph")
def semantic_visual_graph():
    """Return nodes and relationships from RDF/OWL graph for visualization."""
    from semantic.graph_visualizer import build_visual_graph
    return build_visual_graph()


@app.post("/api/semantic/sparql")
def semantic_run_sparql(payload: dict):
    """Execute read-only SPARQL SELECT queries against the ontology + RDF graph."""
    from semantic.graph_visualizer import execute_sparql_select
    try:
        return execute_sparql_select(payload.get("query", ""))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/semantic/overview")
def semantic_overview():
    """Datasets, counts and SPARQL queries behind the recommendation."""
    from semantic.recommendation import QUERIES_DIR

    service = _recommendation_service()
    return {
        "datasets": [
            {"name": "Content", "file": "data/riskguard.ttl",
             "triples": len(service.content_storage.load())},
            {"name": "Users", "file": "data/riskguard_users.ttl",
             "triples": len(service.users_storage.load())},
        ],
        "users": len(service.list_users()),
        "risks": len(service.catalog()),
        "queries": [
            {"file": p.name, "sparql": p.read_text(encoding="utf-8")}
            for p in sorted(QUERIES_DIR.glob("*.rq"))
        ],
    }


# Phase B modular risk API
app.include_router(risk_v2_router)
app.include_router(risk_iso_router)
app.include_router(evidence_router)
app.include_router(rf07_router)
from app.user_profile_router import router as user_profile_router
app.include_router(user_profile_router)



# Dataset Catalog - Clean Architecture
app.include_router(dataset_catalog_router)

@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/v2/iso27001/incident-crosswalk")
def iso27001_incident_crosswalk():
    from semantic.iso_bridge import get_iso_crosswalk
    return get_iso_crosswalk()


# --- semantic/agents router ---
from api.semantic_router import router as _semantic_router
app.include_router(_semantic_router)
