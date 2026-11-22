from datetime import date
from pydantic import BaseModel, Field, ConfigDict, field_validator


class ChildProfileCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    gender: str
    date_of_birth: date

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value):
        value = value.strip()

        if not value:
            raise ValueError("Họ tên của bé không được để trống")

        return value

    @field_validator("gender")
    @classmethod
    def validate_gender(cls, value):
        value = value.strip().lower()

        if value not in ["male", "female"]:
            raise ValueError("Giới tính không hợp lệ")

        return value


class ChildProfileResponse(BaseModel):
    child_id: int
    full_name: str
    gender: str
    date_of_birth: date

    model_config = ConfigDict(from_attributes=True)