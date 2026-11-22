from sqlalchemy import (
    Column, Integer, String, DateTime, ForeignKey,
    UniqueConstraint
)
from sqlalchemy.orm import relationship
from datetime import datetime, timezone

from app.database.connection import Base


class ChildMedicalProfile(Base):
    __tablename__ = "child_medical_profiles"

    medical_profile_id = Column(Integer, primary_key=True, index=True)

    child_id = Column(
        Integer,
        ForeignKey("child_profiles.child_id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )

    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    child = relationship(
        "ChildProfile",
        back_populates="medical_profile"
    )

    allergies = relationship(
        "ChildAllergy",
        back_populates="medical_profile",
        cascade="all, delete-orphan"
    )

    diseases = relationship(
        "ChildDisease",
        back_populates="medical_profile",
        cascade="all, delete-orphan"
    )


class ChildAllergy(Base):
    __tablename__ = "child_allergies"

    allergy_id = Column(Integer, primary_key=True, index=True)

    medical_profile_id = Column(
        Integer,
        ForeignKey(
            "child_medical_profiles.medical_profile_id",
            ondelete="CASCADE"
        ),
        nullable=False
    )

    allergy_name = Column(String(100), nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "medical_profile_id",
            "allergy_name",
            name="uq_child_allergy"
        ),
    )

    medical_profile = relationship(
        "ChildMedicalProfile",
        back_populates="allergies"
    )


class ChildDisease(Base):
    __tablename__ = "child_diseases"

    disease_id = Column(Integer, primary_key=True, index=True)

    medical_profile_id = Column(
        Integer,
        ForeignKey(
            "child_medical_profiles.medical_profile_id",
            ondelete="CASCADE"
        ),
        nullable=False
    )

    disease_name = Column(String(100), nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "medical_profile_id",
            "disease_name",
            name="uq_child_disease"
        ),
    )

    medical_profile = relationship(
        "ChildMedicalProfile",
        back_populates="diseases"
    )