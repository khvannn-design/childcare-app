from datetime import date, timedelta

from sqlalchemy.orm import Session

from app.models.child import ChildProfile

from app.models.vaccine import (
    Vaccine,
    Regimen,
    RegimenDose,
    RegimenVaccine,
    RegimenDoseDependency,
    ImmunizationRecord,
    PatientVaccineSchedule,
    VaccineOnboarding,
)


# =========================================================
# HÀM TIỆN ÍCH
# =========================================================

def add_days(base_date, days):
    if base_date is None or days is None:
        return None
    return base_date + timedelta(days=int(days))


def max_date(*dates):
    valid_dates = [value for value in dates if value is not None]
    return max(valid_dates) if valid_dates else None


def get_record_for_dose(db, child_id, dose_id):
    return (
        db.query(ImmunizationRecord)
        .filter(
            ImmunizationRecord.child_id == child_id,
            ImmunizationRecord.regimen_dose_id == dose_id,
        )
        .order_by(
            ImmunizationRecord.administered_date.desc(),
            ImmunizationRecord.id.desc(),
        )
        .first()
    )


def has_live_injectable_vaccine(db, regimen_dose_id):
    vaccine_types = (
        db.query(
            Vaccine.is_live_attenuated,
            Vaccine.administration_route,
        )
        .join(
            RegimenVaccine,
            RegimenVaccine.vaccine_id == Vaccine.id,
        )
        .filter(
            RegimenVaccine.regimen_dose_id == regimen_dose_id,
        )
        .all()
    )

    return any(
        bool(is_live)
        and (route or "injection").lower() in (
            "injection",
            "intranasal",
        )
        for is_live, route in vaccine_types
    )


def get_minimum_spacing_days(current_is_live, previous_is_live):
    if current_is_live and previous_is_live:
        return 28
    return 14


def add_appointment(appointments, dose_id, scheduled_date, is_live):
    if scheduled_date is None:
        return

    for appointment in appointments:
        if appointment["date"] == scheduled_date:
            if dose_id not in appointment["dose_ids"]:
                appointment["dose_ids"].append(dose_id)
            appointment["live_flags"][dose_id] = is_live
            return

    appointments.append({
        "date": scheduled_date,
        "dose_ids": [dose_id],
        "live_flags": {dose_id: is_live},
    })


def allocate_appointment_date(
    candidate_date,
    current_dose_id,
    current_is_live,
    appointments,
):
    if candidate_date is None:
        return None

    scheduled_date = candidate_date
    changed = True

    while changed:
        changed = False

        for appointment in appointments:
            previous_date = appointment["date"]
            previous_live_flags = appointment["live_flags"].values()

            required_spacing = max(
                (
                    get_minimum_spacing_days(
                        current_is_live,
                        previous_is_live,
                    )
                    for previous_is_live in previous_live_flags
                ),
                default=14,
            )

            earliest_allowed_date = add_days(
                previous_date,
                required_spacing,
            )

            if scheduled_date < earliest_allowed_date:
                scheduled_date = earliest_allowed_date
                changed = True

    return scheduled_date


# =========================================================
# TÍNH LỊCH CƠ SỞ CỦA MỘT MŨI
# =========================================================

def calculate_dose_schedule(
    db: Session,
    child: ChildProfile,
    dose: RegimenDose,
    today: date,
    calculated_schedules: dict | None = None,
):
    if calculated_schedules is None:
        calculated_schedules = {}

    birth_date = child.date_of_birth

    current_is_live = has_live_injectable_vaccine(db, dose.id)

    # 1. Mốc tuổi
    age_earliest = add_days(birth_date, dose.min_age_days)
    age_recommended = add_days(birth_date, dose.recommended_age_days)

    if age_recommended is None:
        age_recommended = age_earliest

    age_latest = add_days(
        birth_date,
        dose.recommended_age_end_days,
    )

    catch_up_start = max_date(today, age_earliest)

    # 2. Lịch sử tiêm thực tế
    completed_record = get_record_for_dose(
        db,
        child.child_id,
        dose.id,
    )

    if completed_record:
        actual_date = completed_record.administered_date

        return {
            "scheduled_date": actual_date,
            "earliest_date": actual_date,
            "latest_date": age_latest,
            "status": "completed",
            "calculation_note": (
                f"Đã ghi nhận ngày tiêm thực tế: {actual_date}"
            ),
            "completed_record_id": completed_record.id,
            "is_live": current_is_live,
        }

    # 3. Quan hệ phụ thuộc
    dependencies = (
        db.query(RegimenDoseDependency)
        .filter(
            RegimenDoseDependency.regimen_dose_id == dose.id,
        )
        .all()
    )

    dependency_earliest_dates = []
    dependency_recommended_dates = []
    dependency_latest_dates = []

    missing_dependencies = []
    projected_dependencies = []
    same_day_dates = []

    blocked_by_completed_before = False
    blocked_by_missing_interval = False
    notes = []

    for dependency in dependencies:
        previous_dose_id = dependency.depends_on_regimen_dose_id

        previous_dose = (
            db.query(RegimenDose)
            .filter(RegimenDose.id == previous_dose_id)
            .first()
        )

        if previous_dose is None:
            continue

        previous_record = get_record_for_dose(
            db,
            child.child_id,
            previous_dose_id,
        )

        actual_date = (
            previous_record.administered_date
            if previous_record
            else None
        )

        previous_calculation = calculated_schedules.get(
            previous_dose_id
        )

        projected_date = None

        if actual_date is None and previous_calculation:
            projected_date = previous_calculation.get("scheduled_date")

        anchor_date = actual_date or projected_date

        # COMPLETED_BEFORE
        if dependency.dependency_type == "COMPLETED_BEFORE":
            if actual_date is None:
                blocked_by_completed_before = True
                missing_dependencies.append(previous_dose.dose_number)
                continue

            minimum_date = add_days(actual_date, 1)
            dependency_earliest_dates.append(minimum_date)
            dependency_recommended_dates.append(minimum_date)

        # INTERVAL
        elif dependency.dependency_type == "INTERVAL":
            if anchor_date is None:
                blocked_by_missing_interval = True
                missing_dependencies.append(previous_dose.dose_number)
                continue

            minimum_interval = dependency.min_interval_days or 0

            recommended_interval = (
                dependency.recommended_interval_days
                if dependency.recommended_interval_days is not None
                else minimum_interval
            )

            minimum_date = add_days(anchor_date, minimum_interval)
            recommended_date = add_days(anchor_date, recommended_interval)

            latest_interval_date = add_days(
                anchor_date,
                dependency.recommended_interval_end_days,
            )

            if minimum_date:
                dependency_earliest_dates.append(minimum_date)

            if recommended_date:
                dependency_recommended_dates.append(recommended_date)

            if latest_interval_date:
                dependency_latest_dates.append(latest_interval_date)

            if actual_date is None:
                projected_dependencies.append(previous_dose.dose_number)

        # SAME_DAY
        elif dependency.dependency_type == "SAME_DAY":
            if anchor_date is None:
                blocked_by_missing_interval = True
                missing_dependencies.append(previous_dose.dose_number)
                continue

            same_day_dates.append({
                "date": anchor_date,
                "dose_id": previous_dose_id,
                "dose_number": previous_dose.dose_number,
            })

            if actual_date is None:
                projected_dependencies.append(previous_dose.dose_number)

    # 4. Mốc ngày cơ sở
    earliest_date = max_date(
        catch_up_start,
        *dependency_earliest_dates,
    )

    recommended_candidate = max_date(
        today,
        age_recommended,
        *dependency_recommended_dates,
    )

    latest_date = max_date(
        age_latest,
        *dependency_latest_dates,
    )

    scheduled_date = max_date(
        earliest_date,
        recommended_candidate,
    )

    # 5. SAME_DAY
    if same_day_dates:
        same_day_anchor = max(
            item["date"] for item in same_day_dates
        )

        scheduled_date = max_date(
            same_day_anchor,
            age_earliest,
            today if same_day_anchor >= today else same_day_anchor,
        )

        earliest_date = scheduled_date
        latest_date = scheduled_date

        notes.append("Lịch được đồng bộ theo quan hệ SAME_DAY.")

    # 6. Điều kiện chặn
    if blocked_by_completed_before or blocked_by_missing_interval:
        scheduled_date = None

    # 7. Ghi chú
    if age_recommended:
        notes.append(
            f"Ngày khuyến nghị theo tuổi: {age_recommended}"
        )

    if age_earliest:
        notes.append(
            f"Ngày sớm nhất theo tuổi: {age_earliest}"
        )

    if age_recommended and age_recommended < today:
        notes.append(
            "Bé đã quá tuổi khuyến nghị. "
            "Hệ thống đang lập lịch tiêm bù."
        )

    if missing_dependencies:
        notes.append(
            "Chưa đủ điều kiện phụ thuộc với mũi: "
            + ", ".join(
                str(item)
                for item in sorted(set(missing_dependencies))
            )
        )

    if projected_dependencies:
        notes.append(
            "Ngày được tính dựa trên lịch dự kiến của mũi trước: "
            + ", ".join(
                str(item)
                for item in sorted(set(projected_dependencies))
            )
        )

    # 8. Trạng thái nội bộ
    if scheduled_date is None:
        status = "planned"
    elif scheduled_date < today:
        status = "overdue"
    else:
        status = "planned"

    return {
        "scheduled_date": scheduled_date,
        "earliest_date": earliest_date,
        "latest_date": latest_date,
        "status": status,
        "calculation_note": " ".join(notes),
        "completed_record_id": None,
        "is_live": current_is_live,
    }


# =========================================================
# TẠO HOẶC TÍNH LẠI TOÀN BỘ LỊCH
# =========================================================

def generate_or_recalculate_schedule(
    db: Session,
    child_id: int,
    today: date | None = None,
):
    today = today or date.today()

    # Mốc chuẩn bị 14 ngày sau khi phụ huynh hoàn tất onboarding.
    onboarding = (
        db.query(VaccineOnboarding)
        .filter(
            VaccineOnboarding.child_id == child_id,
        )
        .first()
    )

    preparation_until = None

    if onboarding and onboarding.completed_at:
        preparation_until = (
            onboarding.completed_at.date()
            + timedelta(days=14)
        )

    preparation_applied = False

    child = (
        db.query(ChildProfile)
        .filter(ChildProfile.child_id == child_id)
        .first()
    )

    if child is None:
        raise ValueError(
            f"Không tìm thấy hồ sơ trẻ có ID {child_id}."
        )

    doses = (
        db.query(RegimenDose)
        .join(Regimen, RegimenDose.regimen_id == Regimen.id)
        .order_by(
            RegimenDose.regimen_id.asc(),
            RegimenDose.dose_number.asc(),
            RegimenDose.id.asc(),
        )
        .all()
    )

    dose_by_id = {dose.id: dose for dose in doses}

    dose_order = {
        dose.id: index
        for index, dose in enumerate(doses)
    }

    dependencies = db.query(RegimenDoseDependency).all()

    predecessors = {dose.id: [] for dose in doses}
    successors = {dose.id: [] for dose in doses}
    indegree = {dose.id: 0 for dose in doses}

    for dependency in dependencies:
        previous_id = dependency.depends_on_regimen_dose_id
        current_id = dependency.regimen_dose_id

        if previous_id not in dose_by_id or current_id not in dose_by_id:
            continue

        predecessors[current_id].append(previous_id)
        successors[previous_id].append(current_id)
        indegree[current_id] += 1

    # Kiểm tra chu trình phụ thuộc
    ready = [
        dose_id
        for dose_id, count in indegree.items()
        if count == 0
    ]

    ready.sort(key=lambda dose_id: dose_order[dose_id])

    topological_order = []
    temp_indegree = indegree.copy()

    while ready:
        current_id = ready.pop(0)
        topological_order.append(current_id)

        for next_id in successors[current_id]:
            temp_indegree[next_id] -= 1

            if temp_indegree[next_id] == 0:
                ready.append(next_id)
                ready.sort(key=lambda dose_id: dose_order[dose_id])

    if len(topological_order) != len(doses):
        remaining_ids = [
            dose.id
            for dose in doses
            if dose.id not in topological_order
        ]

        raise ValueError(
            "Phát hiện chu trình trong dữ liệu phụ thuộc. "
            f"Các dose_id liên quan: {remaining_ids}"
        )

    # Lấy lịch cũ
    existing_schedules = {
        item.regimen_dose_id: item
        for item in (
            db.query(PatientVaccineSchedule)
            .filter(PatientVaccineSchedule.child_id == child_id)
            .all()
        )
    }

    actual_records = {
        dose.id: get_record_for_dose(db, child_id, dose.id)
        for dose in doses
    }

    # Các cuộc hẹn đã tiêm thực tế
    appointments = []

    for dose in doses:
        record = actual_records.get(dose.id)

        if record is not None:
            add_appointment(
                appointments,
                dose.id,
                record.administered_date,
                has_live_injectable_vaccine(db, dose.id),
            )

    # Giữ chỗ cho những mũi đã được dời lịch
    for dose in doses:
        old_schedule = existing_schedules.get(dose.id)

        if (
            old_schedule is not None
            and getattr(old_schedule, "is_postponed", False)
            and old_schedule.postponed_date is not None
            and actual_records.get(dose.id) is None
        ):
            add_appointment(
                appointments,
                dose.id,
                old_schedule.postponed_date,
                has_live_injectable_vaccine(db, dose.id),
            )

    calculated_schedules = {}
    processed_ids = set()

    while len(processed_ids) < len(doses):
        ready_ids = [
            dose_id
            for dose_id in topological_order
            if dose_id not in processed_ids
            and all(
                previous_id in processed_ids
                for previous_id in predecessors[dose_id]
            )
        ]

        if not ready_ids:
            raise ValueError(
                "Không thể tiếp tục tính lịch do quan hệ phụ thuộc không hợp lệ."
            )

        candidates = []

        for dose_id in ready_ids:
            calculation = calculate_dose_schedule(
                db=db,
                child=child,
                dose=dose_by_id[dose_id],
                today=today,
                calculated_schedules=calculated_schedules,
            )

            old_schedule = existing_schedules.get(dose_id)

            # Nếu mũi đang hoãn và có ngày dời hẹn,
            # dùng ngày dời hẹn làm ngày dự kiến mới.
            if (
                old_schedule is not None
                and getattr(old_schedule, "is_postponed", False)
                and old_schedule.postponed_date is not None
                and calculation["status"] != "completed"
            ):
                calculation["scheduled_date"] = old_schedule.postponed_date
                calculation["earliest_date"] = max_date(
                    calculation["earliest_date"],
                    old_schedule.postponed_date,
                )

            candidates.append((
                calculation.get("scheduled_date"),
                dose_order[dose_id],
                dose_id,
                calculation,
            ))

        candidates.sort(
            key=lambda item: (
                item[0] is None,
                item[0] or date.max,
                item[1],
            )
        )


        candidate_date, _, selected_id, calculation = candidates[0]

        # Lấy thông tin lịch tiêm hiện tại
        old_schedule = existing_schedules.get(selected_id)

        is_postponed = (
            old_schedule is not None
            and getattr(old_schedule, "is_postponed", False)
            and calculation["status"] != "completed"
        )

        same_day_dependency = any(
            dependency.dependency_type == "SAME_DAY"
            for dependency in (
                db.query(RegimenDoseDependency)
                .filter(
                    RegimenDoseDependency.regimen_dose_id == selected_id
                )
                .all()
            )
        )

        # Chỉ áp dụng thời gian chuẩn bị cho mũi đầu tiên
        # còn cần tiêm sau khi phụ huynh khai báo lịch sử.
        is_preparation_dose = False

        if (
            not preparation_applied
            and preparation_until is not None
            and candidate_date is not None
            and calculation["status"] != "completed"
            and not is_postponed
            and not same_day_dependency
        ):
            candidate_date = max(
                candidate_date,
                preparation_until,
            )

            calculation["scheduled_date"] = candidate_date

            calculation["calculation_note"] = (
                (calculation["calculation_note"] or "")
                + " Mũi đầu tiên sau khi khai báo lịch sử "
                "được bố trí thêm 14 ngày để phụ huynh chuẩn bị."
            )

            is_preparation_dose = True
            preparation_applied = True

        # Không phân bổ lại ngày của mũi đang hoãn
        if (
            candidate_date is not None
            and calculation["status"] != "completed"
            and not is_postponed
            and not same_day_dependency
        ):
            allocated_date = allocate_appointment_date(
                candidate_date=candidate_date,
                current_dose_id=selected_id,
                current_is_live=calculation["is_live"],
                appointments=appointments,
            )

            calculation["scheduled_date"] = allocated_date

            if not is_preparation_dose:
                calculation["earliest_date"] = max_date(
                    calculation["earliest_date"],
                    allocated_date,
                )

            if allocated_date != candidate_date:
                calculation["calculation_note"] = (
                    (calculation["calculation_note"] or "")
                    + " Ngày được xếp lần lượt theo khoảng cách "
                    "giữa các cuộc hẹn tiêm."
                )

        # Thêm lịch đã phân bổ vào danh sách cuộc hẹn
        add_appointment(
            appointments=appointments,
            dose_id=selected_id,
            scheduled_date=calculation["scheduled_date"],
            is_live=calculation["is_live"],
        )

        calculated_schedules[selected_id] = calculation
        processed_ids.add(selected_id)


    # Lưu kết quả
    results = []

    for dose in doses:
        calculation = calculated_schedules[dose.id]
        schedule = existing_schedules.get(dose.id)

        if schedule is None:
            schedule = PatientVaccineSchedule(
                child_id=child_id,
                regimen_dose_id=dose.id,
            )
            db.add(schedule)

        schedule.scheduled_date = calculation["scheduled_date"]
        schedule.earliest_date = calculation["earliest_date"]
        schedule.latest_date = calculation["latest_date"]
        schedule.status = calculation["status"]
        schedule.calculation_note = calculation["calculation_note"]
        schedule.completed_record_id = calculation["completed_record_id"]

        # Không tự xóa is_postponed/postponed_date khi tính lại.
        # Chỉ endpoint cập nhật trạng thái mới thay đổi hai trường này.
        results.append(schedule)

    db.flush()
    return results


# =========================================================
# LẤY LỊCH TIÊM CỦA TRẺ
# =========================================================

def get_child_vaccine_schedule(db: Session, child_id: int):
    return (
        db.query(
            PatientVaccineSchedule,
            RegimenDose,
            Regimen,
        )
        .join(
            RegimenDose,
            PatientVaccineSchedule.regimen_dose_id == RegimenDose.id,
        )
        .join(
            Regimen,
            RegimenDose.regimen_id == Regimen.id,
        )
        .filter(
            PatientVaccineSchedule.child_id == child_id,
        )
        .order_by(
            PatientVaccineSchedule.scheduled_date.asc(),
            RegimenDose.id.asc(),
        )
        .all()
    )
