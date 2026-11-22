
from datetime import date
import math

from fastapi import HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.child import ChildProfile
from app.models.growth import GrowthMeasure
from app.schemas.growth import GrowthMeasureCreate


def calculate_growth_status(z_score: float) -> str:
    if z_score < -3:
        return "Suy dinh dưỡng"
    elif z_score < -2:
        return "Nhẹ cân"
    elif z_score <= 1:
        return "Bình thường"
    elif z_score <= 3:
        return "Thừa cân"
    else:
        return "Béo phì"


def calculate_bmi_z_score(
    db: Session,
    gender: str,
    age_months: int,
    bmi: float
):
    standard = db.execute(
        text("""
            SELECT "L", "M", "S"
            FROM who_standards
            WHERE gender = :gender
              AND month_age = :month_age
        """),
        {
            "gender": gender,
            "month_age": age_months
        }
    ).mappings().first()

    if not standard:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Không tìm thấy dữ liệu WHO phù hợp với giới tính và tháng tuổi của bé"
        )

    L = float(standard["L"])
    M = float(standard["M"])
    S = float(standard["S"])

    if L == 0:
        z_score = math.log(bmi / M) / S
    else:
        z_score = ((bmi / M) ** L - 1) / (L * S)

    growth_status = calculate_growth_status(z_score)

    return round(z_score, 2), growth_status


def calculate_age_months(
    date_of_birth: date,
    measure_date: date
) -> int:
    age_months = (
        (measure_date.year - date_of_birth.year) * 12
        + measure_date.month - date_of_birth.month
    )

    if measure_date.day < date_of_birth.day:
        age_months -= 1

    return age_months


def create_growth_measure(
    db: Session,
    user_id: int,
    growth_data: GrowthMeasureCreate,
    commit: bool = True
):
    # 1. Tìm hồ sơ trẻ
    child = db.query(ChildProfile).filter(
        ChildProfile.user_id == user_id
    ).first()

    if not child:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tài khoản chưa có hồ sơ trẻ"
        )

    measure_date = growth_data.measure_date

    # 2. Tính tháng tuổi
    age_months = calculate_age_months(
        child.date_of_birth,
        measure_date
    )

    if age_months < 0 or age_months > 36:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ngày đo không hợp lệ với độ tuổi được hỗ trợ"
        )

    # 3. Quy đổi chiều cao đứng sang chiều dài tương đương
    height_cm = growth_data.height

    if age_months < 24:
        height_cm += 0.7

    # 4. Tính BMI
    height_m = height_cm / 100
    bmi = growth_data.weight / (height_m ** 2)

    # 5. Tính BMI Z-score theo chuẩn WHO
    bmi_z_score, growth_status = calculate_bmi_z_score(
        db=db,
        gender=child.gender,
        age_months=age_months,
        bmi=bmi
    )

    # 6. Tạo bản ghi tăng trưởng
    new_measure = GrowthMeasure(
        child_id=child.child_id,
        measure_date=measure_date,
        weight=growth_data.weight,
        height=growth_data.height,
        bmi=round(bmi, 2),
        bmi_z_score=bmi_z_score,
        growth_status=growth_status
    )

    db.add(new_measure)

    # 7. Commit hoặc flush tùy trường hợp
    if commit:
        db.commit()
    else:
        db.flush()

    db.refresh(new_measure)

    return new_measure


def get_growth_history(db: Session, user_id: int):
    child = db.query(ChildProfile).filter(
        ChildProfile.user_id == user_id
    ).first()

    if not child:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tài khoản chưa có hồ sơ trẻ"
        )

    return db.query(GrowthMeasure).filter(
        GrowthMeasure.child_id == child.child_id
    ).order_by(
        GrowthMeasure.measure_date.desc(),
        GrowthMeasure.measure_id.desc()
    ).all()
