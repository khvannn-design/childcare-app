from sqlalchemy import text
from app.database.connection import engine

with engine.connect() as c:
    q = text("""
        SELECT
            ir.id,
            ir.child_id,
            ir.regimen_dose_id,
            r.regimen_code,
            d.dose_number,
            v.vaccine_code,
            v.vaccine_name,
            ir.administered_date
        FROM immunization_records ir
        LEFT JOIN regimen_doses d
            ON d.id = ir.regimen_dose_id
        LEFT JOIN regimens r
            ON r.id = d.regimen_id
        LEFT JOIN vaccines v
            ON v.id = ir.vaccine_id
        WHERE ir.child_id = 2
        ORDER BY ir.administered_date, ir.id
    """)

    print("===== LICH SU TIEM THUC TE CUA BE 2 =====")
    for row in c.execute(q):
        print(row)
