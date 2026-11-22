
from sqlalchemy import (
    Column,
    Integer,
    String,
    Date,
    DateTime,
    ForeignKey,
    Text,
    UniqueConstraint,
    CheckConstraint,
    Index,
    func,
    Boolean,
)

from app.database.connection import Base


# =========================================================
# LỊCH SỬ TIÊM CHỦNG THỰC TẾ CỦA TRẺ
# =========================================================

class ImmunizationRecord(Base):
    __tablename__ = "immunization_records"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    child_id = Column(
        Integer,
        ForeignKey(
            "child_profiles.child_id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    vaccine_id = Column(
        Integer,
        ForeignKey(
            "vaccines.id",
            ondelete="RESTRICT"
        ),
        nullable=False,
        index=True
    )

    # Mũi thuộc phác đồ nào.
    # Cho phép NULL khi chưa xác định được mũi tương ứng.
    regimen_dose_id = Column(
        Integer,
        ForeignKey(
            "regimen_doses.id",
            ondelete="RESTRICT"
        ),
        nullable=True,
        index=True
    )

    # Ngày tiêm thực tế
    administered_date = Column(
        Date,
        nullable=False,
        index=True
    )

    # Tên thương mại của vaccine thực tế
    # Ví dụ: Hexaxim, Infanrix Hexa...
    product_name = Column(
        String(150),
        nullable=True
    )

    manufacturer = Column(
        String(150),
        nullable=True
    )

    # Thông tin lô vaccine
    batch_number = Column(
        String(100),
        nullable=True
    )

    # Cơ sở thực hiện tiêm
    clinic_name = Column(
        String(200),
        nullable=True
    )

    notes = Column(
        Text,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    __table_args__ = (
        Index(
            "ix_immunization_child_date",
            "child_id",
            "administered_date"
        ),
    )


# =========================================================
# LỊCH TIÊM CHỦNG ĐƯỢC TỰ ĐỘNG TẠO CHO TRẺ
# =========================================================

class PatientVaccineSchedule(Base):
    __tablename__ = "patient_vaccine_schedules"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    child_id = Column(
        Integer,
        ForeignKey(
            "child_profiles.child_id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    regimen_dose_id = Column(
        Integer,
        ForeignKey(
            "regimen_doses.id",
            ondelete="RESTRICT"
        ),
        nullable=False,
        index=True
    )

    # Ngày dự kiến tiêm
    scheduled_date = Column(
        Date,
        nullable=True
    )

    # Ngày sớm nhất có thể tiêm theo điều kiện đã cấu hình
    earliest_date = Column(
        Date,
        nullable=True
    )

    # Ngày kết thúc khoảng khuyến nghị (nếu có)
    latest_date = Column(
        Date,
        nullable=True
    )

        # Đánh dấu mũi tiêm đang tạm hoãn
    is_postponed = Column(
        Boolean,
        nullable=False,
        default=False,
        server_default="0"
    )

    # Ngày dời hẹn, có thể để trống
    postponed_date = Column(
        Date,
        nullable=True
    )

    # planned / due / overdue / completed /
    # blocked / needs_review
    status = Column(
        String(30),
        nullable=False,
        default="planned",
        server_default="planned"
    )

    # Ghi chú giải thích cách tính lịch
    calculation_note = Column(
        Text,
        nullable=True
    )

    # Bản ghi tiêm thực tế hoàn thành mũi này
    completed_record_id = Column(
        Integer,
        ForeignKey(
            "immunization_records.id",
            ondelete="SET NULL"
        ),
        nullable=True
    )

    generated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )

    __table_args__ = (
        UniqueConstraint(
            "child_id",
            "regimen_dose_id",
            name="uq_patient_schedule_child_dose"
        ),

        CheckConstraint(
            """
            status IN (
                'planned',
                'due',
                'overdue',
                'completed',
                'blocked',
                'needs_review'
            )
            """,
            name="ck_patient_schedule_status"
        ),

        Index(
            "ix_patient_schedule_child_status",
            "child_id",
            "status"
        ),
    )
