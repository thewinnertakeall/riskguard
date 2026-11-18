import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from agents.agent_factory import AgentFactory
from agents.policies.preference_policy import PreferencePolicy
from agents.user_profile_agent import UserProfileAgent
from app.database import Base
import app.models.user_profile  # noqa: F401


@pytest.fixture
def agent():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    return UserProfileAgent(session_factory=sessionmaker(bind=engine))


def act(agent, action, topic="Ciberseguridad", user="U001"):
    return agent.analyze({"user_code": user, "topic": topic, "action": action})


def test_policy_weights_and_classification():
    p = PreferencePolicy()
    assert p.update_score(0, "like") == 3.0
    assert p.classify(3.0) == "like"
    assert p.classify(-3.0) == "dislike"
    assert p.classify(0.5) == "neutral"


def test_likes_become_preference(agent):
    act(agent, "like")
    profile = act(agent, "click")
    assert [p["topic"] for p in profile["likes"]] == ["Ciberseguridad"]


def test_dislike_becomes_dislike(agent):
    profile = act(agent, "dislike")
    assert [p["topic"] for p in profile["dislikes"]] == ["Ciberseguridad"]


def test_preference_flips_with_new_behavior(agent):
    act(agent, "like")
    assert act(agent, "like")["likes"]
    for _ in range(4):
        profile = act(agent, "dislike")
    assert profile["dislikes"] and not profile["likes"]


def test_users_are_isolated(agent):
    act(agent, "like", user="U001")
    assert agent.get_profile("U002")["likes"] == []


def test_score_is_bounded_by_decay(agent):
    for _ in range(200):
        profile = act(agent, "like")
    assert profile["likes"][0]["score"] <= 30.0


@pytest.mark.parametrize("ctx", [
    {"user_code": "bad code!", "topic": "X", "action": "like"},
    {"user_code": "U001", "topic": "", "action": "like"},
    {"user_code": "U001", "topic": "X", "action": "explode"},
])
def test_invalid_input_rejected(agent, ctx):
    with pytest.raises(ValueError):
        agent.analyze(ctx)


def test_factory_registers_agent():
    assert "user_profile" in AgentFactory.supported_agents()
