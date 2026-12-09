
from datetime import date, datetime, timezone, timedelta
from zoneinfo import ZoneInfo

from apscheduler.schedulers.background import BackgroundScheduler
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal
from app.models.child import ChildProfile
from app.models.user import User
from app.models.growth import GrowthMeasure
from app.models.notification import Notification
from app.models.vaccine.immunization import (
    ImmunizationRecord,
    PatientVaccineSchedule,
)

from app.models.vaccine.regimen import (
    RegimenDose,
    RegimenDoseDependency,
    RegimenVaccine,
)
from app.models.vaccine.vaccine import Vaccine
from app.services.notification_service import create_notification


VN_TZ = ZoneInfo("Asia/Ho_Chi_Minh")

scheduler = BackgroundScheduler(timezone=VN_TZ)


def get_vietnam_today():
    return datetime.now(VN_TZ).date()


def get_active_children(db: Session):
    return (
        db.query(ChildProfile, User)
        .join(User, User.user_id == ChildProfile.user_id)
        .all()
    )


# =====================================================
# NHẮC BỮA ĂN HẰNG NGÀY
# =====================================================

MEAL_REMINDERS = [
    {
        "key": "breakfast",
        "title": "Đến giờ ăn sáng rồi!",
        "message": "Đã đến giờ chuẩn bị bữa sáng cho bé. Chúc bé ăn ngon miệng!",
    },
    {
        "key": "lunch",
        "title": "Đến giờ ăn trưa rồi!",
        "message": "Ba mẹ hãy chuẩn bị bữa trưa đầy đủ dinh dưỡng cho bé nhé!",
    },
    {
        "key": "afternoon",
        "title": "Đến giờ ăn phụ rồi!",
        "message": "Đừng quên bữa ăn phụ buổi chiều của bé nhé!",
    },
    {
        "key": "dinner",
        "title": "Đến giờ ăn tối rồi!",
        "message": "Đã đến giờ ăn tối. Ba mẹ hãy chuẩn bị bữa tối phù hợp cho bé nhé!",
    },
]


def create_meal_reminders(meal_key: str):
    db = SessionLocal()

    try:
        today = get_vietnam_today()

        meal = next(
            (item for item in MEAL_REMINDERS if item["key"] == meal_key),
            None,
        )

        if meal is None:
            return

        for child, user in get_active_children(db):
            create_notification(
                db=db,
                user_id=user.user_id,
                child_id=child.child_id,
                notification_type="meal",
                title=meal["title"],
                message=meal["message"],
                target="nutrition",
                dedupe_key=(
                    f"meal:{child.child_id}:{meal_key}:{today.isoformat()}"
                ),
            )

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


# =====================================================
# NHẮC CẬP NHẬT TĂNG TRƯỞNG MỖI CHỦ NHẬT
# =====================================================


def create_growth_reminders():
    db = SessionLocal()

    try:
        today = get_vietnam_today()

        # Tuần bắt đầu từ thứ Hai đến Chủ nhật
        week_start = today - timedelta(days=today.weekday())

        for child, user in get_active_children(db):

            # Kiểm tra bé đã được cập nhật cân nặng,
            # chiều cao trong tuần hiện tại hay chưa.
            existing_measure = (
                db.query(GrowthMeasure.measure_id)
                .filter(
                    GrowthMeasure.child_id == child.child_id,
                    GrowthMeasure.measure_date >= week_start,
                    GrowthMeasure.measure_date <= today,
                )
                .first()
            )

            # Đã có dữ liệu tăng trưởng trong tuần:
            # Không gửi thông báo.
            if existing_measure:
                continue

            create_notification(
                db=db,
                user_id=user.user_id,
                child_id=child.child_id,
                notification_type="growth",
                title="Đã đến lịch theo dõi tăng trưởng!",
                message=(
                    "Đã đến lịch cập nhật tăng trưởng tuần này. "
                    "Ba mẹ hãy đo và cập nhật cân nặng, chiều cao "
                    "để theo dõi quá trình phát triển của bé nhé!"
                ),
                target="growth",
                dedupe_key=(
                    f"growth:{child.child_id}:"
                    f"{week_start.isoformat()}"
                ),
            )

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def has_unmet_vaccine_dependencies(
    db: Session,
    child_id: int,
    regimen_dose_id: int,
):
    """
    Kiểm tra mũi hiện tại có mũi tiên quyết
    chưa được ghi nhận tiêm thực tế hay không.

    Chỉ kiểm tra COMPLETED_BEFORE và INTERVAL,
    giống logic hiển thị waiting_dependency
    trong API lịch tiêm.
    """

    dependencies = (
        db.query(RegimenDoseDependency)
        .filter(
            RegimenDoseDependency.regimen_dose_id == regimen_dose_id,
            RegimenDoseDependency.dependency_type.in_([
                "COMPLETED_BEFORE",
                "INTERVAL",
            ]),
        )
        .all()
    )

    for dependency in dependencies:
        previous_record = (
            db.query(ImmunizationRecord.id)
            .filter(
                ImmunizationRecord.child_id == child_id,
                ImmunizationRecord.regimen_dose_id
                == dependency.depends_on_regimen_dose_id,
            )
            .first()
        )

        if previous_record is None:
            return True

    return False

# =====================================================
# KIỂM TRA LỊCH TIÊM CHỦNG HẰNG NGÀY
# =====================================================

def create_vaccine_reminders():
    db = SessionLocal()

    try:
        today = get_vietnam_today()

        schedules = (
            db.query(
                PatientVaccineSchedule,
                ChildProfile,
                User,
                Vaccine,
            )
            .join(
                ChildProfile,
                ChildProfile.child_id == PatientVaccineSchedule.child_id,
            )
            .join(
                User,
                User.user_id == ChildProfile.user_id,
            )
            .join(
                RegimenDose,
                RegimenDose.id == PatientVaccineSchedule.regimen_dose_id,
            )
            .join(
                RegimenVaccine,
                RegimenVaccine.regimen_dose_id == RegimenDose.id,
            )
            .join(
                Vaccine,
                Vaccine.id == RegimenVaccine.vaccine_id,
            )
            .filter(
                PatientVaccineSchedule.scheduled_date.isnot(None),
                PatientVaccineSchedule.is_postponed.is_(False),
                PatientVaccineSchedule.status.in_(
                    ["planned", "due", "overdue"]
                ),
            )
            .all()
        )

        # Một mũi có thể liên kết nhiều vắc xin.
        # Gom tên vắc xin theo schedule_id để không gửi trùng.
        grouped = {}

        for schedule, child, user, vaccine in schedules:
            if schedule.id not in grouped:
                grouped[schedule.id] = {
                    "schedule": schedule,
                    "child": child,
                    "user": user,
                    "vaccine_names": set(),
                }

            grouped[schedule.id]["vaccine_names"].add(
                vaccine.vaccine_name
            )

        for data in grouped.values():
            schedule = data["schedule"]
            child = data["child"]
            user = data["user"]

            # Không nhắc mũi đang chờ mũi tiêm tiên quyết.
            if has_unmet_vaccine_dependencies(
                db=db,
                child_id=child.child_id,
                regimen_dose_id=schedule.regimen_dose_id,
            ):
                continue

            vaccine_names = ", ".join(
                sorted(data["vaccine_names"])
            )

            scheduled_date = schedule.scheduled_date
            days_remaining = (scheduled_date - today).days

            notification_data = None
            event_key = None

            if days_remaining == 3:
                notification_data = {
                    "title": "Sắp đến lịch tiêm của bé",
                    "message": (
                        f"Bé có lịch tiêm {vaccine_names} "
                        f"vào ngày {scheduled_date.strftime('%d/%m/%Y')}. "
                        "Ba mẹ hãy chuẩn bị cho bé nhé!"
                    ),
                }
                event_key = "before_3_days"

            elif days_remaining == 0:
                notification_data = {
                    "title": "Hôm nay bé có lịch tiêm",
                    "message": (
                        f"Hôm nay bé có lịch tiêm {vaccine_names}. "
                        "Ba mẹ hãy kiểm tra lại lịch và đưa bé đi tiêm nhé!"
                    ),
                }
                event_key = "today"

            elif days_remaining < 0:
                notification_data = {
                    "title": "Lịch tiêm của bé đã quá hạn",
                    "message": (
                        f"Lịch tiêm {vaccine_names} dự kiến ngày "
                        f"{scheduled_date.strftime('%d/%m/%Y')} "
                        "đã quá hạn. Ba mẹ hãy liên hệ cơ sở tiêm "
                        "để được tư vấn lịch tiêm phù hợp."
                    ),
                }
                event_key = "overdue"

            if notification_data is None:
                continue

            create_notification(
                db=db,
                user_id=user.user_id,
                child_id=child.child_id,
                notification_type="vaccine",
                title=notification_data["title"],
                message=notification_data["message"],
                target="vaccination",
                dedupe_key=(
                    f"vaccine:{schedule.id}:{event_key}:"
                    f"{scheduled_date.isoformat()}"
                ),
            )

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


# =====================================================
# KHỞI ĐỘNG VÀ DỪNG SCHEDULER
# =====================================================

def start_scheduler():
    if scheduler.running:
        return

    scheduler.add_job(
        create_meal_reminders,
        trigger="cron",
        hour=7,
        minute=0,
        args=["breakfast"],
        id="meal_breakfast",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.add_job(
        create_meal_reminders,
        trigger="cron",
        hour=11,
        minute=0,
        args=["lunch"],
        id="meal_lunch",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.add_job(
        create_meal_reminders,
        trigger="cron",
        hour=15,
        minute=0,
        args=["afternoon"],
        id="meal_afternoon",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.add_job(
        create_meal_reminders,
        trigger="cron",
        hour=18,
        minute=0,
        args=["dinner"],
        id="meal_dinner",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.add_job(
        create_growth_reminders,
        trigger="cron",
        day_of_week="sun",
        hour=8,
        minute=0,
        id="growth_sunday",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.add_job(
        create_vaccine_reminders,
        trigger="cron",
        hour=8,
        minute=5,
        id="vaccine_daily",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
    )

    scheduler.start()


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
