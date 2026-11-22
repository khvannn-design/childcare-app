from sqlalchemy import Column, Integer, Float, String, Date, ForeignKey, Text
from sqlalchemy.orm import relationship

from app.database.connection import Base


class GrowthMeasure(Base):
    __tablename__ = "growth_measure"

    measure_id = Column(Integer, primary_key=True, index=True)

    child_id = Column(
        Integer,
        ForeignKey("child_profiles.child_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    measure_date = Column(Date, nullable=False)

    weight = Column(Float, nullable=False)
    height = Column(Float, nullable=False)
    note = Column(Text, nullable=True)

    bmi = Column(Float, nullable=True)
    bmi_z_score = Column(Float, nullable=True)
    growth_status = Column(String(50), nullable=True)

    child = relationship(
        "ChildProfile",
        back_populates="growth_measurements"
    )