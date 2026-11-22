from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    ForeignKey,
    CheckConstraint,
)

from app.database.connection import Base


class VaccineInteraction(Base):
    __tablename__ = "vaccine_interactions"

    id = Column(Integer, primary_key=True, index=True)

    vaccine_a_id = Column(
        Integer,
        ForeignKey("vaccines.id", ondelete="RESTRICT"),
        nullable=True
    )

    group_a = Column(
        String(50),
        ForeignKey("vaccine_groups.group_code", ondelete="RESTRICT"),
        nullable=True
    )

    vaccine_b_id = Column(
        Integer,
        ForeignKey("vaccines.id", ondelete="RESTRICT"),
        nullable=True
    )

    group_b = Column(
        String(50),
        ForeignKey("vaccine_groups.group_code", ondelete="RESTRICT"),
        nullable=True
    )

    min_spacing_days = Column(Integer, nullable=True)

    rule_type = Column(String(50), nullable=False)

    is_enabled = Column(Boolean, nullable=False, default=False)

    description = Column(Text, nullable=True)

    __table_args__ = (
        CheckConstraint(
            """
            (vaccine_a_id IS NOT NULL AND group_a IS NULL)
            OR
            (vaccine_a_id IS NULL AND group_a IS NOT NULL)
            """,
            name="ck_interaction_target_a"
        ),
        CheckConstraint(
            """
            (vaccine_b_id IS NOT NULL AND group_b IS NULL)
            OR
            (vaccine_b_id IS NULL AND group_b IS NOT NULL)
            """,
            name="ck_interaction_target_b"
        ),
        CheckConstraint(
            "min_spacing_days IS NULL OR min_spacing_days >= 0",
            name="ck_interaction_spacing"
        ),
    )