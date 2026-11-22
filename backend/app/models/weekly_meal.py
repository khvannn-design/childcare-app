
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    String,
    Integer,
    Date,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


class WeeklyMealPlan(Base):
    __tablename__ = "weekly_meal_plans"

    plan_id = Column(String(20), primary_key=True, index=True)

    child_id = Column(
        Integer,
        ForeignKey("child_profiles.child_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    week_start_date = Column(Date, nullable=False)
    week_end_date = Column(Date, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    __table_args__ = (
        UniqueConstraint(
            "child_id",
            "week_start_date",
            name="uq_weekly_plan_child_week",
        ),
    )

    items = relationship(
        "WeeklyMealItem",
        back_populates="weekly_plan",
        cascade="all, delete-orphan",
    )


class WeeklyMealItem(Base):
    __tablename__ = "weekly_meal_items"

    item_id = Column(String(20), primary_key=True, index=True)

    plan_id = Column(
        String(20),
        ForeignKey("weekly_meal_plans.plan_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # menu_id tham chiếu đến meal_catalog.menu_id (TEXT).
    # Khóa ngoại sẽ được thiết lập ở bước tạo bảng SQLite.
    menu_id = Column(String(50), nullable=False, index=True)

    meal_date = Column(Date, nullable=False)
    day_of_week = Column(Integer, nullable=False)
    meal_type = Column(String(30), nullable=False)

    __table_args__ = (
        UniqueConstraint(
            "plan_id",
            "meal_date",
            "meal_type",
            name="uq_weekly_item_plan_date_type",
        ),
    )

    weekly_plan = relationship(
        "WeeklyMealPlan",
        back_populates="items",
    )
