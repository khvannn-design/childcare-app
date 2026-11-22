
import csv
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query


router = APIRouter(
    prefix="/administrative",
    tags=["Administrative"]
)


# ==========================================
# ĐƯỜNG DẪN CSV
# backend/
#   data/
#     tinh.csv
#     xa.csv
#   app/
#     routers/
#       administrative.py
# ==========================================

BACKEND_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = BACKEND_DIR / "data"

PROVINCE_FILE = DATA_DIR / "tinh.csv"
WARD_FILE = DATA_DIR / "xa.csv"


# ==========================================
# ĐỌC CSV
# ==========================================

def read_csv_file(file_path: Path):
    if not file_path.exists():
        raise HTTPException(
            status_code=500,
            detail=f"Không tìm thấy file dữ liệu: {file_path}"
        )

    try:
        with file_path.open(
            mode="r",
            encoding="utf-8-sig",
            newline=""
        ) as file:
            reader = csv.DictReader(file)

            return [
                {
                    str(key).strip(): str(value or "").strip()
                    for key, value in row.items()
                    if key is not None
                }
                for row in reader
            ]

    except Exception as error:
        print(f"Lỗi đọc CSV {file_path}:", repr(error))

        raise HTTPException(
            status_code=500,
            detail=f"Không thể đọc file {file_path.name}."
        )


# Đọc dữ liệu một lần, tái sử dụng trong các request
@lru_cache(maxsize=1)
def get_province_data():
    return read_csv_file(PROVINCE_FILE)


@lru_cache(maxsize=1)
def get_ward_data():
    return read_csv_file(WARD_FILE)


# ==========================================
# 1. LẤY DANH SÁCH TỈNH / THÀNH PHỐ
# GET /administrative/provinces
# ==========================================

@router.get("/provinces")
def get_provinces():
    rows = get_province_data()

    provinces = []

    for row in rows:
        code = row.get("ma_tinh", "")
        name = row.get("ten", "")
        full_name = row.get("ten_day_du", "")

        if not code or not name:
            continue

        provinces.append({
            "code": code,
            "name": full_name or name,
            "short_name": name,
            "full_name": full_name or name,
            "type": row.get("loai", ""),
            "commune_count": row.get("so_don_vi_cap_xa", "")
        })

    provinces.sort(
        key=lambda item: item["name"].casefold()
    )

    return {
        "total": len(provinces),
        "data": provinces
    }


# ==========================================
# 2. LẤY PHƯỜNG / XÃ THEO TỈNH
# GET /administrative/wards?province_code=1
# ==========================================

@router.get("/wards")
def get_wards(
    province_code: str = Query(..., min_length=1)
):
    province_code = province_code.strip()

    # Kiểm tra tỉnh có tồn tại không
    provinces = get_province_data()

    province = next(
        (
            item for item in provinces
            if item.get("ma_tinh", "").strip() == province_code
        ),
        None
    )

    if not province:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy tỉnh/thành phố."
        )

    rows = get_ward_data()

    wards = []

    for row in rows:
        if row.get("ma_tinh", "").strip() != province_code:
            continue

        code = row.get("ma_xa", "")
        name = row.get("ten", "")

        if not code or not name:
            continue

        wards.append({
            "code": code,
            "name": name,
            "type": row.get("loai", ""),
            "province_code": province_code,
            "province_name": (
                row.get("ten_tinh")
                or province.get("ten_day_du")
                or province.get("ten", "")
            ),
            "postal_code": row.get("ma_buu_chinh", "")
        })

    wards.sort(
        key=lambda item: item["name"].casefold()
    )

    return {
        "total": len(wards),
        "province_code": province_code,
        "province": (
            province.get("ten_day_du")
            or province.get("ten", "")
        ),
        "data": wards
    }
