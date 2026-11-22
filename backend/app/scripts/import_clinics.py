
import csv
from pathlib import Path

from app.database.connection import Base, engine, SessionLocal
from app.models.clinic import Clinic


# File CSV đặt tại thư mục backend/clinic.csv
CSV_PATH = Path(__file__).resolve().parents[2] / "clinic.csv"


REQUIRED_COLUMNS = [
    "name",
    "street_address",
    "ward",
    "province",
    "opening_hours",
    "hotline"
]


def import_clinics():
    if not CSV_PATH.exists():
        raise FileNotFoundError(
            f"Không tìm thấy file CSV: {CSV_PATH}"
        )

    Base.metadata.create_all(bind=engine)

    # Đọc CSV, giữ hotline dưới dạng chuỗi
    with open(
        CSV_PATH,
        "r",
        encoding="utf-8-sig",
        newline=""
    ) as file:
        reader = csv.DictReader(file)

        if not reader.fieldnames:
            raise ValueError("File CSV không có tiêu đề cột.")

        reader.fieldnames = [
            column.strip().lower()
            for column in reader.fieldnames
        ]

        missing_columns = [
            column
            for column in REQUIRED_COLUMNS
            if column not in reader.fieldnames
        ]

        if missing_columns:
            raise ValueError(
                "CSV thiếu các cột: "
                + ", ".join(missing_columns)
            )

        rows = []

        for row in reader:
            cleaned = {
                key.strip().lower(): (
                    value.strip() if value else ""
                )
                for key, value in row.items()
                if key is not None
            }

            # Bỏ dòng hoàn toàn trống
            if not any(cleaned.values()):
                continue

            clinic_data = {
                column: cleaned.get(column, "")
                for column in REQUIRED_COLUMNS
            }

            # Giữ ID từ CSV nếu có giá trị hợp lệ
            csv_id = cleaned.get("id", "").strip()

            if csv_id:
                try:
                    clinic_data["id"] = int(csv_id)
                except ValueError:
                    raise ValueError(
                        f"ID không hợp lệ trong CSV: {csv_id}"
                    )

            rows.append(clinic_data)

    if not rows:
        print("CSV không có dữ liệu để nhập.")
        return

    db = SessionLocal()

    try:
        # Chỉ xóa dữ liệu bảng clinics,
        # không ảnh hưởng các bảng khác.
        db.query(Clinic).delete(
            synchronize_session=False
        )

        db.bulk_insert_mappings(Clinic, rows)
        db.commit()

        print("--------------------------------")
        print("NHẬP DỮ LIỆU THÀNH CÔNG")
        print("File:", CSV_PATH)
        print("Số cơ sở đã nhập:", len(rows))
        print("Database:", engine.url.database)
        print("--------------------------------")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    import_clinics()
