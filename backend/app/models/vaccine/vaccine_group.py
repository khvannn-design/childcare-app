from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    ForeignKey,
    UniqueConstraint,
)

from app.database.connection import Base


class VaccineGroup(Base):
    __tablename__ = "vaccine_groups"

    id = Column(Integer, primary_key=True, index=True)

    group_code = Column(
        String(50),
        unique=True,
        nullable=False,
        index=True
    )

    name = Column(String(255), nullable=False)

    description = Column(Text, nullable=True)


class VaccineGroupMember(Base):
    __tablename__ = "vaccine_group_members"

    id = Column(Integer, primary_key=True, index=True)

    vaccine_group_id = Column(
        Integer,
        ForeignKey("vaccine_groups.id", ondelete="RESTRICT"),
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
            "vaccine_group_id",
            "vaccine_id",
            name="uq_vaccine_group_member"
        ),
    )