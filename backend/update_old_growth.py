
from datetime import date
import math

from sqlalchemy import text

from app.database.connection import SessionLocal
from app.models.child import ChildProfile
from app.models.growth import GrowthMeasure


def calculate_age_months(date_of_birth: date, measure_date: date):
    age_months = (
        (measure_date.year - date_of_birth.year) * 12
        + measure_date.month - date_of_birth.month
    )

    if measure_date.day < date_of_birth.day:
        age_months -= 1

    return age_months


def calculate_growth_status(z_score: float):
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


def update_old_growth():
    db = SessionLocal()

    try:
        measurements = (
            db.query(GrowthMeasure, ChildProfile)
            .join(
                ChildProfile,
                GrowthMeasure.child_id == ChildProfile.child_id
            )
            .order_by(GrowthMeasure.measure_id)
            .all()
        )

        updated_count = 0
        skipped_count = 0

        # Tính toán trước, chưa cập nhật database
        update_values = []

        for measure, child in measurements:

            age_months = calculate_age_months(
                child.date_of_birth,
                measure.measure_date
            )

            # Chỉ hỗ trợ từ 0 đến 36 tháng
            if age_months < 0 or age_months > 36:
                print(
                    f"Bỏ qua measure_id={measure.measure_id}: "
                    f"Tuổi {age_months} tháng ngoài phạm vi."
                )
                skipped_count += 1
                continue

            # Kiểm tra giới tính
            if child.gender not in ("male", "female"):
                raise ValueError(
                    f"Giới tính không hợp lệ tại measure_id="
                    f"{measure.measure_id}: {child.gender}"
                )

            # Tra cứu LMS từ bảng WHO
            standard = db.execute(
                text("""
                    SELECT "L", "M", "S"
                    FROM who_standards
                    WHERE gender = :gender
                    AND month_age = :month_age
                """),
                {
                    "gender": child.gender,
                    "month_age": age_months
                }
            ).mappings().first()

            if not standard:
                raise ValueError(
                    f"Thiếu dữ liệu WHO cho "
                    f"{child.gender}, tháng tuổi {age_months}."
                )

            L = float(standard["L"])
            M = float(standard["M"])
            S = float(standard["S"])

            # Chiều cao nhập là chiều cao đứng.
            # Bé dưới 24 tháng: cộng 0.7 cm.
            height_cm = measure.height

            if age_months < 24:
                height_cm += 0.7

            height_m = height_cm / 100

            # Tính lại BMI
            bmi = measure.weight / (height_m ** 2)

            # Tính BMI Z-score theo LMS
            if L == 0:
                z_score = math.log(bmi / M) / S
            else:
                z_score = (
                    ((bmi / M) ** L - 1)
                    / (L * S)
                )

            if not math.isfinite(z_score):
                raise ValueError(
                    f"Z-score không hợp lệ tại measure_id="
                    f"{measure.measure_id}"
                )

            growth_status = calculate_growth_status(z_score)

            update_values.append({
                "measure_id": measure.measure_id,
                "bmi": round(bmi, 2),
                "bmi_z_score": round(z_score, 2),
                "growth_status": growth_status
            })

        # Chỉ cập nhật khi toàn bộ dữ liệu đã tính thành công
        for item in update_values:
            db.query(GrowthMeasure).filter(
                GrowthMeasure.measure_id == item["measure_id"]
            ).update({
                GrowthMeasure.bmi: item["bmi"],
                GrowthMeasure.bmi_z_score: item["bmi_z_score"],
                GrowthMeasure.growth_status: item["growth_status"]
            })

            updated_count += 1

        db.commit()

        print("\n===== KẾT QUẢ CẬP NHẬT =====")
        print(f"Số bản ghi đã cập nhật: {updated_count}")
        print(f"Số bản ghi bỏ qua: {skipped_count}")
        print("Hoàn tất!")

    except Exception as error:
        db.rollback()
        print("\nCó lỗi xảy ra. Database đã rollback.")
        print(f"Chi tiết: {error}")

    finally:
        db.close()


if __name__ == "__main__":
    update_old_growth()
