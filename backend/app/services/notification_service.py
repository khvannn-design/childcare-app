
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.models.notification import Notification


def create_notification(
    db: Session,
    user_id: int,
    notification_type: str,
    title: str,
    message: str,
    child_id: int | None = None,
    target: str | None = None,
    dedupe_key: str | None = None,
):
    """
    Tạo thông báo.
    Không tự commit để có thể dùng chung transaction
    với các nghiệp vụ như tạo thực đơn hoặc cập nhật lịch tiêm.
    """

    if dedupe_key:
        existing = (
            db.query(Notification)
            .filter(Notification.dedupe_key == dedupe_key)
            .first()
        )

        if existing:
            return existing

    notification = Notification(
        user_id=user_id,
        child_id=child_id,
        notification_type=notification_type,
        title=title,
        message=message,
        target=target,
        dedupe_key=dedupe_key,
        is_read=False,
        created_at=datetime.now(timezone.utc),
    )

    db.add(notification)
    db.flush()

    return notification
