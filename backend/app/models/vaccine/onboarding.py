
from sqlalchemy import (
    Column,
    Integer,
    Boolean,
    DateTime,
    ForeignKey,
    UniqueConstraint,
    func,
)

from app.database.connection import Base


class VaccineOnboarding(Base):
    """
    Lưu trạng thái khai báo lịch sử tiêm chủng ban đầu
    của từng trẻ.
    """

    __tablename__ = "vaccine_onboardings"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    child_id = Column(
        Integer,
        ForeignKey(
            "child_profiles.child_id",
            ondelete="CASCADE"
        ),
        nullable=False,
        unique=True,
        index=True
    )

    # True: Bé từng tiêm trước khi sử dụng BabyCare.
    # False: Phụ huynh xác nhận bé chưa từng tiêm.
    has_previous_vaccinations = Column(
        Boolean,
        nullable=False
    )

    completed_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now()
    )

    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now()
    )

    __table_args__ = (
        UniqueConstraint(
            "child_id",
            name="uq_vaccine_onboarding_child"
        ),
    )
