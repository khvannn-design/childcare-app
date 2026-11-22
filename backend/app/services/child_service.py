from datetime import date
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.child import ChildProfile
from app.schemas.child import ChildProfileCreate


def calculate_age_in_months(birth_date: date) -> int:
    today = date.today()

    if birth_date > today:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ngày sinh không được lớn hơn ngày hiện tại"
        )

    months = (
        (today.year - birth_date.year) * 12
        + today.month - birth_date.month
    )

    if today.day < birth_date.day:
        months -= 1

    return months


def create_child_profile(
    db: Session,
    user_id: int,
    child_data: ChildProfileCreate
):
    # Kiểm tra tài khoản đã có hồ sơ trẻ chưa
    existing_profile = db.query(ChildProfile).filter(
        ChildProfile.user_id == user_id
    ).first()

    if existing_profile:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Tài khoản đã có hồ sơ trẻ"
        )

    # Kiểm tra độ tuổi từ 0 đến 36 tháng
    age_months = calculate_age_in_months(
        child_data.date_of_birth
    )

    if age_months > 36:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ứng dụng chỉ hỗ trợ trẻ từ 0 đến 3 tuổi"
        )

    # Tạo hồ sơ trẻ
    new_child = ChildProfile(
        user_id=user_id,
        full_name=child_data.full_name,
        gender=child_data.gender,
        date_of_birth=child_data.date_of_birth
    )

    db.add(new_child)
    db.commit()
    db.refresh(new_child)

    return new_child


def get_child_profile(db: Session, user_id: int):
    child = db.query(ChildProfile).filter(
        ChildProfile.user_id == user_id
    ).first()

    if not child:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tài khoản chưa có hồ sơ trẻ"
        )

    return child