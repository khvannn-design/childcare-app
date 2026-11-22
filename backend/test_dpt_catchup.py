from datetime import date

from app.database.connection import SessionLocal
from app.models.vaccine.immunization import ImmunizationRecord
from app.services.vaccine.vaccine_service import generate_or_recalculate_schedule

db = SessionLocal()

try:
    test_record = ImmunizationRecord(
        child_id=2,
        vaccine_id=8,
        regimen_dose_id=8,
        administered_date=date(2025, 10, 1),
        notes="DU LIEU GIA LAP - KIEM THU TIEM BU"
    )

    db.add(test_record)
    db.flush()

    rows = generate_or_recalculate_schedule(
        db=db,
        child_id=2
    )

    print("\n===== MO PHONG TIEM BU DPT BE 2 =====")

    for row in rows:
        if row.regimen_dose_id in (3, 8, 11):
            print(
                row.regimen_dose_id,
                row.scheduled_date,
                row.status,
                row.calculation_note
            )

finally:
    db.rollback()
    db.close()

print("\nDA ROLLBACK - KHONG LUU DU LIEU GIA LAP")
