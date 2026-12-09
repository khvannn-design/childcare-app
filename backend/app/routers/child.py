
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.schemas.child import (
    ChildProfileCreate,
    ChildProfileResponse
)

from app.services.child_service import (
    create_child_profile,
    get_child_profile
)

from app.services.notification_service import create_notification


router = APIRouter(
    prefix="/children",
    tags=["Child Profiles"]
)


# Tạo hồ sơ trẻ Step 1
@router.post(
    "/me",
    response_model=ChildProfileResponse,
    status_code=status.HTTP_201_CREATED
)
def create_my_child_profile(
    child_data: ChildProfileCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    child = create_child_profile(
        db,
        current_user.user_id,
        child_data
    )

    create_notification(
        db=db,
        user_id=current_user.user_id,
        child_id=child.child_id,
        notification_type="system",
        title="Hồ sơ của bé đã được tạo!",
        message=(
            "Ba mẹ đã tạo hồ sơ thành công cho bé. "
            "Hãy tiếp tục hoàn thiện thông tin để BabyCare "
            "hỗ trợ chăm sóc bé tốt hơn nhé!"
        ),
        target="profile",
        dedupe_key=f"child_profile_created:{child.child_id}",
    )

    db.commit()

    return child


# Lấy hồ sơ trẻ của tài khoản đang đăng nhập
@router.get(
    "/me",
    response_model=ChildProfileResponse
)
def get_my_child_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_child_profile(
        db,
        current_user.user_id
    )
