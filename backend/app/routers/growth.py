from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.models.user import User

from app.schemas.growth import (
    GrowthMeasureCreate,
    GrowthMeasureResponse,
    OnboardingCompleteRequest
)

from app.schemas.medical import MedicalProfileUpdate

from app.services.growth_service import (
    create_growth_measure,
    get_growth_history
)

from app.services.medical_service import (
    update_child_medical_profile
)


router = APIRouter(
    prefix="/growth",
    tags=["Growth Tracking"]
)


# ========================================
# TẠO CHỈ SỐ TĂNG TRƯỞNG
# ========================================

@router.post(
    "/me",
    response_model=GrowthMeasureResponse,
    status_code=status.HTTP_201_CREATED
)
def create_my_growth_measure(
    growth_data: GrowthMeasureCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return create_growth_measure(
        db,
        current_user.user_id,
        growth_data
    )


# ========================================
# LẤY LỊCH SỬ TĂNG TRƯỞNG
# ========================================

@router.get(
    "/me",
    response_model=list[GrowthMeasureResponse]
)
def get_my_growth_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_growth_history(
        db,
        current_user.user_id
    )


# ========================================
# HOÀN TẤT HỒ SƠ BAN ĐẦU
# ========================================

@router.post(
    "/onboarding/complete",
    status_code=status.HTTP_200_OK
)
def complete_child_onboarding(
    onboarding_data: OnboardingCompleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    try:
        growth_measure = None

        # 1. Lưu chỉ số tăng trưởng nếu người dùng đã nhập
        if onboarding_data.weight is not None:
            growth_data = GrowthMeasureCreate(
                weight=onboarding_data.weight,
                height=onboarding_data.height,
                measure_date=onboarding_data.measure_date
            )

            growth_measure = create_growth_measure(
                db=db,
                user_id=current_user.user_id,
                growth_data=growth_data,
                commit=False
            )

        # 2. Lưu hồ sơ y tế
        medical_data = MedicalProfileUpdate(
            allergies=onboarding_data.allergies,
            diseases=onboarding_data.diseases
        )

        medical_profile = update_child_medical_profile(
            db=db,
            user_id=current_user.user_id,
            medical_data=medical_data,
            commit=False
        )

        # 3. Chỉ commit một lần cho cả hai phần
        db.commit()

        return {
            "message": "Hoàn tất hồ sơ của bé thành công",
            "growth_measure_id": (
                growth_measure.measure_id
                if growth_measure else None
            ),
            "medical_profile_id": medical_profile[
                "medical_profile_id"
            ]
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Không thể hoàn tất hồ sơ của bé"
        )