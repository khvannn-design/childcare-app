from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.child import ChildProfile

from app.models.vaccine import (
    Regimen,
    RegimenDose,
    RegimenDoseDependency,
    RegimenVaccine,
    Vaccine,
    VaccineOnboarding,
    ImmunizationRecord,
    PatientVaccineSchedule,
)

from app.services.vaccine.vaccine_service import (
    generate_or_recalculate_schedule,
    get_child_vaccine_schedule,
)


router = APIRouter(
    prefix="/vaccines",
    tags=["Vaccination"],
)


# =========================================================
# SCHEMA
# =========================================================

class PreviousVaccinationItem(BaseModel):
    regimen_dose_id: int
    vaccine_id: int
    administered_date: date


class VaccineOnboardingRequest(BaseModel):
    has_previous_vaccinations: bool
    records: list[PreviousVaccinationItem] = Field(
        default_factory=list
    )


class VaccineRecordsRequest(BaseModel):
    records: list[PreviousVaccinationItem] = Field(
        default_factory=list
    )


class UpdateVaccinationDateRequest(BaseModel):
    administered_date: date


class UpdateScheduleStatusRequest(BaseModel):
    status: str
    administered_date: date | None = None
    postponed_date: date | None = None


# =========================================================
# HÀM HỖ TRỢ
# =========================================================

def get_current_child(db: Session, current_user: User):
    child = (
        db.query(ChildProfile)
        .filter(ChildProfile.user_id == current_user.user_id)
        .first()
    )

    if child is None:
        raise HTTPException(
            status_code=404,
            detail="Tài khoản chưa có hồ sơ trẻ.",
        )

    return child


def get_vaccine_onboarding(db: Session, child_id: int):
    return (
        db.query(VaccineOnboarding)
        .filter(VaccineOnboarding.child_id == child_id)
        .first()
    )


def validate_vaccination_records(
    db: Session,
    child: ChildProfile,
    records: list[PreviousVaccinationItem],
):
    seen_pairs = set()

    for item in records:
        if item.administered_date > date.today():
            raise HTTPException(
                status_code=400,
                detail="Ngày tiêm thực tế không thể ở tương lai.",
            )

        dose = (
            db.query(RegimenDose)
            .filter(RegimenDose.id == item.regimen_dose_id)
            .first()
        )

        if dose is None:
            raise HTTPException(
                status_code=404,
                detail=f"Không tìm thấy mũi tiêm ID {item.regimen_dose_id}.",
            )

        vaccine_link = (
            db.query(RegimenVaccine)
            .filter(
                RegimenVaccine.regimen_dose_id == item.regimen_dose_id,
                RegimenVaccine.vaccine_id == item.vaccine_id,
            )
            .first()
        )

        if vaccine_link is None:
            raise HTTPException(
                status_code=400,
                detail=(
                    f"Vaccine ID {item.vaccine_id} không thuộc "
                    f"mũi tiêm ID {item.regimen_dose_id}."
                ),
            )

        pair = (item.regimen_dose_id, item.vaccine_id)

        if pair in seen_pairs:
            raise HTTPException(
                status_code=400,
                detail="Danh sách có vaccine bị khai báo trùng.",
            )

        seen_pairs.add(pair)


def create_immunization_records(
    db: Session,
    child_id: int,
    records: list[PreviousVaccinationItem],
):
    for item in records:
        db.add(
            ImmunizationRecord(
                child_id=child_id,
                vaccine_id=item.vaccine_id,
                regimen_dose_id=item.regimen_dose_id,
                administered_date=item.administered_date,
            )
        )


# =========================================================
# XÁC ĐỊNH MŨI TIÊM ƯU TIÊN
# =========================================================

def get_next_required_schedule(
    db: Session,
    child_id: int,
    schedules: list[dict],
):
    if not schedules:
        return None

    today = date.today()

    regimen_groups = {}

    for item in schedules:
        regimen_groups.setdefault(
            item["regimen_id"],
            [],
        ).append(item)

    completed_dose_ids = {
        row[0]
        for row in (
            db.query(ImmunizationRecord.regimen_dose_id)
            .filter(
                ImmunizationRecord.child_id == child_id,
                ImmunizationRecord.regimen_dose_id.isnot(None),
            )
            .distinct()
            .all()
        )
    }

    dependencies = db.query(RegimenDoseDependency).all()
    dependencies_by_dose = {}

    for dependency in dependencies:
        dependencies_by_dose.setdefault(
            dependency.regimen_dose_id,
            [],
        ).append(dependency)

    candidates = []

    for regimen_id, regimen_schedules in regimen_groups.items():
        regimen_schedules.sort(
            key=lambda item: (
                item["dose_number"],
                item["regimen_dose_id"],
            )
        )

        first_uncompleted = next(
            (
                item
                for item in regimen_schedules
                if item["status"] != "completed"
            ),
            None,
        )

        if first_uncompleted is None:
            continue

        candidate = first_uncompleted

        # Mũi hoãn không được chọn làm mũi sắp tới.
        if candidate.get("is_postponed"):
            continue

        display_status = candidate.get(
            "display_status",
            candidate["status"],
        )

        if display_status in (
            "blocked",
            "needs_review",
            "waiting_dependency",
            "postponed",
        ):
            continue

        scheduled_date = candidate.get("scheduled_date")

        if scheduled_date is None or scheduled_date < today:
            continue

        dose_dependencies = dependencies_by_dose.get(
            candidate["regimen_dose_id"],
            [],
        )

        has_missing_dependency = False

        for dependency in dose_dependencies:
            dependency_type = dependency.dependency_type
            previous_dose_id = dependency.depends_on_regimen_dose_id

            if dependency_type in ("COMPLETED_BEFORE", "INTERVAL"):
                if previous_dose_id not in completed_dose_ids:
                    has_missing_dependency = True
                    break

            elif dependency_type == "SAME_DAY":
                continue

            else:
                has_missing_dependency = True
                break

        if has_missing_dependency:
            continue

        candidates.append(candidate)

    if not candidates:
        return None

    candidates.sort(
        key=lambda item: (
            item["scheduled_date"],
            item["regimen_id"],
            item["dose_number"],
            item["regimen_dose_id"],
        )
    )

    return candidates[0]


def sort_vaccine_schedules(schedules: list[dict]):
    status_priority = {
        "upcoming": 1,
        "not_due": 2,
        "waiting_dependency": 3,
        "postponed": 4,
        "completed": 5,
    }

    schedules.sort(
        key=lambda item: (
            0 if item.get("is_upcoming", False)
            else status_priority.get(
                item.get("display_status", item["status"]),
                3,
            ),
            item["scheduled_date"] or date.max,
            item["regimen_id"],
            item["dose_number"],
        )
    )

    return schedules


# =========================================================
# 1. DANH MỤC VACCINE
# =========================================================

@router.get("/catalog")
def get_vaccine_catalog(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    vaccines = (
        db.query(Vaccine)
        .order_by(Vaccine.id.asc())
        .all()
    )

    return {
        "total": len(vaccines),
        "vaccines": [
            {
                "id": vaccine.id,
                "vaccine_code": vaccine.vaccine_code,
                "vaccine_name": vaccine.vaccine_name,
                "disease_prevented": vaccine.disease_prevented,
                "recommended_time": vaccine.recommended_time,
                "target_group": vaccine.target_group,
                "precautions_before": vaccine.precautions_before,
                "care_after": vaccine.care_after,
                "side_effects": vaccine.side_effects,
                "warning_signs": vaccine.warning_signs,
                "is_live_attenuated": vaccine.is_live_attenuated,
            }
            for vaccine in vaccines
        ],
    }


# =========================================================
# 2. LẤY TOÀN BỘ LỊCH TIÊM
# =========================================================

@router.get("/schedule")
def get_vaccine_schedule(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    child = get_current_child(db, current_user)

    onboarding = get_vaccine_onboarding(db, child.child_id)
    today = date.today()

    generate_or_recalculate_schedule(db, child.child_id)
    db.commit()

    schedule_rows = get_child_vaccine_schedule(
        db,
        child.child_id,
    )

    schedules = []

    for schedule, dose, regimen in schedule_rows:
        vaccine_rows = (
            db.query(Vaccine)
            .join(
                RegimenVaccine,
                RegimenVaccine.vaccine_id == Vaccine.id,
            )
            .filter(
                RegimenVaccine.regimen_dose_id == dose.id,
            )
            .order_by(Vaccine.id.asc())
            .all()
        )

        vaccines = [
            {
                "vaccine_id": vaccine.id,
                "vaccine_code": vaccine.vaccine_code,
                "vaccine_name": vaccine.vaccine_name,
                "disease_prevented": vaccine.disease_prevented,
            }
            for vaccine in vaccine_rows
        ]

        completed_record = None

        if schedule.completed_record_id is not None:
            completed_record = (
                db.query(ImmunizationRecord)
                .filter(
                    ImmunizationRecord.id == schedule.completed_record_id,
                    ImmunizationRecord.child_id == child.child_id,
                )
                .first()
            )

        administered_date = (
            completed_record.administered_date
            if completed_record
            else None
        )

        days_remaining = None

        if schedule.scheduled_date is not None:
            days_remaining = (
                schedule.scheduled_date - today
            ).days

        is_postponed = bool(
            getattr(schedule, "is_postponed", False)
        )

        postponed_date = getattr(
            schedule,
            "postponed_date",
            None,
        )

        schedules.append({
            "schedule_id": schedule.id,

            "regimen_id": regimen.id,
            "regimen_code": regimen.regimen_code,
            "regimen_name": regimen.name,

            "regimen_dose_id": dose.id,
            "dose_number": dose.dose_number,
            "is_booster": dose.is_booster,
            "age_note": dose.age_note,

            "vaccines": vaccines,

            "scheduled_date": schedule.scheduled_date,
            "earliest_date": schedule.earliest_date,
            "latest_date": schedule.latest_date,

            "status": schedule.status,
            "display_status": schedule.status,

            "is_postponed": is_postponed,
            "postponed_date": postponed_date,

            "is_upcoming": False,
            "status_note": schedule.calculation_note,
            "days_remaining": days_remaining,

            "completed_record": (
                {
                    "record_id": completed_record.id,
                    "administered_date": administered_date,
                    "product_name": completed_record.product_name,
                    "manufacturer": completed_record.manufacturer,
                    "clinic_name": completed_record.clinic_name,
                    "batch_number": completed_record.batch_number,
                    "notes": completed_record.notes,
                }
                if completed_record
                else None
            ),
        })

    # Kiểm tra các mũi tiên quyết đã tiêm thực tế
    completed_dose_ids = {
        row[0]
        for row in (
            db.query(ImmunizationRecord.regimen_dose_id)
            .filter(
                ImmunizationRecord.child_id == child.child_id,
                ImmunizationRecord.regimen_dose_id.isnot(None),
            )
            .distinct()
            .all()
        )
    }

    schedule_dose_ids = {
        item["regimen_dose_id"]
        for item in schedules
    }

    dependencies = (
        db.query(RegimenDoseDependency)
        .filter(
            RegimenDoseDependency.regimen_dose_id.in_(
                schedule_dose_ids
            ),
            RegimenDoseDependency.dependency_type.in_([
                "COMPLETED_BEFORE",
                "INTERVAL",
            ]),
        )
        .all()
    ) if schedule_dose_ids else []

    missing_previous_doses = {}

    for dependency in dependencies:
        dependent_id = dependency.regimen_dose_id
        previous_id = dependency.depends_on_regimen_dose_id

        if previous_id not in completed_dose_ids:
            missing_previous_doses.setdefault(
                dependent_id,
                [],
            ).append(previous_id)

    for item in schedules:
        if item["status"] == "completed":
            item["display_status"] = "completed"

        elif item["is_postponed"]:
            item["display_status"] = "postponed"

        elif missing_previous_doses.get(item["regimen_dose_id"]):
            item["display_status"] = "waiting_dependency"

        else:
            item["display_status"] = "not_due"

    upcoming_schedule = get_next_required_schedule(
        db=db,
        child_id=child.child_id,
        schedules=schedules,
    )

    if upcoming_schedule is not None:
        upcoming_schedule["is_upcoming"] = True
        upcoming_schedule["display_status"] = "upcoming"

    sort_vaccine_schedules(schedules)

    status_counts = {
        "completed": 0,
        "upcoming": 0,
        "not_due": 0,
        "waiting_dependency": 0,
        "postponed": 0,
    }

    for item in schedules:
        display_status = item["display_status"]

        if display_status in status_counts:
            status_counts[display_status] += 1

    return {
        "child": {
            "child_id": child.child_id,
            "full_name": child.full_name,
            "date_of_birth": child.date_of_birth,
            "gender": child.gender,
        },
        "onboarding_completed": onboarding is not None,
        "today": today,
        "summary": {
            "total_schedules": len(schedules),
            "status_counts": status_counts,
            "upcoming": upcoming_schedule,
        },
        "schedules": schedules,
    }


# =========================================================
# 3. DANH SÁCH MŨI TIÊM CHO DROPDOWN LỊCH SỬ
# =========================================================

@router.get("/history-options")
def get_vaccine_history_options(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    child = get_current_child(db, current_user)

    recorded_dose_ids = {
        row[0]
        for row in (
            db.query(ImmunizationRecord.regimen_dose_id)
            .filter(
                ImmunizationRecord.child_id == child.child_id,
                ImmunizationRecord.regimen_dose_id.isnot(None),
            )
            .distinct()
            .all()
        )
    }

    rows = (
        db.query(
            Regimen.id.label("regimen_id"),
            Regimen.regimen_code,
            Regimen.name.label("regimen_name"),

            RegimenDose.id.label("regimen_dose_id"),
            RegimenDose.dose_number,
            RegimenDose.is_booster,
            RegimenDose.min_age_days,
            RegimenDose.recommended_age_days,
            RegimenDose.recommended_age_end_days,
            RegimenDose.max_age_days,
            RegimenDose.age_note,

            Vaccine.id.label("vaccine_id"),
            Vaccine.vaccine_code,
            Vaccine.vaccine_name,
        )
        .join(RegimenDose, RegimenDose.regimen_id == Regimen.id)
        .join(
            RegimenVaccine,
            RegimenVaccine.regimen_dose_id == RegimenDose.id,
        )
        .join(Vaccine, Vaccine.id == RegimenVaccine.vaccine_id)
        .order_by(
            Regimen.id.asc(),
            RegimenDose.dose_number.asc(),
            Vaccine.id.asc(),
        )
        .all()
    )

    options = []

    for row in rows:
        if row.regimen_dose_id in recorded_dose_ids:
            continue

        options.append({
            "regimen_id": row.regimen_id,
            "regimen_code": row.regimen_code,
            "regimen_name": row.regimen_name,

            "regimen_dose_id": row.regimen_dose_id,
            "dose_number": row.dose_number,
            "is_booster": row.is_booster,

            "min_age_days": row.min_age_days,
            "recommended_age_days": row.recommended_age_days,
            "recommended_age_end_days": row.recommended_age_end_days,
            "max_age_days": row.max_age_days,
            "age_note": row.age_note,

            "vaccine_id": row.vaccine_id,
            "vaccine_code": row.vaccine_code,
            "vaccine_name": row.vaccine_name,

            "display_name": (
                f"{row.regimen_name} - "
                f"Mũi {row.dose_number}: "
                f"{row.vaccine_name}"
            ),
        })

    return {
        "child_id": child.child_id,
        "child_name": child.full_name,
        "total_options": len(options),
        "options": options,
    }


# =========================================================
# 4. KHAI BÁO LỊCH SỬ TIÊM LẦN ĐẦU
# =========================================================

@router.post("/onboarding")
def complete_vaccine_onboarding(
    payload: VaccineOnboardingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        child = get_current_child(db, current_user)

        existing_onboarding = get_vaccine_onboarding(
            db,
            child.child_id,
        )

        if existing_onboarding:
            raise HTTPException(
                status_code=409,
                detail="Lịch sử tiêm của bé đã được khai báo trước đó.",
            )

        if not payload.has_previous_vaccinations and payload.records:
            raise HTTPException(
                status_code=400,
                detail=(
                    "Bé được xác nhận chưa từng tiêm nên "
                    "không thể có danh sách mũi tiêm."
                ),
            )

        if payload.has_previous_vaccinations:
            if not payload.records:
                raise HTTPException(
                    status_code=400,
                    detail="Vui lòng nhập ít nhất một mũi tiêm.",
                )

            validate_vaccination_records(
                db,
                child,
                payload.records,
            )

        create_immunization_records(
            db,
            child.child_id,
            payload.records,
        )

        onboarding = VaccineOnboarding(
            child_id=child.child_id,
            has_previous_vaccinations=payload.has_previous_vaccinations,
        )

        db.add(onboarding)
        db.flush()

        schedules = generate_or_recalculate_schedule(
            db=db,
            child_id=child.child_id,
        )

        db.commit()

        return {
            "success": True,
            "message": "Đã lưu khai báo lịch sử tiêm của bé.",
            "child_id": child.child_id,
            "has_previous_vaccinations": payload.has_previous_vaccinations,
            "total_records": len(payload.records),
            "total_schedules": len(schedules),
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Không thể lưu lịch sử tiêm: {str(e)}",
        )


# =========================================================
# 5. THÊM LỊCH SỬ TIÊM SAU ONBOARDING
# =========================================================

@router.post("/records")
def add_vaccine_records(
    payload: VaccineRecordsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        if not payload.records:
            raise HTTPException(
                status_code=400,
                detail="Vui lòng nhập ít nhất một mũi tiêm.",
            )

        child = get_current_child(db, current_user)

        onboarding = get_vaccine_onboarding(db, child.child_id)

        if onboarding is None:
            raise HTTPException(
                status_code=409,
                detail=(
                    "Bé chưa hoàn thành khai báo lịch sử "
                    "tiêm chủng ban đầu."
                ),
            )

        existing_dose_ids = {
            row[0]
            for row in (
                db.query(ImmunizationRecord.regimen_dose_id)
                .filter(
                    ImmunizationRecord.child_id == child.child_id,
                    ImmunizationRecord.regimen_dose_id.isnot(None),
                )
                .distinct()
                .all()
            )
        }

        validate_vaccination_records(
            db,
            child,
            payload.records,
        )

        for item in payload.records:
            if item.regimen_dose_id in existing_dose_ids:
                raise HTTPException(
                    status_code=409,
                    detail=(
                        f"Mũi tiêm ID {item.regimen_dose_id} "
                        "đã có trong lịch sử."
                    ),
                )

        create_immunization_records(
            db,
            child.child_id,
            payload.records,
        )

        db.flush()

        schedules = generate_or_recalculate_schedule(
            db=db,
            child_id=child.child_id,
        )

        db.commit()

        return {
            "success": True,
            "message": (
                "Đã thêm lịch sử tiêm chủng và cập nhật lịch tiêm."
            ),
            "child_id": child.child_id,
            "total_records": len(payload.records),
            "total_schedules": len(schedules),
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Không thể thêm lịch sử tiêm chủng: {str(e)}",
        )


# =========================================================
# 6. CẬP NHẬT NGÀY TIÊM THỰC TẾ CỦA BẢN GHI
# =========================================================

@router.patch("/records/{record_id}/date")
def update_vaccination_date(
    record_id: int,
    payload: UpdateVaccinationDateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        child = get_current_child(db, current_user)

        record = (
            db.query(ImmunizationRecord)
            .filter(
                ImmunizationRecord.id == record_id,
                ImmunizationRecord.child_id == child.child_id,
            )
            .first()
        )

        if record is None:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy bản ghi tiêm chủng.",
            )

        if payload.administered_date > date.today():
            raise HTTPException(
                status_code=400,
                detail="Ngày tiêm thực tế không thể ở tương lai.",
            )

        record.administered_date = payload.administered_date

        # Nếu mũi này trước đó bị hoãn thì bỏ trạng thái hoãn.
        if record.regimen_dose_id is not None:
            schedule = (
                db.query(PatientVaccineSchedule)
                .filter(
                    PatientVaccineSchedule.child_id == child.child_id,
                    PatientVaccineSchedule.regimen_dose_id == record.regimen_dose_id,
                )
                .first()
            )

            if schedule:
                schedule.is_postponed = False
                schedule.postponed_date = None

        db.flush()

        schedules = generate_or_recalculate_schedule(
            db=db,
            child_id=child.child_id,
        )

        db.commit()

        return {
            "success": True,
            "message": "Đã cập nhật ngày tiêm và tính lại lịch tiêm.",
            "record_id": record.id,
            "administered_date": record.administered_date,
            "total_schedules": len(schedules),
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Không thể cập nhật ngày tiêm: {str(e)}",
        )


# =========================================================
# 7. CẬP NHẬT TRẠNG THÁI MỘT MŨI TIÊM
# =========================================================

@router.patch("/schedules/{schedule_id}/status")
def update_vaccine_schedule_status(
    schedule_id: int,
    payload: UpdateScheduleStatusRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        child = get_current_child(db, current_user)

        schedule = (
            db.query(PatientVaccineSchedule)
            .filter(
                PatientVaccineSchedule.id == schedule_id,
                PatientVaccineSchedule.child_id == child.child_id,
            )
            .first()
        )

        if schedule is None:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy mũi tiêm trong lịch của bé.",
            )

        if payload.status not in ("completed", "postponed"):
            raise HTTPException(
                status_code=400,
                detail="Trạng thái chỉ được là completed hoặc postponed.",
            )

        dose = (
            db.query(RegimenDose)
            .filter(
                RegimenDose.id == schedule.regimen_dose_id,
            )
            .first()
        )

        if dose is None:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy thông tin mũi tiêm.",
            )

        # -------------------------------------------------
        # TRƯỜNG HỢP: ĐÃ TIÊM
        # -------------------------------------------------

        if payload.status == "completed":
            if payload.administered_date is None:
                raise HTTPException(
                    status_code=400,
                    detail="Vui lòng nhập ngày tiêm thực tế.",
                )

            if payload.administered_date > date.today():
                raise HTTPException(
                    status_code=400,
                    detail="Ngày tiêm thực tế không thể ở tương lai.",
                )

            dose_vaccines = (
                db.query(Vaccine)
                .join(
                    RegimenVaccine,
                    RegimenVaccine.vaccine_id == Vaccine.id,
                )
                .filter(
                    RegimenVaccine.regimen_dose_id == dose.id,
                )
                .order_by(Vaccine.id.asc())
                .all()
            )

            if not dose_vaccines:
                raise HTTPException(
                    status_code=400,
                    detail="Mũi tiêm này chưa được liên kết với vaccine nào.",
                )

            created_or_updated_records = []

            for vaccine in dose_vaccines:
                record = (
                    db.query(ImmunizationRecord)
                    .filter(
                        ImmunizationRecord.child_id == child.child_id,
                        ImmunizationRecord.regimen_dose_id == dose.id,
                        ImmunizationRecord.vaccine_id == vaccine.id,
                    )
                    .order_by(
                        ImmunizationRecord.administered_date.desc(),
                        ImmunizationRecord.id.desc(),
                    )
                    .first()
                )

                if record is None:
                    record = ImmunizationRecord(
                        child_id=child.child_id,
                        vaccine_id=vaccine.id,
                        regimen_dose_id=dose.id,
                        administered_date=payload.administered_date,
                    )
                    db.add(record)
                else:
                    record.administered_date = payload.administered_date

                created_or_updated_records.append(record)

            db.flush()

            first_record = created_or_updated_records[0]

            schedule.is_postponed = False
            schedule.postponed_date = None
            schedule.completed_record_id = first_record.id
            schedule.status = "completed"

            db.flush()

            schedules = generate_or_recalculate_schedule(
                db=db,
                child_id=child.child_id,
            )

            db.commit()

            return {
                "success": True,
                "message": "Đã ghi nhận tiêm chủng và cập nhật lịch các mũi liên quan.",
                "schedule_id": schedule.id,
                "regimen_dose_id": dose.id,
                "status": "completed",
                "administered_date": payload.administered_date,
                "total_records": len(created_or_updated_records),
                "total_schedules": len(schedules),
            }

        # TRƯỜNG HỢP: HOÃN TIÊM

        if payload.postponed_date is None:
            raise HTTPException(
                status_code=400,
                detail="Vui lòng nhập ngày dời hẹn.",
            )

        if payload.postponed_date < date.today():
            raise HTTPException(
                status_code=400,
                detail="Ngày dời hẹn không thể ở quá khứ.",
            )

        schedule.is_postponed = True
        schedule.postponed_date = payload.postponed_date

        # Không tạo ImmunizationRecord khi hoãn tiêm.
        # Không ghi ngày dời hẹn vào administered_date.
        db.flush()

        schedules = generate_or_recalculate_schedule(
            db=db,
            child_id=child.child_id,
        )

        db.commit()

        return {
            "success": True,
            "message": "Đã cập nhật trạng thái hoãn tiêm.",
            "schedule_id": schedule.id,
            "regimen_dose_id": dose.id,
            "status": "postponed",
            "postponed_date": schedule.postponed_date,
            "total_schedules": len(schedules),
        }

    except HTTPException:
        db.rollback()
        raise

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Không thể cập nhật trạng thái mũi tiêm: {str(e)}",
        )
