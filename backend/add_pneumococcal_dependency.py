
import sqlite3

conn = sqlite3.connect("childcare.db")

try:
    cursor = conn.cursor()

    cursor.execute("""
        INSERT OR IGNORE INTO regimen_dose_dependencies (
            regimen_dose_id,
            depends_on_regimen_dose_id,
            dependency_type,
            min_interval_days,
            recommended_interval_days,
            description
        )
        VALUES (
            15,
            13,
            'INTERVAL',
            28,
            28,
            'Phế cầu mũi 3 cách Phế cầu mũi 2 ít nhất 28 ngày'
        )
    """)

    conn.commit()

    rows = cursor.execute("""
        SELECT *
        FROM regimen_dose_dependencies
        WHERE regimen_dose_id = 15
          AND depends_on_regimen_dose_id = 13
    """).fetchall()

    print("Quan he Phế cầu mũi 3:")
    for row in rows:
        print(row)

    print("\nCap nhat thanh cong!")

except Exception:
    conn.rollback()
    raise

finally:
    conn.close()