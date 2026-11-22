
import sqlite3

conn = sqlite3.connect("childcare.db")

try:
    cursor = conn.cursor()

    columns = [
        row[1]
        for row in cursor.execute(
            "PRAGMA table_info(vaccines)"
        ).fetchall()
    ]

    if "administration_route" not in columns:
        cursor.execute("""
            ALTER TABLE vaccines
            ADD COLUMN administration_route
            VARCHAR(20) NOT NULL DEFAULT 'injection'
        """)

    cursor.execute("""
        UPDATE vaccines
        SET administration_route = 'oral'
        WHERE UPPER(vaccine_name) LIKE '%OPV%'
           OR UPPER(vaccine_name) LIKE '%ROTA%'
    """)

    conn.commit()

    rows = cursor.execute("""
        SELECT vaccine_name, administration_route
        FROM vaccines
    """).fetchall()

    for row in rows:
        print(row)

    print("\nCap nhat thanh cong!")

except Exception:
    conn.rollback()
    raise

finally:
    conn.close()
