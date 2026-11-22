from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
)

from app.database.connection import Base


class Vaccine(Base):
    __tablename__ = "vaccines"

    id = Column(Integer, primary_key=True, index=True)

    vaccine_code = Column(
        String(20),
        unique=True,
        nullable=False,
        index=True
    )

    vaccine_name = Column(String(255), nullable=False)

    disease_prevented = Column(Text, nullable=True)

    recommended_time = Column(Text, nullable=True)

    target_group = Column(Text, nullable=True)

    precautions_before = Column(Text, nullable=True)

    care_after = Column(Text, nullable=True)

    side_effects = Column(Text, nullable=True)

    warning_signs = Column(Text, nullable=True)

    is_live_attenuated = Column(Boolean, nullable=True)

    administration_route = Column(String(20), nullable=False, default="injection")