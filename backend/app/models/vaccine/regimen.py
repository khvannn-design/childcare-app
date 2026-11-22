from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    ForeignKey,
    UniqueConstraint,
    CheckConstraint,
    Index,
)

from app.database.connection import Base


class Regimen(Base):
    __tablename__ = "regimens"

    id = Column(Integer, primary_key=True, index=True)

    regimen_code = Column(
        String(50),
        unique=True,
        nullable=False,
        index=True
    )

    name = Column(String(255), nullable=False)

    min_start_age_days = Column(Integer, nullable=True)

    max_start_age_days = Column(Integer, nullable=True)

    description = Column(Text, nullable=True)

    __table_args__ = (
        CheckConstraint(
            "min_start_age_days IS NULL OR min_start_age_days >= 0",
            name="ck_regimen_min_age"
        ),
        CheckConstraint(
            "max_start_age_days IS NULL OR max_start_age_days >= 0",
            name="ck_regimen_max_age"
        ),
        CheckConstraint(
            """
            max_start_age_days IS NULL
            OR min_start_age_days IS NULL
            OR max_start_age_days >= min_start_age_days
            """,
            name="ck_regimen_age_range"
        ),
    )


class RegimenDose(Base):
    __tablename__ = "regimen_doses"

    id = Column(Integer, primary_key=True, index=True)

    regimen_id = Column(
        Integer,
        ForeignKey("regimens.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    dose_number = Column(Integer, nullable=False)

    is_booster = Column(Boolean, nullable=False, default=False)

    min_age_days = Column(Integer, nullable=True)

    recommended_age_days = Column(Integer, nullable=True)

    recommended_age_end_days = Column(Integer, nullable=True)

    max_age_days = Column(Integer, nullable=True)

    age_note = Column(Text, nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "regimen_id",
            "dose_number",
            name="uq_regimen_dose_number"
        ),
        CheckConstraint(
            "dose_number > 0",
            name="ck_dose_number_positive"
        ),
        CheckConstraint(
            "min_age_days IS NULL OR min_age_days >= 0",
            name="ck_dose_min_age"
        ),
        CheckConstraint(
            "recommended_age_days IS NULL OR recommended_age_days >= 0",
            name="ck_dose_recommended_age"
        ),
        CheckConstraint(
            """
            recommended_age_end_days IS NULL
            OR recommended_age_days IS NULL
            OR recommended_age_end_days >= recommended_age_days
            """,
            name="ck_dose_recommended_age_range"
        ),
    )


class RegimenVaccine(Base):
    __tablename__ = "regimen_vaccines"

    id = Column(Integer, primary_key=True, index=True)

    regimen_dose_id = Column(
        Integer,
        ForeignKey("regimen_doses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    vaccine_id = Column(
        Integer,
        ForeignKey("vaccines.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    __table_args__ = (
        UniqueConstraint(
            "regimen_dose_id",
            "vaccine_id",
            name="uq_regimen_dose_vaccine"
        ),
    )


class RegimenDoseDependency(Base):
    __tablename__ = "regimen_dose_dependencies"

    id = Column(Integer, primary_key=True, index=True)

    regimen_dose_id = Column(
        Integer,
        ForeignKey("regimen_doses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    depends_on_regimen_dose_id = Column(
        Integer,
        ForeignKey("regimen_doses.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    dependency_type = Column(
        String(30),
        nullable=False
    )

    min_interval_days = Column(Integer, nullable=True)

    recommended_interval_days = Column(Integer, nullable=True)

    recommended_interval_end_days = Column(Integer, nullable=True)

    description = Column(Text, nullable=True)

    __table_args__ = (
        UniqueConstraint(
            "regimen_dose_id",
            "depends_on_regimen_dose_id",
            "dependency_type",
            name="uq_dose_dependency"
        ),
        CheckConstraint(
            """
            dependency_type IN (
                'COMPLETED_BEFORE',
                'INTERVAL',
                'SAME_DAY'
            )
            """,
            name="ck_dependency_type"
        ),
        CheckConstraint(
            "regimen_dose_id != depends_on_regimen_dose_id",
            name="ck_dependency_not_self"
        ),
        CheckConstraint(
            "min_interval_days IS NULL OR min_interval_days >= 0",
            name="ck_dependency_min_interval"
        ),
        CheckConstraint(
            """
            recommended_interval_end_days IS NULL
            OR min_interval_days IS NULL
            OR recommended_interval_end_days >= min_interval_days
            """,
            name="ck_dependency_interval_range"
        ),
    )