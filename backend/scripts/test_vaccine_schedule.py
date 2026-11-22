
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

import app.models

from app.database.connection import SessionLocal
from app.models.child import ChildProfile

from app.services.vaccine.vaccine_service import (
    generate_or_recalculate_schedule,
)


db = SessionLocal()

try:
    child = (
        db.query(ChildProfile)
        .order_by(ChildProfile.child_id.asc())
        .first()
    )

    if child is None:
        print("Database chưa có hồ sơ trẻ.")
    else:
        print("Bé:", child.full_name)
        print("Ngày sinh:", child.date_of_birth)

        schedules = generate_or_recalculate_schedule(
            db=db,
            child_id=child.child_id
        )

        db.commit()

        print("\n========== LỊCH TIÊM ==========")

        for schedule in schedules:
            print(
                f"Mũi {schedule.regimen_dose_id} | "
                f"Ngày: {schedule.scheduled_date} | "
                f"Sớm nhất: {schedule.earliest_date} | "
                f"Trạng thái: {schedule.status}"
            )

        print(
            f"\nĐã tạo/cập nhật {len(schedules)} lịch tiêm."
        )

except Exception as error:
    db.rollback()
    print("LỖI:", error)
    raise

finally:
    db.close()
