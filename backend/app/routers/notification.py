
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.models.notification import Notification


router = APIRouter(
    prefix="/notifications",
    tags=["Notifications"],
)


def serialize_notification(item: Notification):
    return {
        "notification_id": item.notification_id,
        "notification_type": item.notification_type,
        "title": item.title,
        "message": item.message,
        "target": item.target,
        "is_read": item.is_read,
        "created_at": item.created_at,
        "read_at": item.read_at,
    }


@router.get("")
def get_notifications(
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Notification).filter(
        Notification.user_id == current_user.user_id
    )

    unread_count = query.filter(
        Notification.is_read.is_(False)
    ).count()

    notifications = (
        query.order_by(Notification.created_at.desc())
        .limit(limit)
        .all()
    )

    return {
        "unread_count": unread_count,
        "total": len(notifications),
        "notifications": [
            serialize_notification(item)
            for item in notifications
        ],
    }


@router.patch("/read-all")
def mark_all_notifications_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notifications = (
        db.query(Notification)
        .filter(
            Notification.user_id == current_user.user_id,
            Notification.is_read.is_(False),
        )
        .all()
    )

    now = datetime.now(timezone.utc)

    for item in notifications:
        item.is_read = True
        item.read_at = now

    db.commit()

    return {
        "message": "Đã đánh dấu tất cả thông báo là đã đọc.",
        "updated": len(notifications),
    }


@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notification = (
        db.query(Notification)
        .filter(
            Notification.notification_id == notification_id,
            Notification.user_id == current_user.user_id,
        )
        .first()
    )

    if notification is None:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy thông báo.",
        )

    if not notification.is_read:
        notification.is_read = True
        notification.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(notification)

    return {
        "message": "Đã đánh dấu thông báo là đã đọc.",
        "notification": serialize_notification(notification),
    }
