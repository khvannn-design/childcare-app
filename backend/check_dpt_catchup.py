from sqlalchemy import text
from app.database.connection import engine

with engine.connect() as c:
    q = text("""
        SELECT
            d.id AS dose_id,
            d.dose_number,
            v.vaccine_name,
            s.scheduled_date,
            s.earliest_date,
            s.latest_date,
            s.status,
            s.calculation_note,
            ir.administered_date AS actual_date
        FROM regimen_doses d
        JOIN regimens r ON r.id = d.regimen_id
        LEFT JOIN patient_vaccine_schedules s
            ON s.regimen_dose_id = d.id
            AND s.child_id = 2
        LEFT JOIN regimen_vaccines rv
            ON rv.regimen_dose_id = d.id
        LEFT JOIN vaccines v ON v.id = rv.vaccine_id
        LEFT JOIN immunization_records ir
            ON ir.regimen_dose_id = d.id
            AND ir.child_id = 2
        WHERE r.regimen_code = 'DPT_HEPB_HIB'
        ORDER BY d.dose_number
    """)

    print("===== DPT - LICH TIEM CUA BE 2 =====")
    for row in c.execute(q):
        print(row)
