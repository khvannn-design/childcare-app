from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user
from app.services.meal_service import get_or_create_current_weekly_plan


router = APIRouter(
    prefix="/meals",
    tags=["Meals"],
)


@router.get("/weekly/current")
def get_current_weekly_meal(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Lấy thực đơn tuần hiện tại của bé.
    Nếu chưa có thì tự động sinh thực đơn mới.
    """

    plan = get_or_create_current_weekly_plan(
        db=db,
        user_id=current_user.user_id,
    )

    # Lấy 28 món và thông tin hiển thị từ meal_catalog
    items = db.execute(
        text(
            """
            SELECT
                wmi.item_id,
                wmi.menu_id,
                wmi.meal_date,
                wmi.day_of_week,
                wmi.meal_type,
                mc.dish_name,
                mc.serving_size,
                mc.dish_image
            FROM weekly_meal_items AS wmi
            INNER JOIN meal_catalog AS mc
                ON mc.menu_id = wmi.menu_id
            WHERE wmi.plan_id = :plan_id
            ORDER BY
                wmi.meal_date,
                CASE wmi.meal_type
                    WHEN 'Bữa sáng' THEN 1
                    WHEN 'Bữa trưa' THEN 2
                    WHEN 'Bữa chiều' THEN 3
                    WHEN 'Bữa tối' THEN 4
                    ELSE 5
                END
            """
        ),
        {"plan_id": plan.plan_id},
    ).mappings().all()

    return {
        "message": "Lấy thực đơn tuần thành công.",
        "data": {
            "plan_id": plan.plan_id,
            "child_id": plan.child_id,
            "week_start_date": plan.week_start_date,
            "week_end_date": plan.week_end_date,
            "total_items": len(items),
            "items": [dict(item) for item in items],
        },
    }

@router.get("/{menu_id}/detail")
def get_meal_detail(
    menu_id: str,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """
    Lấy toàn bộ thông tin chi tiết của một món ăn.
    """

    # 1. Thông tin món ăn
    meal = db.execute(
        text("""
            SELECT
                menu_id,
                month_condition,
                min_month,
                max_month,
                growth_status_condition,
                meal_type,
                dish_name,
                serving_size,
                dish_image
            FROM meal_catalog
            WHERE menu_id = :menu_id
        """),
        {"menu_id": menu_id},
    ).mappings().first()

    if not meal:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy món ăn."
        )

    # 2. Nguyên liệu
    ingredients = db.execute(
        text("""
            SELECT
                ingredient_name,
                quantity,
                unit
            FROM meal_ingredients
            WHERE menu_id = :menu_id
            ORDER BY rowid
        """),
        {"menu_id": menu_id},
    ).mappings().all()

    # 3. Các bước chế biến
    steps = db.execute(
        text("""
            SELECT
                step_number,
                step_title,
                step_description
            FROM meal_steps
            WHERE menu_id = :menu_id
            ORDER BY step_number
        """),
        {"menu_id": menu_id},
    ).mappings().all()

    # 4. Dinh dưỡng
    nutrition = db.execute(
        text("""
            SELECT
                nutrient_name,
                nutrient_benefit
            FROM meal_nutrition
            WHERE menu_id = :menu_id
            ORDER BY rowid
        """),
        {"menu_id": menu_id},
    ).mappings().all()

    # 5. Thông tin dị ứng
    allergens = db.execute(
        text("""
            SELECT
                ingredient_name,
                allergen_name,
                avoid_target,
                parent_advice
            FROM meal_allergens
            WHERE menu_id = :menu_id
            ORDER BY rowid
        """),
        {"menu_id": menu_id},
    ).mappings().all()

    return {
        "message": "Lấy chi tiết món ăn thành công.",
        "data": {
            "meal": dict(meal),
            "ingredients": [dict(item) for item in ingredients],
            "steps": [dict(item) for item in steps],
            "nutrition": [dict(item) for item in nutrition],
            "allergens": [dict(item) for item in allergens],
        },
    }