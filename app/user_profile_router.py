from typing import Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.database import engine
from app.models.user_profile import UserInteraction, UserPreference
from agents.agent_factory import AgentFactory

UserInteraction.metadata.create_all(
    bind=engine,
    tables=[UserInteraction.__table__, UserPreference.__table__],
)

router = APIRouter(prefix="/api/profile", tags=["user-profile"])


class InteractionIn(BaseModel):
    topic: str
    action: str
    item_code: Optional[str] = None


@router.post("/{user_code}/interactions")
def register_interaction(user_code: str, body: InteractionIn):
    agent = AgentFactory.create("user_profile")
    try:
        return agent.analyze({
            "user_code": user_code,
            "topic": body.topic,
            "action": body.action,
            "item_code": body.item_code,
        })
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/{user_code}")
def get_profile(user_code: str):
    try:
        return AgentFactory.create("user_profile").get_profile(user_code)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
