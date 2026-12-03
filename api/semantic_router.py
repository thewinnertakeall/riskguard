from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from agents.user_profile_agent import UserProfileAgent, user_nodes
from agents.profile_recommendation_agent import ProfileRecommendationAgent
from semantic import sparql_catalog
from semantic.feedback_store import FeedbackStore
from semantic.graph_loader import INFERRED_FILE, load_graph
from semantic.reasoning import infer, report

router = APIRouter(prefix="/semantic", tags=["Semantic Web & Agents"])


def _agents():
    store = FeedbackStore()
    pa = UserProfileAgent(store)
    return pa, ProfileRecommendationAgent(store, pa)


class FeedbackIn(BaseModel):
    user_code: str
    risk_code: str
    rating: int = Field(..., description="1 = like, -1 = dislike")


class SparqlIn(BaseModel):
    query_id: Optional[str] = None
    params: dict = {}
    query: Optional[str] = None


@router.get("/users")
def users():
    return sorted(user_nodes(load_graph()))


@router.get("/profile/{user_code}")
def profile(user_code: str):
    return _agents()[0].analyze({"user_code": user_code})


@router.post("/feedback")
def feedback(body: FeedbackIn):
    try:
        return _agents()[0].record_interaction(body.user_code, body.risk_code, body.rating)
    except ValueError as e:
        raise HTTPException(400, str(e))


@router.get("/recommendations/{user_code}")
def recommendations(user_code: str, top_k: int = Query(5, ge=1, le=50)):
    return _agents()[1].analyze({"user_code": user_code, "top_k": top_k})


@router.get("/sparql/queries")
def sparql_queries():
    return sparql_catalog.list_queries()


@router.post("/sparql/run")
def sparql_run(body: SparqlIn):
    try:
        if body.query:
            return sparql_catalog.run_custom(body.query)
        return sparql_catalog.run(body.query_id or "", body.params)
    except KeyError:
        raise HTTPException(404, "query_id no existe")
    except Exception as e:
        raise HTTPException(400, str(e))


@router.get("/reasoning/report")
def reasoning_report():
    return report()


@router.post("/reasoning/run")
def reasoning_run():
    infer(load_graph()).serialize(destination=str(INFERRED_FILE), format="turtle")
    return report()
