
import httpx

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.database.connection import get_db
from app.models.clinic import Clinic


router = APIRouter(
    prefix="/clinics",
    tags=["Clinics"]
)


# ==========================================
# CHUYỂN DỮ LIỆU CƠ SỞ THÀNH DICTIONARY
# ==========================================

def clinic_to_dict(clinic):
    return {
        "id": clinic.id,
        "name": clinic.name,
        "street_address": clinic.street_address,
        "ward": clinic.ward,
        "province": clinic.province,
        "opening_hours": clinic.opening_hours,
        "hotline": clinic.hotline
    }


# ==========================================
# HÀM CHUẨN HÓA CHUỖI
# ==========================================

def clean_address_part(value: str | None) -> str:
    if not value:
        return ""

    return " ".join(str(value).strip().split())


def normalize_text(value: str | None) -> str:
    return clean_address_part(value).casefold()


def normalize_ward_name(value: str, address: dict) -> str:
    value = clean_address_part(value)

    if not value:
        return ""

    prefixes = (
        "Phường ",
        "Xã ",
        "Thị trấn "
    )

    if value.casefold().startswith(
        tuple(prefix.casefold() for prefix in prefixes)
    ):
        return value

    if normalize_text(address.get("village")) == normalize_text(value):
        return f"Xã {value}"

    if normalize_text(address.get("town")) == normalize_text(value):
        return f"Thị trấn {value}"

    # Không tự suy đoán nếu không biết loại đơn vị hành chính
    return value


def normalize_province_name(value: str) -> str:
    return clean_address_part(value)


# ==========================================
# 1. LẤY DANH SÁCH CƠ SỞ
# GET /clinics/
# ==========================================

@router.get("/")
def get_clinics(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    query = db.query(Clinic)

    clinics = (
        query
        .order_by(Clinic.id.asc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return {
        "total": query.count(),
        "data": [clinic_to_dict(c) for c in clinics]
    }


# ==========================================
# 2. TÌM KIẾM CƠ SỞ
# GET /clinics/search?q=...
#
# Tìm theo:
# - Tên cơ sở
# - Địa chỉ
# - Phường/xã
# - Tỉnh/thành phố
# - Giờ hoạt động
# - Hotline
# ==========================================

@router.get("/search")
def search_clinics(
    q: str = Query(..., min_length=1),
    db: Session = Depends(get_db)
):
    keyword_text = q.strip()

    if not keyword_text:
        return {
            "total": 0,
            "data": []
        }

    keyword = f"%{keyword_text}%"

    clinics = (
        db.query(Clinic)
        .filter(
            or_(
                Clinic.name.ilike(keyword),
                Clinic.street_address.ilike(keyword),
                Clinic.ward.ilike(keyword),
                Clinic.province.ilike(keyword),
                Clinic.opening_hours.ilike(keyword),
                Clinic.hotline.ilike(keyword)
            )
        )
        .order_by(Clinic.id.asc())
        .limit(500)
        .all()
    )

    return {
        "total": len(clinics),
        "data": [clinic_to_dict(c) for c in clinics]
    }




@router.get("/nearby")
def get_nearby_clinics(
    ward: str = Query(..., min_length=1),
    province: str = Query(..., min_length=1),
    db: Session = Depends(get_db)
):
    ward_value = clean_address_part(ward)
    province_value = clean_address_part(province)

    if not ward_value or not province_value:
        raise HTTPException(
            status_code=422,
            detail="Phải cung cấp đầy đủ Phường/Xã và Tỉnh/Thành phố."
        )

    # TÌM CƠ SỞ ĐÚNG PHƯỜNG/XÃ VÀ TỈNH/THÀNH PHỐ
    ward_clinics = (
        db.query(Clinic)
        .filter(
            Clinic.ward.ilike(ward_value),
            Clinic.province.ilike(province_value)
        )
        .order_by(Clinic.id.asc())
        .all()
    )

    # KHÔNG CÓ CƠ SỞ: TRẢ VỀ DANH SÁCH RỖNG
    if not ward_clinics:
        return {
            "total": 0,
            "search_level": "ward",
            "ward": ward_value,
            "province": province_value,
            "message": f"Không có cơ sở tiêm trong khu vực {ward_value}, {province_value}.",
            "data": []
        }

    # CÓ CƠ SỞ: TRẢ VỀ TOÀN BỘ CƠ SỞ TRONG PHƯỜNG/XÃ
    return {
        "total": len(ward_clinics),
        "search_level": "ward",
        "ward": ward_value,
        "province": province_value,
        "data": [
            clinic_to_dict(clinic)
            for clinic in ward_clinics
        ]
    }




# ==========================================
# 4. REVERSE GEOCODING
# GET /clinics/reverse-geocode?lat=...&lon=...
#
# GPS CHỈ DÙNG ĐỂ:
# - Xác định địa chỉ người dùng.
#
# KHÔNG DÙNG GPS ĐỂ:
# - Tìm tọa độ cơ sở.
# - Tính khoảng cách cơ sở.
# ==========================================

@router.get("/reverse-geocode")
async def reverse_geocode(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180)
):
    url = "https://nominatim.openstreetmap.org/reverse"

    params = {
        "format": "jsonv2",
        "lat": lat,
        "lon": lon,
        "zoom": 18,
        "addressdetails": 1,
        "accept-language": "vi"
    }

    headers = {
        "User-Agent": "ChildcareApp/1.0 (clinic-location)"
    }

    # --------------------------------------
    # GỌI NOMINATIM TỪ BACKEND
    # --------------------------------------

    try:
        async with httpx.AsyncClient(
            timeout=httpx.Timeout(20.0),
            follow_redirects=True
        ) as client:

            response = await client.get(
                url,
                params=params,
                headers=headers
            )

            response.raise_for_status()

            data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Dịch vụ xác định địa chỉ phản hồi quá lâu."
        )

    except httpx.HTTPStatusError as error:
        print(
            "NOMINATIM HTTP ERROR:",
            error.response.status_code,
            error.response.text[:500]
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Nominatim trả về lỗi HTTP "
                f"{error.response.status_code}."
            )
        )

    except httpx.RequestError as error:
        print(
            "LỖI KẾT NỐI NOMINATIM:",
            repr(error)
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Backend không thể kết nối Nominatim. "
                "Kiểm tra kết nối mạng của máy chạy backend."
            )
        )

    except Exception as error:
        print(
            "LỖI REVERSE GEOCODING:",
            repr(error)
        )

        raise HTTPException(
            status_code=500,
            detail="Không thể xử lý dữ liệu địa chỉ."
        )

    # --------------------------------------
    # KIỂM TRA DỮ LIỆU TRẢ VỀ
    # --------------------------------------

    address = data.get("address") or {}

    if not address:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy thông tin địa chỉ tại vị trí này."
        )

    print("ĐỊA CHỈ NOMINATIM:", address)

    # --------------------------------------
    # 4.1. SỐ NHÀ / TÊN ĐƯỜNG
    # --------------------------------------

    house_number = clean_address_part(
        address.get("house_number")
    )

    road = clean_address_part(
        address.get("road")
        or address.get("pedestrian")
        or address.get("residential")
        or address.get("street")
        or address.get("path")
    )

    building = clean_address_part(
        address.get("building")
    )

    street_parts = []

    if building:
        street_parts.append(building)

    if house_number and road:
        street_parts.append(
            f"{house_number} {road}"
        )
    elif road:
        street_parts.append(road)
    elif house_number:
        street_parts.append(house_number)

    street_address = ", ".join(
        dict.fromkeys(street_parts)
    )

    # --------------------------------------
    # 4.2. PHƯỜNG / XÃ
    # --------------------------------------

    ward_raw = (
        address.get("ward")
        or address.get("suburb")
        or address.get("quarter")
        or address.get("village")
        or address.get("city_block")
        or ""
    )

    ward = normalize_ward_name(
        ward_raw,
        address
    )

    # --------------------------------------
    # 4.3. TỈNH / THÀNH PHỐ
    # --------------------------------------

    province_raw = (
        address.get("province")
        or address.get("state")
        or address.get("city")
        or ""
    )

    province = normalize_province_name(
        province_raw
    )

    # --------------------------------------
    # KHÔNG TỰ ĐOÁN ĐƠN VỊ HÀNH CHÍNH
    # --------------------------------------

    if not ward:
        raise HTTPException(
            status_code=422,
            detail={
                "message": (
                    "Không xác định được Phường/Xã "
                    "từ dữ liệu Reverse Geocoding."
                ),
                "address_data": address
            }
        )

    if not province:
        raise HTTPException(
            status_code=422,
            detail={
                "message": (
                    "Không xác định được Tỉnh/Thành phố."
                ),
                "address_data": address
            }
        )

    # --------------------------------------
    # TRẢ KẾT QUẢ
    # --------------------------------------

    result = {
        "street_address": street_address,
        "ward": ward,
        "province": province,
        "display_name": data.get("display_name", "")
    }

    print("KẾT QUẢ REVERSE GEOCODING:", result)

    return result


# ==========================================
# 5. LẤY CHI TIẾT CƠ SỞ THEO ID
# GET /clinics/{clinic_id}
#
# ĐẶT CUỐI CÙNG ĐỂ KHÔNG BẮT NHẦM
# CÁC ROUTE CỐ ĐỊNH PHÍA TRÊN
# ==========================================

@router.get("/{clinic_id}")
def get_clinic(
    clinic_id: int,
    db: Session = Depends(get_db)
):
    clinic = (
        db.query(Clinic)
        .filter(Clinic.id == clinic_id)
        .first()
    )

    if not clinic:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy cơ sở tiêm."
        )

    return clinic_to_dict(clinic)
