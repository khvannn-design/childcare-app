from sqlalchemy import Column, Integer, String, Float, UniqueConstraint

from app.database.connection import Base


class WHOStandard(Base):
    __tablename__ = "who_standards"

    standard_id = Column(Integer, primary_key=True, index=True)

    gender = Column(String(10), nullable=False)
    month_age = Column(Integer, nullable=False)

    L = Column(Float, nullable=False)
    M = Column(Float, nullable=False)
    S = Column(Float, nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "gender",
            "month_age",
            name="uq_who_gender_month"
        ),
    )