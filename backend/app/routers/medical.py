from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.models.user import User

from app.schemas.medical import (
    MedicalProfileUpdate,
    MedicalProfileResponse
)

from app.services.medical_service import (
    get_child_medical_profile,
    update_child_medical_profile
)


router = APIRouter(
    prefix="/medical",
    tags=["Medical Profile"]
)


@router.get(
    "/me",
    response_model=MedicalProfileResponse
)
def get_my_medical_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return get_child_medical_profile(
        db,
        current_user.user_id
    )


@router.put(
    "/me",
    response_model=MedicalProfileResponse
)
def update_my_medical_profile(
    medical_data: MedicalProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return update_child_medical_profile(
        db,
        current_user.user_id,
        medical_data
    )