
import random
import uuid

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.child import ChildProfile
from app.models.growth import GrowthMeasure
from app.models.medical import ChildMedicalProfile
from app.models.weekly_meal import WeeklyMealPlan, WeeklyMealItem
from app.services.notification_service import create_notification

# =========================================================
# CẤU HÌNH
# =========================================================

VIETNAM_TZ = ZoneInfo("Asia/Ho_Chi_Minh")

MEAL_TYPES = [
    "Bữa sáng",
    "Bữa trưa",
    "Bữa chiều",
    "Bữa tối",
]


# =========================================================
# HÀM TÍNH TOÁN
# =========================================================

def get_vietnam_today() -> date:
    """Lấy ngày hiện tại theo múi giờ Việt Nam."""
    return datetime.now(VIETNAM_TZ).date()


def calculate_age_in_months(
    birth_date: date,
    current_date: date,
) -> int:
    """Tính số tháng tuổi đã hoàn thành của bé."""

    months = (
        (current_date.year - birth_date.year) * 12
        + current_date.month
        - birth_date.month
    )

    if current_date.day < birth_date.day:
        months -= 1

    return max(months, 0)


def get_current_week_dates(current_date: date):
    """Lấy ngày đầu tuần (thứ Hai) và cuối tuần (Chủ nhật)."""

    week_start = current_date.replace(
        day=current_date.day
    )

    week_start = date.fromordinal(
        week_start.toordinal() - week_start.weekday()
    )

    week_end = date.fromordinal(
        week_start.toordinal() + 6
    )

    return week_start, week_end


def generate_id(prefix: str) -> str:
    """Sinh ID dạng WP... hoặc WI..."""
    return f"{prefix}{uuid.uuid4().hex[:12].upper()}"


# =========================================================
# LẤY THÔNG TIN BÉ
# =========================================================

def get_child_for_user(db: Session, user_id: int):
    child = (
        db.query(ChildProfile)
        .filter(ChildProfile.user_id == user_id)
        .first()
    )

    if not child:
        raise HTTPException(
            status_code=404,
            detail="Bạn chưa có hồ sơ của bé.",
        )

    return child


def get_latest_growth_status(
    db: Session,
    child_id: int,
):
    """Lấy tình trạng tăng trưởng từ lần đo mới nhất."""

    latest_measure = (
        db.query(GrowthMeasure)
        .filter(GrowthMeasure.child_id == child_id)
        .order_by(
            GrowthMeasure.measure_date.desc(),
            GrowthMeasure.measure_id.desc(),
        )
        .first()
    )

    if not latest_measure:
        return None

    return latest_measure.growth_status


def get_child_allergies(
    db: Session,
    child_id: int,
) -> set[str]:
    """Lấy chính xác các nhóm dị ứng đã lưu trong hồ sơ bé."""

    medical_profile = (
        db.query(ChildMedicalProfile)
        .filter(
            ChildMedicalProfile.child_id == child_id
        )
        .first()
    )

    if not medical_profile:
        return set()

    return {
        allergy.allergy_name.strip()
        for allergy in medical_profile.allergies
        if allergy.allergy_name
    }


# =========================================================
# LỌC MÓN ĂN
# =========================================================

def get_eligible_meals(
    db: Session,
    age_months: int,
    allergies: set[str],
    growth_status: str | None,
):
    """
    Lọc món theo:
    - Tháng tuổi.
    - Dị ứng.
    - Tình trạng tăng trưởng nếu bé đã có dữ liệu.
    """

    meals = db.execute(
        text(
            """
            SELECT
                menu_id,
                min_month,
                max_month,
                growth_status_condition,
                meal_type,
                dish_name,
                serving_size,
                dish_image
            FROM meal_catalog
            WHERE min_month <= :age_months
              AND max_month >= :age_months
            """
        ),
        {"age_months": age_months},
    ).mappings().all()

    if not meals:
        raise HTTPException(
            status_code=404,
            detail=(
                f"Không tìm thấy món ăn phù hợp "
                f"với bé {age_months} tháng tuổi."
            ),
        )

    # Lấy danh sách menu_id có thành phần thuộc nhóm dị ứng
    # So khớp chính xác allergen_name, không dò chuỗi nguyên liệu.
    allergen_rows = db.execute(
        text(
            """
            SELECT DISTINCT menu_id
            FROM meal_allergens
            WHERE allergen_name IN :allergies
            """
        ).bindparams(
            __import__("sqlalchemy").bindparam(
                "allergies",
                expanding=True,
            )
        ),
        {"allergies": list(allergies)},
    ).fetchall() if allergies else []

    blocked_menu_ids = {
        row[0] for row in allergen_rows
    }

    eligible_meals = []

    for meal in meals:

        # Loại món có cảnh báo dị ứng trùng chính xác
        if meal["menu_id"] in blocked_menu_ids:
            continue

        # Chỉ lọc tình trạng tăng trưởng khi đã có dữ liệu
        if growth_status is not None:
            if meal["growth_status_condition"] != growth_status:
                continue

        eligible_meals.append(dict(meal))

    return eligible_meals


# =========================================================
# SINH 28 MÓN CHO MỘT TUẦN
# =========================================================

def generate_weekly_items(
    eligible_meals: list[dict],
    week_start: date,
    plan_id: str,
):
    """Sinh 7 ngày × 4 bữa = 28 món."""

    items = []

    for meal_type in MEAL_TYPES:

        # Chỉ lấy món thuộc loại bữa tương ứng
        meal_pool = [
            meal
            for meal in eligible_meals
            if meal["meal_type"] == meal_type
        ]

        if not meal_pool:
            raise HTTPException(
                status_code=409,
                detail=(
                    f"Không có món ăn phù hợp cho "
                    f"{meal_type}. Vui lòng kiểm tra dữ liệu "
                    f"món ăn, độ tuổi và dị ứng của bé."
                ),
            )

        # Xáo trộn để mỗi tuần có cách sắp xếp khác nhau
        random.SystemRandom().shuffle(meal_pool)

        for day_index in range(7):

            meal_date = date.fromordinal(
                week_start.toordinal() + day_index
            )

            # Nếu không đủ 7 món khác nhau thì lặp lại
            # các món phù hợp, không chọn món bị dị ứng.
            selected_meal = meal_pool[
                day_index % len(meal_pool)
            ]

            items.append(
                WeeklyMealItem(
                    item_id=generate_id("WI"),
                    plan_id=plan_id,
                    menu_id=selected_meal["menu_id"],
                    meal_date=meal_date,
                    day_of_week=day_index + 1,
                    meal_type=meal_type,
                )
            )

    return items


# =========================================================
# LẤY / TỰ ĐỘNG TẠO THỰC ĐƠN TUẦN HIỆN TẠI
# =========================================================


def get_or_create_current_weekly_plan(
    db: Session,
    user_id: int,
):
    """
    Lấy thực đơn tuần hiện tại.

    Nếu chưa có thực đơn:
    - Tính tuổi của bé.
    - Lấy dị ứng.
    - Lấy tình trạng tăng trưởng mới nhất.
    - Lọc món.
    - Sinh 28 món.
    - Tạo thông báo thực đơn tuần mới.
    - Lưu vào database.

    Thực đơn các tuần cũ được giữ nguyên.
    """

    child = get_child_for_user(db, user_id)

    today = get_vietnam_today()

    week_start, week_end = get_current_week_dates(today)

    # Kiểm tra thực đơn tuần hiện tại đã tồn tại chưa
    existing_plan = (
        db.query(WeeklyMealPlan)
        .filter(
            WeeklyMealPlan.child_id == child.child_id,
            WeeklyMealPlan.week_start_date == week_start,
        )
        .first()
    )

    if existing_plan:
        return existing_plan

    # Tính tháng tuổi
    age_months = calculate_age_in_months(
        child.date_of_birth,
        today,
    )

    if age_months > 36:
        raise HTTPException(
            status_code=400,
            detail="Bé đã vượt quá độ tuổi hỗ trợ của hệ thống.",
        )

    # Lấy dị ứng và tình trạng tăng trưởng
    allergies = get_child_allergies(
        db,
        child.child_id,
    )

    growth_status = get_latest_growth_status(
        db,
        child.child_id,
    )

    # Lọc danh sách món ăn phù hợp
    eligible_meals = get_eligible_meals(
        db=db,
        age_months=age_months,
        allergies=allergies,
        growth_status=growth_status,
    )

    # Tạo mã thực đơn
    plan_id = generate_id("WP")

    # Sinh 28 món
    weekly_items = generate_weekly_items(
        eligible_meals=eligible_meals,
        week_start=week_start,
        plan_id=plan_id,
    )

    # Tạo thực đơn tuần
    new_plan = WeeklyMealPlan(
        plan_id=plan_id,
        child_id=child.child_id,
        week_start_date=week_start,
        week_end_date=week_end,
        created_at=datetime.now(timezone.utc),
    )

    try:
        db.add(new_plan)
        db.add_all(weekly_items)

        # Tạo thông báo khi thực đơn tuần mới được tạo
        create_notification(
            db=db,
            user_id=user_id,
            child_id=child.child_id,
            notification_type="meal",
            title="Thực đơn tuần mới đã sẵn sàng!",
            message=(
                f"Thực đơn dinh dưỡng tuần "
                f"{week_start.strftime('%d/%m')} – "
                f"{week_end.strftime('%d/%m')} "
                f"của bé đã được tạo. "
                f"Ba mẹ hãy khám phá thực đơn mới nhé!"
            ),
            target="nutrition",
            dedupe_key=(
                f"weekly_menu:{child.child_id}:"
                f"{week_start.isoformat()}"
            ),
        )

        # Lưu thực đơn và thông báo cùng transaction
        db.commit()

        db.refresh(new_plan)

        return new_plan

    except IntegrityError:
        db.rollback()

        # Nếu hai request đồng thời tạo cùng một tuần,
        # lấy thực đơn đã được request còn lại tạo thành công.
        existing_plan = (
            db.query(WeeklyMealPlan)
            .filter(
                WeeklyMealPlan.child_id == child.child_id,
                WeeklyMealPlan.week_start_date == week_start,
            )
            .first()
        )

        if existing_plan:
            return existing_plan

        raise HTTPException(
            status_code=500,
            detail="Không thể lưu thực đơn tuần. Vui lòng thử lại.",
        )

    except Exception:
        db.rollback()
        raise
