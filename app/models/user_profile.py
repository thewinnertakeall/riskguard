from sqlalchemy import Column, DateTime, Float, Integer, String, UniqueConstraint
from sqlalchemy.sql import func

from app.database import Base


class UserInteraction(Base):
    __tablename__ = "user_interactions"

    id = Column(Integer, primary_key=True, index=True)
    user_code = Column(String(50), nullable=False, index=True)
    item_code = Column(String(100))
    topic = Column(String(100), nullable=False)
    action = Column(String(20), nullable=False)
    created_at = Column(DateTime, server_default=func.current_timestamp())


class UserPreference(Base):
    __tablename__ = "user_preferences"
    __table_args__ = (UniqueConstraint("user_code", "topic"),)

    id = Column(Integer, primary_key=True, index=True)
    user_code = Column(String(50), nullable=False, index=True)
    topic = Column(String(100), nullable=False)
    score = Column(Float, default=0.0, nullable=False)
    interactions = Column(Integer, default=0, nullable=False)
    updated_at = Column(
        DateTime,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp(),
    )
