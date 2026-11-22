from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class MedicalProfileUpdate(BaseModel):
    allergies: list[str] = Field(default_factory=list)
    diseases: list[str] = Field(default_factory=list)

    @field_validator("allergies", "diseases")
    @classmethod
    def clean_items(cls, values):
        cleaned = []
        seen = set()

        for value in values:
            value = value.strip()

            if not value:
                raise ValueError("Thông tin không được để trống")

            normalized = value.casefold()

            if normalized not in seen:
                cleaned.append(value)
                seen.add(normalized)

        return cleaned


class MedicalProfileResponse(BaseModel):
    medical_profile_id: int
    allergies: list[str]
    diseases: list[str]
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)