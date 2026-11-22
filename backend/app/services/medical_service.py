
from datetime import datetime, timezone
import logging

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.child import ChildProfile
from app.models.medical import (
    ChildMedicalProfile,
    ChildAllergy,
    ChildDisease
)
from app.schemas.medical import MedicalProfileUpdate

logger = logging.getLogger(__name__)


def remove_duplicates(items):
    """Xóa khoảng trắng thừa và loại bỏ dữ liệu trùng lặp."""

    result = []
    seen = set()

    for item in items or []:
        if not isinstance(item, str):
            continue

        value = item.strip()

        if not value:
            continue

        normalized = value.casefold()

        if normalized not in seen:
            seen.add(normalized)
            result.append(value)

    return result


def get_child_medical_profile(db: Session, user_id: int):
    """Lấy hồ sơ y tế của trẻ thuộc tài khoản đang đăng nhập."""

    child = db.query(ChildProfile).filter(
        ChildProfile.user_id == user_id
    ).first()

    if not child:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tài khoản chưa có hồ sơ trẻ"
        )

    profile = db.query(ChildMedicalProfile).filter(
        ChildMedicalProfile.child_id == child.child_id
    ).first()

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bé chưa có hồ sơ y tế"
        )

    return {
        "medical_profile_id": profile.medical_profile_id,
        "allergies": [
            item.allergy_name for item in profile.allergies
        ],
        "diseases": [
            item.disease_name for item in profile.diseases
        ],
        "updated_at": profile.updated_at
    }


def sync_medical_items(
    db: Session,
    model,
    profile_id: int,
    field_name: str,
    new_items: list[str]
):
    """
    Đồng bộ danh sách dị ứng hoặc bệnh lý.

    - Xóa mục người dùng đã bỏ chọn.
    - Giữ mục người dùng vẫn chọn.
    - Chỉ thêm mục thực sự mới.
    - Không tạo dữ liệu trùng lặp.
    """

    existing_items = db.query(model).filter(
        model.medical_profile_id == profile_id
    ).all()

    existing_map = {
        getattr(item, field_name).strip().casefold(): item
        for item in existing_items
    }

    new_map = {
        item.strip().casefold(): item
        for item in remove_duplicates(new_items)
    }

    # Xóa mục không còn được chọn
    for normalized, existing_item in existing_map.items():
        if normalized not in new_map:
            db.delete(existing_item)

    # Thêm mục mới
    for normalized, value in new_map.items():
        if normalized not in existing_map:
            db.add(
                model(
                    medical_profile_id=profile_id,
                    **{field_name: value}
                )
            )


def update_child_medical_profile(
    db: Session,
    user_id: int,
    medical_data: MedicalProfileUpdate,
    commit: bool = True
):
    """Cập nhật hồ sơ y tế của trẻ."""

    try:
        # 1. Tìm hồ sơ trẻ
        child = db.query(ChildProfile).filter(
            ChildProfile.user_id == user_id
        ).first()

        if not child:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Tài khoản chưa có hồ sơ trẻ"
            )

        # 2. Tìm hoặc tạo hồ sơ y tế
        profile = db.query(ChildMedicalProfile).filter(
            ChildMedicalProfile.child_id == child.child_id
        ).first()

        if not profile:
            profile = ChildMedicalProfile(
                child_id=child.child_id
            )
            db.add(profile)
            db.flush()

        profile_id = profile.medical_profile_id

        # 3. Chuẩn hóa dữ liệu
        allergies = remove_duplicates(medical_data.allergies)
        diseases = remove_duplicates(medical_data.diseases)

        # 4. Đồng bộ dị ứng
        sync_medical_items(
            db=db,
            model=ChildAllergy,
            profile_id=profile_id,
            field_name="allergy_name",
            new_items=allergies
        )

        # 5. Đồng bộ bệnh lý
        sync_medical_items(
            db=db,
            model=ChildDisease,
            profile_id=profile_id,
            field_name="disease_name",
            new_items=diseases
        )

        # 6. Cập nhật thời gian
        profile.updated_at = datetime.now(timezone.utc)

        # 7. Commit hoặc flush
        if commit:
            db.commit()
        else:
            db.flush()

        # 8. Làm mới dữ liệu
        db.refresh(profile)

        return {
            "medical_profile_id": profile.medical_profile_id,
            "allergies": [
                item.allergy_name for item in profile.allergies
            ],
            "diseases": [
                item.disease_name for item in profile.diseases
            ],
            "updated_at": profile.updated_at
        }

    except HTTPException:
        if commit:
            db.rollback()
        raise

    except Exception:
        if commit:
            db.rollback()

        logger.exception(
            "Lỗi khi cập nhật hồ sơ y tế - user_id=%s",
            user_id
        )

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Không thể cập nhật hồ sơ y tế"
        )
