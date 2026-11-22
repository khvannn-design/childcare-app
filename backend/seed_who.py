
import math
from pathlib import Path

import openpyxl
from sqlalchemy import text

from app.database.connection import engine


BASE_DIR = Path(__file__).parent

FILES = {
    "male": BASE_DIR / "bfa-boys-zscore-expanded-tables.xlsx",
    "female": BASE_DIR / "bfa-girls-zscore-expanded-tables.xlsx",
}

# Ngày đại diện cho từng tháng tuổi
def get_target_day(month_age):
    return math.floor(month_age * 365.25 / 12 + 0.5)


def read_who_excel(file_path, gender):
    if not file_path.exists():
        raise FileNotFoundError(f"Không tìm thấy file: {file_path}")

    workbook = openpyxl.load_workbook(
        file_path,
        data_only=True,
        read_only=True
    )

    # Tự tìm sheet chứa dữ liệu LMS
    sheet = next(
        (
            ws for ws in workbook.worksheets
            if "z_exp" in ws.title.lower()
        ),
        None
    )

    if sheet is None:
        raise ValueError(
            f"Không tìm thấy sheet dữ liệu LMS trong {file_path.name}"
        )

    # Lập danh sách dữ liệu theo Day
    data_by_day = {}

    for row in sheet.iter_rows(min_row=2, values_only=True):
        day, l_value, m_value, s_value = row[:4]

        if any(value is None for value in (day, l_value, m_value, s_value)):
            continue

        data_by_day[int(day)] = (
            float(l_value),
            float(m_value),
            float(s_value)
        )

    # Lấy 37 mốc tháng tuổi
    clean_data = []

    for month_age in range(37):
        target_day = get_target_day(month_age)

        if target_day not in data_by_day:
            raise ValueError(
                f"{gender}: Không tìm thấy Day={target_day}"
            )

        L, M, S = data_by_day[target_day]

        clean_data.append({
            "gender": gender,
            "month_age": month_age,
            "L": L,
            "M": M,
            "S": S
        })

    workbook.close()
    return clean_data


def import_who_data():
    all_data = []

    # Đọc và làm sạch cả hai file trước khi ghi database
    for gender, file_path in FILES.items():
        clean_data = read_who_excel(file_path, gender)
        all_data.extend(clean_data)

        print(f"Đã xử lý {len(clean_data)} dòng: {gender}")

    if len(all_data) != 74:
        raise ValueError("Dữ liệu không đủ 74 dòng.")

    # Xóa dữ liệu cũ của cả hai giới tính và nạp lại
    with engine.begin() as connection:
        connection.execute(
            text("""
                DELETE FROM who_standards
                WHERE gender IN ('male', 'female')
            """)
        )

        connection.execute(
            text("""
                INSERT INTO who_standards
                    (gender, month_age, "L", "M", "S")
                VALUES
                    (:gender, :month_age, :L, :M, :S)
            """),
            all_data
        )

        # Kiểm tra số dòng sau khi nạp
        result = connection.execute(
            text("""
                SELECT gender, COUNT(*) AS total
                FROM who_standards
                WHERE gender IN ('male', 'female')
                GROUP BY gender
            """)
        ).fetchall()

    print("\nHoàn tất nạp dữ liệu WHO:")

    for gender, total in result:
        print(f"{gender}: {total} dòng")

    print("Tổng cộng: 74 dòng")


if __name__ == "__main__":
    import_who_data()
