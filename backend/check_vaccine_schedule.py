from sqlalchemy import text
from app.database.connection import engine

with engine.connect() as c:

    q = text("""
        SELECT status, COUNT(*)
        FROM patient_vaccine_schedules
        WHERE child_id = 2
        GROUP BY status
    """)

    print("\n===== THONG KE =====")

    for row in c.execute(q).fetchall():
        print(row)

    q = text("""
        SELECT
            r.regimen_code,
            d.dose_number,
            v.vaccine_name,
            s.scheduled_date,
            s.status,
            s.calculation_note
        FROM patient_vaccine_schedules s
        JOIN regimen_doses d
            ON d.id = s.regimen_dose_id
        JOIN regimen_vaccines rv
            ON rv.regimen_dose_id = d.id
        JOIN vaccines v
            ON v.id = rv.vaccine_id
        JOIN regimens r
            ON r.id = d.regimen_id
        WHERE
            s.child_id = 2
            AND (
                r.regimen_code IN (
                    'IPV',
                    'PNEUMOCOCCAL',
                    'DPT_BOOSTER'
                )
                OR d.id IN (4, 9, 12)
            )
        ORDER BY r.id, d.dose_number
    """)

    print("\n===== CAC MUI CAN KIEM TRA =====")

    for row in c.execute(q).fetchall():
        print(row)
