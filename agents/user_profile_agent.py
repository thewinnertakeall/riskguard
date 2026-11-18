import re

from agents.base_agent import BaseAgent
from agents.policies.preference_policy import PreferencePolicy
from app.database import SessionLocal
from app.models.user_profile import UserInteraction, UserPreference

_USER_CODE = re.compile(r"^[A-Za-z0-9_-]{1,50}$")


class UserProfileAgent(BaseAgent):
    """
    Recolecta interacciones del usuario y actualiza sus preferencias
    (gustos / disgustos). Persiste solo en SQLite; no modifica RDF.
    """

    def __init__(self, session_factory=SessionLocal, policy=None):
        super().__init__("UserProfileAgent")
        self.agent_name = "UserProfileAgent"
        self._session_factory = session_factory
        self.policy = policy or PreferencePolicy()

    def analyze(self, context):
        """context = {"user_code", "topic", "action", "item_code"(opcional)}"""
        if not isinstance(context, dict):
            raise TypeError("UserProfileAgent context must be a dictionary.")

        user_code = context.get("user_code", "")
        topic = (context.get("topic") or "").strip()
        action = context.get("action")

        if not _USER_CODE.match(user_code):
            raise ValueError("Invalid user code")
        if not topic or len(topic) > 100:
            raise ValueError("Invalid topic")
        if not self.policy.is_valid_action(action):
            raise ValueError(f"Unknown action: {action}")

        with self._session_factory() as db:
            db.add(UserInteraction(
                user_code=user_code,
                item_code=context.get("item_code"),
                topic=topic,
                action=action,
            ))

            pref = (
                db.query(UserPreference)
                .filter_by(user_code=user_code, topic=topic)
                .first()
            )
            if pref is None:
                pref = UserPreference(
                    user_code=user_code, topic=topic, score=0.0, interactions=0
                )
                db.add(pref)

            pref.score = self.policy.update_score(pref.score or 0.0, action)
            pref.interactions = (pref.interactions or 0) + 1
            db.commit()

        return self.get_profile(user_code)

    def get_profile(self, user_code):
        if not _USER_CODE.match(user_code):
            raise ValueError("Invalid user code")

        with self._session_factory() as db:
            prefs = (
                db.query(UserPreference)
                .filter_by(user_code=user_code)
                .order_by(UserPreference.score.desc())
                .all()
            )
            rows = [
                {
                    "topic": p.topic,
                    "score": p.score,
                    "interactions": p.interactions,
                    "label": self.policy.classify(p.score),
                }
                for p in prefs
            ]

        return {
            "success": True,
            "agent": self.agent_name,
            "user_code": user_code,
            "likes": [r for r in rows if r["label"] == "like"],
            "dislikes": [r for r in rows if r["label"] == "dislike"],
            "neutral": [r for r in rows if r["label"] == "neutral"],
        }
