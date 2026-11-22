from sqlalchemy import text
from app.database.connection import engine

with engine.connect() as c:
    q = text("""
        SELECT
            dep.id,
            dep.regimen_dose_id,
            target.regimen_id,
            target.dose_number,
            dep.depends_on_regimen_dose_id,
            predecessor.regimen_id,
            predecessor.dose_number,
            dep.dependency_type,
            dep.min_interval_days,
            dep.recommended_interval_days,
            dep.description
        FROM regimen_dose_dependencies dep
        JOIN regimen_doses target
            ON target.id = dep.regimen_dose_id
        JOIN regimen_doses predecessor
            ON predecessor.id = dep.depends_on_regimen_dose_id
        WHERE target.regimen_id = 8
          AND target.dose_number = 2
        ORDER BY dep.id
    """)

    for row in c.execute(q):
        print(row)
