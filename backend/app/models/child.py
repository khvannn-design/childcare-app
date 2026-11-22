from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

from app.database.connection import Base


class ChildProfile(Base):
    __tablename__ = "child_profiles"

    child_id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )

    full_name = Column(String(100), nullable=False)
    gender = Column(String(10), nullable=False)
    date_of_birth = Column(Date, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )

    user = relationship("User", back_populates="child_profile")

    growth_measurements = relationship(
        "GrowthMeasure",
        back_populates="child",
        cascade="all, delete-orphan"
    )

    medical_profile = relationship(
        "ChildMedicalProfile",
        back_populates="child",
        uselist=False,
        cascade="all, delete-orphan"
    )