
import sys
from pathlib import Path

# Đảm bảo Python tìm được package app khi chạy script
BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

import argparse
import re
import pandas as pd

from sqlalchemy import inspect, text
from sqlalchemy.exc import SQLAlchemyError

from app.database.connection import engine, SessionLocal, Base

# Import toàn bộ model để đăng ký metadata
import app.models

from app.models.vaccine import (
    Vaccine,
    Regimen,
    RegimenDose,
    RegimenVaccine,
    RegimenDoseDependency,
    VaccineGroup,
    VaccineGroupMember,
    VaccineInteraction,
)


# =====================================================
# CẤU HÌNH
# =====================================================

EXCEL_PATH = BACKEND_DIR / "data" / "vaccine_master_data.xlsx"

# Chỉ thao tác trên 8 bảng dữ liệu nền vaccine
MODEL_MAP = {
    "vaccines": Vaccine,
    "regimens": Regimen,
    "regimen_doses": RegimenDose,
    "regimen_vaccines": RegimenVaccine,
    "vaccine_groups": VaccineGroup,
    "vaccine_group_members": VaccineGroupMember,
    "vaccine_interactions": VaccineInteraction,
    "regimen_dose_dependencies": RegimenDoseDependency,
}

# Thứ tự nạp: bảng cha trước bảng con
INSERT_ORDER = [
    "vaccines",
    "regimens",
    "regimen_doses",
    "regimen_vaccines",
    "vaccine_groups",
    "vaccine_group_members",
    "vaccine_interactions",
    "regimen_dose_dependencies",
]

# Thứ tự xóa: bảng con trước bảng cha
DELETE_ORDER = list(reversed(INSERT_ORDER))


# =====================================================
# ÁNH XẠ TÊN CỘT
# =====================================================

COLUMN_ALIASES = {
    "vaccines": {
        "vaccine_name": ["name"],
    },

    "regimens": {},

    "regimen_doses": {},

    "regimen_vaccines": {},

    "vaccine_groups": {},

    "vaccine_group_members": {},

    "vaccine_interactions": {},

    "regimen_dose_dependencies": {
        "recommended_interval_end_days": [
            "max_interval_days"
        ],
    },
}


# =====================================================
# KIỂU DỮ LIỆU
# =====================================================

BOOLEAN_COLUMNS = {
    "is_live_attenuated",
    "is_booster",
    "is_enabled",
}

INTEGER_COLUMNS = {
    "id",
    "regimen_id",
    "regimen_dose_id",
    "depends_on_regimen_dose_id",
    "vaccine_id",
    "vaccine_group_id",
    "dose_number",
    "min_start_age_days",
    "max_start_age_days",
    "min_age_days",
    "recommended_age_days",
    "recommended_age_end_days",
    "max_age_days",
    "min_interval_days",
    "recommended_interval_days",
    "recommended_interval_end_days",
    "min_spacing_days",
}


# =====================================================
# HÀM CHUẨN HÓA
# =====================================================

def normalize_column_name(name):
    name = str(name).strip().lower()
    name = re.sub(r"[\s\-]+", "_", name)
    name = re.sub(r"[^a-z0-9_]", "", name)
    return name.strip("_")


def is_empty(value):
    if value is None:
        return True

    try:
        return bool(pd.isna(value))
    except (TypeError, ValueError):
        return False


def clean_value(value, column):
    if is_empty(value):
        return None

    if isinstance(value, str):
        value = value.strip()

        if value.lower() in ("", "nan", "none", "null"):
            return None

    if column in BOOLEAN_COLUMNS:
        if isinstance(value, bool):
            return value

        if value in (0, 1):
            return bool(value)

        normalized = str(value).strip().lower()

        if normalized in ("true", "yes", "y", "1", "có"):
            return True

        if normalized in ("false", "no", "n", "0", "không"):
            return False

        raise ValueError(
            f"Giá trị Boolean không hợp lệ ở cột {column}: {value}"
        )

    if column in INTEGER_COLUMNS:
        try:
            number = float(value)

            if not number.is_integer():
                raise ValueError

            return int(number)

        except (TypeError, ValueError):
            raise ValueError(
                f"Giá trị số nguyên không hợp lệ "
                f"ở cột {column}: {value}"
            )

    return value


# =====================================================
# ĐỌC EXCEL
# =====================================================

def read_excel_sheets():
    if not EXCEL_PATH.exists():
        raise FileNotFoundError(
            f"Không tìm thấy file Excel: {EXCEL_PATH}"
        )

    excel = pd.ExcelFile(EXCEL_PATH)

    missing_sheets = (
        set(MODEL_MAP.keys()) - set(excel.sheet_names)
    )

    if missing_sheets:
        raise ValueError(
            f"Excel thiếu các sheet: {sorted(missing_sheets)}"
        )

    print("\n========== ĐỌC EXCEL ==========")

    result = {}

    for sheet_name in INSERT_ORDER:
        df = pd.read_excel(
            excel,
            sheet_name=sheet_name,
            dtype=object
        )

        df.columns = [
            normalize_column_name(col)
            for col in df.columns
        ]

        # Ánh xạ tên cột
        aliases = COLUMN_ALIASES.get(sheet_name, {})

        for target, alternatives in aliases.items():
            if target not in df.columns:
                for alternative in alternatives:
                    if alternative in df.columns:
                        df = df.rename(
                            columns={alternative: target}
                        )
                        break

        if df.columns.duplicated().any():
            raise ValueError(
                f"Sheet {sheet_name} có tên cột bị trùng."
            )

        df = df.dropna(how="all")

        result[sheet_name] = df

        print(
            f"{sheet_name}: {len(df)} dòng, "
            f"{len(df.columns)} cột"
        )

    return result


# =====================================================
# CHUẨN HÓA THEO SQLALCHEMY MODEL
# =====================================================

def prepare_dataframe(sheet_name, df):
    model = MODEL_MAP[sheet_name]

    model_columns = {
        column.name: column
        for column in model.__table__.columns
    }

    # Chỉ lấy cột có trong model.
    # Các cột metadata cũ như verification_status
    # sẽ không được đưa vào database.
    valid_columns = [
        col for col in df.columns
        if col in model_columns
    ]

    unknown_columns = [
        col for col in df.columns
        if col not in model_columns
    ]

    if unknown_columns:
        print(
            f"  Bỏ qua cột metadata ở {sheet_name}: "
            f"{unknown_columns}"
        )

    df = df[valid_columns].copy()

    # Kiểm tra cột bắt buộc
    missing_required = []

    for column_name, column in model_columns.items():
        if (
            not column.nullable
            and not column.primary_key
            and column.default is None
            and column.server_default is None
            and column_name not in df.columns
        ):
            missing_required.append(column_name)

    if missing_required:
        raise ValueError(
            f"Sheet {sheet_name} thiếu cột bắt buộc: "
            f"{missing_required}"
        )

    records = []

    for row_index, row in df.iterrows():
        record = {}

        for column_name in df.columns:
            record[column_name] = clean_value(
                row[column_name],
                column_name
            )

        # Kiểm tra trường NOT NULL
        for column_name, column in model_columns.items():
            if (
                not column.nullable
                and not column.primary_key
                and column.default is None
                and column.server_default is None
            ):
                if record.get(column_name) is None:
                    raise ValueError(
                        f"Sheet {sheet_name}, dòng Excel "
                        f"{row_index + 2}: "
                        f"thiếu {column_name}"
                    )

        records.append(record)

    # Kiểm tra ID trùng
    if "id" in df.columns:
        ids = [
            record.get("id")
            for record in records
        ]

        if len(ids) != len(set(ids)):
            raise ValueError(
                f"Sheet {sheet_name} có ID bị trùng."
            )

    return records


# =====================================================
# KIỂM TRA QUAN HỆ TRƯỚC KHI IMPORT
# =====================================================

def validate_records(data):
    def ids(sheet, field="id"):
        return {
            row[field]
            for row in data[sheet]
            if row.get(field) is not None
        }

    vaccine_ids = ids("vaccines")
    regimen_ids = ids("regimens")
    dose_ids = ids("regimen_doses")
    group_ids = ids("vaccine_groups")

    vaccine_codes = {
        row["vaccine_code"]
        for row in data["vaccines"]
    }

    regimen_codes = {
        row["regimen_code"]
        for row in data["regimens"]
    }

    if len(vaccine_codes) != len(data["vaccines"]):
        raise ValueError("vaccine_code bị trùng.")

    if len(regimen_codes) != len(data["regimens"]):
        raise ValueError("regimen_code bị trùng.")

    # Kiểm tra regimen_doses
    for row in data["regimen_doses"]:
        if row["regimen_id"] not in regimen_ids:
            raise ValueError(
                f"Liều {row['id']} tham chiếu regimen_id "
                f"không tồn tại: {row['regimen_id']}"
            )

    # Kiểm tra regimen_vaccines
    for row in data["regimen_vaccines"]:
        if row["regimen_dose_id"] not in dose_ids:
            raise ValueError(
                f"regimen_dose_id không tồn tại: "
                f"{row['regimen_dose_id']}"
            )

        if row["vaccine_id"] not in vaccine_ids:
            raise ValueError(
                f"vaccine_id không tồn tại: {row['vaccine_id']}"
            )

    # Kiểm tra vaccine_group_members
    for row in data["vaccine_group_members"]:
        if row["vaccine_group_id"] not in group_ids:
            raise ValueError(
                f"vaccine_group_id không tồn tại: "
                f"{row['vaccine_group_id']}"
            )

        if row["vaccine_id"] not in vaccine_ids:
            raise ValueError(
                f"vaccine_id không tồn tại: {row['vaccine_id']}"
            )

    # Kiểm tra vaccine_interactions
    group_codes = {
        row["group_code"]
        for row in data["vaccine_groups"]
    }

    for row in data["vaccine_interactions"]:
        for field in ("vaccine_a_id", "vaccine_b_id"):
            value = row.get(field)

            if value is not None and value not in vaccine_ids:
                raise ValueError(
                    f"{field} tham chiếu vaccine không tồn tại: {value}"
                )

        for field in ("group_a", "group_b"):
            value = row.get(field)

            if value is not None and value not in group_codes:
                raise ValueError(
                    f"{field} tham chiếu nhóm không tồn tại: {value}"
                )

    # Kiểm tra dependency
    for row in data["regimen_dose_dependencies"]:
        if row["regimen_dose_id"] not in dose_ids:
            raise ValueError(
                f"Liều phụ thuộc không tồn tại: "
                f"{row['regimen_dose_id']}"
            )

        if row["depends_on_regimen_dose_id"] not in dose_ids:
            raise ValueError(
                f"Liều tiên quyết không tồn tại: "
                f"{row['depends_on_regimen_dose_id']}"
            )

        if (
            row["regimen_dose_id"]
            == row["depends_on_regimen_dose_id"]
        ):
            raise ValueError(
                "Một liều không thể phụ thuộc chính nó."
            )

    # Kiểm tra đủ 32 mã VAC nếu đây là bộ dữ liệu 32 VAC
    expected_codes = {
        f"VAC{i:02d}" for i in range(1, 33)
    }

    if len(vaccine_codes) == 32 and vaccine_codes != expected_codes:
        raise ValueError(
            "Danh mục VAC không khớp VAC01–VAC32."
        )

    print("\nKiểm tra quan hệ dữ liệu: PASS")


# =====================================================
# KIỂM TRA DATABASE HIỆN TẠI
# =====================================================

def check_existing_tables(replace=False):
    inspector = inspect(engine)

    existing_tables = set(inspector.get_table_names())

    target_tables = set(MODEL_MAP.keys())

    existing_target_tables = (
        existing_tables & target_tables
    )

    print("\n========== DATABASE HIỆN TẠI ==========")

    for table_name in MODEL_MAP:
        if table_name not in existing_target_tables:
            print(f"{table_name}: chưa tồn tại")
            continue

        with engine.connect() as connection:
            count = connection.execute(
                text(f'SELECT COUNT(*) FROM "{table_name}"')
            ).scalar_one()

        print(f"{table_name}: {count} dòng")

    if not replace:
        populated = []

        for table_name in existing_target_tables:
            with engine.connect() as connection:
                count = connection.execute(
                    text(f'SELECT COUNT(*) FROM "{table_name}"')
                ).scalar_one()

            if count > 0:
                populated.append(table_name)

        if populated:
            raise RuntimeError(
                "\nCác bảng vaccine đã có dữ liệu: "
                f"{populated}\n"
                "Script không tự ghi đè dữ liệu.\n"
                "Nếu bạn thực sự muốn thay thế toàn bộ "
                "dữ liệu master vaccine, hãy chạy thêm --replace."
            )


# =====================================================
# IMPORT DATABASE
# =====================================================

def import_data(data, replace=False):
    session = SessionLocal()

    try:
        print("\n========== BẮT ĐẦU IMPORT ==========")

        if replace:
            print("Chế độ thay thế dữ liệu vaccine.")

            # Xóa bảng con trước, bảng cha sau
            for table_name in DELETE_ORDER:
                model = MODEL_MAP[table_name]

                session.query(model).delete(
                    synchronize_session=False
                )

        for table_name in INSERT_ORDER:
            model = MODEL_MAP[table_name]
            records = data[table_name]

            if not records:
                print(f"{table_name}: 0 dòng")
                continue

            session.bulk_insert_mappings(
                model,
                records
            )

            print(
                f"Đã nạp {len(records)} dòng "
                f"vào {table_name}"
            )

        # Kiểm tra số dòng sau khi nạp
        session.flush()

        print("\n========== KIỂM TRA KẾT QUẢ ==========")

        for table_name in INSERT_ORDER:
            model = MODEL_MAP[table_name]

            actual_count = session.query(model).count()
            expected_count = len(data[table_name])

            print(
                f"{table_name}: "
                f"{actual_count}/{expected_count}"
            )

            if actual_count != expected_count:
                raise ValueError(
                    f"Số dòng {table_name} không khớp."
                )

        # Kiểm tra FK ở SQLite
        fk_errors = session.execute(
            text("PRAGMA foreign_key_check")
        ).fetchall()

        if fk_errors:
            raise ValueError(
                f"Phát hiện lỗi khóa ngoại: {fk_errors}"
            )

        session.commit()

        print("\nIMPORT THÀNH CÔNG!")

    except Exception:
        session.rollback()
        print("\nIMPORT THẤT BẠI - ĐÃ ROLLBACK.")
        raise

    finally:
        session.close()


# =====================================================
# MAIN
# =====================================================

def main():
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--replace",
        action="store_true",
        help="Thay thế toàn bộ dữ liệu master vaccine hiện có."
    )

    args = parser.parse_args()

    print("====================================")
    print(" BABYCARE - VACCINE MASTER IMPORT")
    print("====================================")

    print("Excel:", EXCEL_PATH)
    print("Database:", engine.url)

    # Tạo các bảng còn thiếu.
    # Không xóa hoặc sửa các bảng hiện có.
    Base.metadata.create_all(bind=engine)

    check_existing_tables(
        replace=args.replace
    )

    raw_sheets = read_excel_sheets()

    prepared_data = {}

    for sheet_name in INSERT_ORDER:
        prepared_data[sheet_name] = prepare_dataframe(
            sheet_name,
            raw_sheets[sheet_name]
        )

    validate_records(prepared_data)

    import_data(
        prepared_data,
        replace=args.replace
    )

    print("\n====================================")
    print(" HOÀN TẤT IMPORT VACCINE")
    print("====================================")


if __name__ == "__main__":
    main()
