
import csv
import sqlite3
from pathlib import Path

# =========================================
# 1. ĐƯỜNG DẪN
# =========================================

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = BASE_DIR / "childcare.db"

CSV_FILES = {
    "meal_catalog": DATA_DIR / "meal_catalog.csv",
    "meal_ingredients": DATA_DIR / "meal_ingredients.csv",
    "meal_steps": DATA_DIR / "meal_steps.csv",
    "meal_nutrition": DATA_DIR / "meal_nutrition.csv",
    "meal_allergens": DATA_DIR / "meal_allergens.csv",
}

# =========================================
# 2. THỨ TỰ IMPORT
# =========================================

TABLE_ORDER = [
    "meal_catalog",
    "meal_ingredients",
    "meal_steps",
    "meal_nutrition",
    "meal_allergens",
]

DELETE_ORDER = [
    "meal_allergens",
    "meal_nutrition",
    "meal_steps",
    "meal_ingredients",
    "meal_catalog",
]

# =========================================
# 3. ĐỊNH NGHĨA CẤU TRÚC BẢNG MỚI
# TẤT CẢ CÁC ID ĐỀU LÀ TEXT
# =========================================

TABLES = {
    "meal_catalog": {
        "columns": [
            "menu_id",
            "month_condition",
            "min_month",
            "max_month",
            "growth_status_condition",
            "meal_type",
            "dish_name",
            "serving_size",
            "dish_image",
        ],
        "integer_columns": [
            "min_month",
            "max_month",
        ],
        "schema": """
            CREATE TABLE meal_catalog_new (
                menu_id TEXT PRIMARY KEY,
                month_condition TEXT,
                min_month INTEGER,
                max_month INTEGER,
                growth_status_condition TEXT,
                meal_type TEXT,
                dish_name TEXT NOT NULL,
                serving_size TEXT,
                dish_image TEXT
            )
        """,
    },

    "meal_ingredients": {
        "columns": [
            "ingredient_id",
            "menu_id",
            "ingredient_name",
            "quantity",
            "unit",
        ],
        "integer_columns": [],
        "schema": """
            CREATE TABLE meal_ingredients_new (
                ingredient_id TEXT PRIMARY KEY,
                menu_id TEXT NOT NULL,
                ingredient_name TEXT NOT NULL,
                quantity TEXT,
                unit TEXT,
                FOREIGN KEY (menu_id)
                    REFERENCES meal_catalog_new(menu_id)
                    ON DELETE CASCADE
            )
        """,
    },

    "meal_steps": {
        "columns": [
            "step_id",
            "menu_id",
            "step_number",
            "step_title",
            "step_description",
        ],
        "integer_columns": [
            "step_number",
        ],
        "schema": """
            CREATE TABLE meal_steps_new (
                step_id TEXT PRIMARY KEY,
                menu_id TEXT NOT NULL,
                step_number INTEGER,
                step_title TEXT,
                step_description TEXT,
                FOREIGN KEY (menu_id)
                    REFERENCES meal_catalog_new(menu_id)
                    ON DELETE CASCADE
            )
        """,
    },

    "meal_nutrition": {
        "columns": [
            "nutrition_id",
            "menu_id",
            "nutrient_name",
            "nutrient_benefit",
        ],
        "integer_columns": [],
        "schema": """
            CREATE TABLE meal_nutrition_new (
                nutrition_id TEXT PRIMARY KEY,
                menu_id TEXT NOT NULL,
                nutrient_name TEXT,
                nutrient_benefit TEXT,
                FOREIGN KEY (menu_id)
                    REFERENCES meal_catalog_new(menu_id)
                    ON DELETE CASCADE
            )
        """,
    },

    "meal_allergens": {
        "columns": [
            "allergen_id",
            "menu_id",
            "ingredient_name",
            "allergen_name",
            "avoid_target",
            "parent_advice",
        ],
        "integer_columns": [],
        "schema": """
            CREATE TABLE meal_allergens_new (
                allergen_id TEXT PRIMARY KEY,
                menu_id TEXT NOT NULL,
                ingredient_name TEXT,
                allergen_name TEXT,
                avoid_target TEXT,
                parent_advice TEXT,
                FOREIGN KEY (menu_id)
                    REFERENCES meal_catalog_new(menu_id)
                    ON DELETE CASCADE
            )
        """,
    },
}


# =========================================
# 4. KIỂM TRA FILE CSV
# =========================================

def check_files():

    if not DB_PATH.exists():
        raise FileNotFoundError(
            f"Không tìm thấy database: {DB_PATH}"
        )

    for table_name, path in CSV_FILES.items():

        if not path.exists():
            raise FileNotFoundError(
                f"Không tìm thấy file: {path}"
            )

    print("Đã tìm thấy database và đầy đủ 5 file CSV.")


# =========================================
# 5. ĐỌC CSV
# =========================================

def read_csv(table_name):

    config = TABLES[table_name]
    path = CSV_FILES[table_name]

    rows = []

    with open(
        path,
        "r",
        encoding="utf-8-sig",
        newline=""
    ) as file:

        reader = csv.DictReader(file)

        if not reader.fieldnames:
            raise ValueError(
                f"{path.name} không có header."
            )

        missing = (
            set(config["columns"]) - set(reader.fieldnames)
        )

        if missing:
            raise ValueError(
                f"{path.name} thiếu cột: {sorted(missing)}"
            )

        for line_number, row in enumerate(reader, start=2):

            item = {}

            for column in config["columns"]:

                value = row.get(column)

                if value is not None:
                    value = value.strip()

                if value == "":
                    value = None

                # Tất cả cột ID và khóa ngoại là TEXT
                if column.endswith("_id"):

                    if value is None:
                        raise ValueError(
                            f"{path.name}, dòng {line_number}: "
                            f"Thiếu {column}."
                        )

                    value = str(value)

                # Chỉ chuyển các cột số thực sự
                elif column in config["integer_columns"]:

                    if value is not None:
                        try:
                            value = int(value)
                        except ValueError:
                            raise ValueError(
                                f"{path.name}, dòng {line_number}: "
                                f"{column} không hợp lệ: {value}"
                            )

                item[column] = value

            rows.append(item)

    return rows


# =========================================
# 6. KIỂM TRA QUAN HỆ VỚI BẢNG KHÁC
# =========================================

def check_external_references(conn):

    target_tables = set(TABLES.keys())

    existing_tables = [
        row[0]
        for row in conn.execute("""
            SELECT name
            FROM sqlite_master
            WHERE type = 'table'
        """).fetchall()
    ]

    references = []

    for table_name in existing_tables:

        if table_name in target_tables:
            continue

        foreign_keys = conn.execute(
            f'PRAGMA foreign_key_list("{table_name}")'
        ).fetchall()

        for fk in foreign_keys:

            referenced_table = fk[2]

            if referenced_table in target_tables:
                references.append(
                    (table_name, referenced_table)
                )

    if references:
        raise RuntimeError(
            "Có bảng bên ngoài đang tham chiếu đến "
            f"các bảng món ăn: {references}. "
            "Dừng migration để tránh ảnh hưởng dữ liệu."
        )


# =========================================
# 7. KIỂM TRA DỮ LIỆU CŨ
# =========================================

def check_existing_data(conn):

    for table_name in TABLE_ORDER:

        count = conn.execute(
            f'SELECT COUNT(*) FROM "{table_name}"'
        ).fetchone()[0]

        if count > 0:
            raise RuntimeError(
                f"Bảng {table_name} hiện có {count} bản ghi. "
                "Script này chỉ dành cho trường hợp 5 bảng "
                "đang trống như tình trạng đã xác nhận."
            )


# =========================================
# 8. TẠO BẢNG MỚI VÀ IMPORT CSV
# =========================================

def create_and_import(conn, data):

    # Xóa bảng tạm nếu còn từ lần chạy trước
    for table_name in TABLE_ORDER:
        conn.execute(
            f'DROP TABLE IF EXISTS "{table_name}_new"'
        )

    # Tạo bảng tạm
    for table_name in TABLE_ORDER:
        conn.execute(TABLES[table_name]["schema"])

    print("\nĐã tạo cấu trúc bảng mới.")

    # Import dữ liệu
    for table_name in TABLE_ORDER:

        config = TABLES[table_name]
        rows = data[table_name]
        columns = config["columns"]

        column_names = ", ".join(columns)
        placeholders = ", ".join(["?"] * len(columns))

        sql = (
            f'INSERT INTO "{table_name}_new" '
            f'({column_names}) VALUES ({placeholders})'
        )

        values = [
            tuple(row[column] for column in columns)
            for row in rows
        ]

        if values:
            conn.executemany(sql, values)

        print(
            f"{table_name}: {len(rows)} bản ghi đã nhập."
        )


# =========================================
# 9. THAY THẾ CẤU TRÚC BẢNG CŨ
# =========================================

def replace_old_tables(conn):

    # Xóa bảng cũ theo thứ tự bảng con -> bảng cha
    for table_name in DELETE_ORDER:
        conn.execute(
            f'DROP TABLE "{table_name}"'
        )

    # Đổi tên bảng cha trước
    conn.execute("""
        ALTER TABLE meal_catalog_new
        RENAME TO meal_catalog
    """)

    # Sau khi đổi tên bảng cha,
    # các khóa ngoại của bảng tạm sẽ được cập nhật.
    conn.execute("""
        ALTER TABLE meal_ingredients_new
        RENAME TO meal_ingredients
    """)

    conn.execute("""
        ALTER TABLE meal_steps_new
        RENAME TO meal_steps
    """)

    conn.execute("""
        ALTER TABLE meal_nutrition_new
        RENAME TO meal_nutrition
    """)

    conn.execute("""
        ALTER TABLE meal_allergens_new
        RENAME TO meal_allergens
    """)


# =========================================
# 10. KIỂM TRA KẾT QUẢ
# =========================================

def verify_data(conn):

    errors = conn.execute(
        "PRAGMA foreign_key_check"
    ).fetchall()

    if errors:
        raise RuntimeError(
            f"Lỗi khóa ngoại: {errors}"
        )

    print("\n========== KẾT QUẢ IMPORT ==========")

    for table_name in TABLE_ORDER:

        count = conn.execute(
            f'SELECT COUNT(*) FROM "{table_name}"'
        ).fetchone()[0]

        print(f"{table_name}: {count} bản ghi")

    print("\n========== KIỂU DỮ LIỆU ID ==========")

    for table_name in TABLE_ORDER:

        columns = conn.execute(
            f'PRAGMA table_info("{table_name}")'
        ).fetchall()

        id_columns = [
            (column[1], column[2])
            for column in columns
            if column[1].endswith("_id")
        ]

        print(table_name, id_columns)

    # Kiểm tra mã ID mẫu
    print("\n========== MÃ ID MẪU ==========")

    for table_name in TABLE_ORDER:

        id_column = TABLES[table_name]["columns"][0]

        samples = conn.execute(
            f'SELECT "{id_column}" FROM "{table_name}" LIMIT 3'
        ).fetchall()

        print(table_name, samples)


# =========================================
# 11. CHƯƠNG TRÌNH CHÍNH
# =========================================

def main():

    check_files()

    print("\nĐang đọc CSV...")

    data = {
        table_name: read_csv(table_name)
        for table_name in TABLE_ORDER
    }

    print("Đọc CSV hoàn tất.")

    conn = sqlite3.connect(DB_PATH)

    try:

        # Bật kiểm tra FK sau khi migration hoàn tất.
        conn.execute("PRAGMA foreign_keys = OFF")

        check_external_references(conn)
        check_existing_data(conn)

        # Tất cả thay đổi nằm trong một transaction
        conn.execute("BEGIN IMMEDIATE")

        create_and_import(conn, data)

        replace_old_tables(conn)

        # Kiểm tra khóa ngoại trước khi commit
        verify_data(conn)

        conn.commit()

        print("\nIMPORT VÀ MIGRATION THÀNH CÔNG!")

    except Exception:

        conn.rollback()

        print(
            "\nTHẤT BẠI: Đã hoàn tác toàn bộ thay đổi."
        )

        raise

    finally:

        conn.execute("PRAGMA foreign_keys = ON")
        conn.close()


if __name__ == "__main__":
    main()
