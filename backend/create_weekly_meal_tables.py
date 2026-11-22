import sqlite3
from pathlib import Path


# Đường dẫn database
BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "childcare.db"


def create_weekly_meal_tables():
    if not DB_PATH.exists():
        raise FileNotFoundError(
            f"Không tìm thấy database: {DB_PATH}"
        )

    connection = sqlite3.connect(DB_PATH)

    try:
        connection.execute("PRAGMA foreign_keys = ON")

        # Xác nhận bảng meal_catalog và kiểu dữ liệu menu_id
        catalog_columns = connection.execute(
            "PRAGMA table_info(meal_catalog)"
        ).fetchall()

        if not catalog_columns:
            raise RuntimeError(
                "Không tìm thấy bảng meal_catalog. "
                "Dừng tạo bảng để tránh tạo khóa ngoại sai."
            )

        menu_id_column = next(
            (column for column in catalog_columns if column[1] == "menu_id"),
            None,
        )

        if menu_id_column is None or menu_id_column[2].upper() != "TEXT":
            raise RuntimeError(
                "meal_catalog.menu_id không có kiểu TEXT như dự kiến. "
                "Không tạo bảng."
            )

        # Kiểm tra bảng tuần đã tồn tại chưa
        existing_tables = {
            row[0]
            for row in connection.execute(
                """
                SELECT name
                FROM sqlite_master
                WHERE type = 'table'
                """
            ).fetchall()
        }

        connection.execute("BEGIN")

        # Bảng lưu thực đơn theo tuần của từng bé
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS weekly_meal_plans (
                plan_id TEXT PRIMARY KEY,
                child_id INTEGER NOT NULL,
                week_start_date DATE NOT NULL,
                week_end_date DATE NOT NULL,
                created_at DATETIME NOT NULL,

                CONSTRAINT uq_weekly_plan_child_week
                    UNIQUE (child_id, week_start_date),

                FOREIGN KEY (child_id)
                    REFERENCES child_profiles(child_id)
                    ON DELETE CASCADE
            )
            """
        )

        # Bảng lưu từng món trong thực đơn tuần
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS weekly_meal_items (
                item_id TEXT PRIMARY KEY,
                plan_id TEXT NOT NULL,
                menu_id TEXT NOT NULL,
                meal_date DATE NOT NULL,
                day_of_week INTEGER NOT NULL,
                meal_type TEXT NOT NULL,

                CONSTRAINT uq_weekly_item_plan_date_type
                    UNIQUE (plan_id, meal_date, meal_type),

                FOREIGN KEY (plan_id)
                    REFERENCES weekly_meal_plans(plan_id)
                    ON DELETE CASCADE,

                FOREIGN KEY (menu_id)
                    REFERENCES meal_catalog(menu_id)
                    ON DELETE RESTRICT,

                CHECK (day_of_week BETWEEN 1 AND 7),

                CHECK (
                    meal_type IN (
                        'Bữa sáng',
                        'Bữa trưa',
                        'Bữa chiều',
                        'Bữa tối'
                    )
                )
            )
            """
        )

        # Index giúp truy vấn thực đơn nhanh hơn
        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS
            ix_weekly_meal_plans_child_id
            ON weekly_meal_plans(child_id)
            """
        )

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS
            ix_weekly_meal_items_plan_id
            ON weekly_meal_items(plan_id)
            """
        )

        connection.execute(
            """
            CREATE INDEX IF NOT EXISTS
            ix_weekly_meal_items_menu_id
            ON weekly_meal_items(menu_id)
            """
        )

        # Kiểm tra khóa ngoại của hai bảng
        plan_foreign_keys = connection.execute(
            "PRAGMA foreign_key_list(weekly_meal_plans)"
        ).fetchall()

        item_foreign_keys = connection.execute(
            "PRAGMA foreign_key_list(weekly_meal_items)"
        ).fetchall()

        if not plan_foreign_keys or len(item_foreign_keys) < 2:
            raise RuntimeError(
                "Thiếu khóa ngoại trong các bảng thực đơn tuần."
            )

        # Kiểm tra dữ liệu hiện có có vi phạm khóa ngoại không
        violations = connection.execute(
            "PRAGMA foreign_key_check"
        ).fetchall()

        if violations:
            raise RuntimeError(
                f"Phát hiện vi phạm khóa ngoại: {violations}"
            )

        connection.commit()

        print("ĐÃ TẠO BẢNG THỰC ĐƠN TUẦN THÀNH CÔNG!")
        print("1. weekly_meal_plans")
        print("2. weekly_meal_items")

        print("\nKHÓA NGOẠI weekly_meal_plans:")
        for row in plan_foreign_keys:
            print(row)

        print("\nKHÓA NGOẠI weekly_meal_items:")
        for row in item_foreign_keys:
            print(row)

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


if __name__ == "__main__":
    create_weekly_meal_tables()