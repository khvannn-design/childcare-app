
from sqlalchemy import Column, Integer, Text

from app.database.connection import Base


class Clinic(Base):
    __tablename__ = "clinics"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    name = Column(Text, nullable=False)
    street_address = Column(Text, nullable=True)
    ward = Column(Text, nullable=True)
    province = Column(Text, nullable=True)
    opening_hours = Column(Text, nullable=True)
    hotline = Column(Text, nullable=True)
