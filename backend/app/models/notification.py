
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    UniqueConstraint,
)

from app.database.connection import Base


class Notification(Base):
    __tablename__ = "notifications"

    notification_id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    user_id = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    child_id = Column(
        Integer,
        ForeignKey("child_profiles.child_id", ondelete="CASCADE"),
        nullable=True,
        index=True
    )

    # vaccine / growth / meal / system
    notification_type = Column(
        String(30),
        nullable=False
    )

    title = Column(
        String(200),
        nullable=False
    )

    message = Column(
        Text,
        nullable=False
    )

    # Đường dẫn frontend khi phụ huynh bấm thông báo
    target = Column(
        String(255),
        nullable=True
    )

    is_read = Column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0"
    )

    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    read_at = Column(
        DateTime(timezone=True),
        nullable=True
    )

    # Khóa chống tạo thông báo trùng
    dedupe_key = Column(
        String(255),
        nullable=True
    )

    __table_args__ = (
        UniqueConstraint(
            "dedupe_key",
            name="uq_notifications_dedupe_key"
        ),
        Index(
            "ix_notifications_user_created",
            "user_id",
            "created_at"
        ),
    )
