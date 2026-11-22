from datetime import date
from pydantic import BaseModel, Field, ConfigDict, model_validator


class GrowthMeasureCreate(BaseModel):
    weight: float = Field(gt=0, le=50)
    height: float = Field(gt=0, le=150)
    measure_date: date = Field(default_factory=date.today)

    @model_validator(mode="after")
    def validate_measurement(self):
        if self.measure_date > date.today():
            raise ValueError("Ngày đo không được lớn hơn ngày hiện tại")

        return self


class GrowthMeasureResponse(BaseModel):
    measure_id: int
    measure_date: date
    weight: float
    height: float
    bmi: float | None
    bmi_z_score: float | None
    growth_status: str | None

    model_config = ConfigDict(from_attributes=True)

class OnboardingCompleteRequest(BaseModel):
    weight: float | None = Field(default=None, gt=0, le=50)
    height: float | None = Field(default=None, gt=0, le=150)

    measure_date: date = Field(default_factory=date.today)

    allergies: list[str] = Field(default_factory=list)
    diseases: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_onboarding(self):
        # Cân nặng và chiều cao phải cùng có hoặc cùng không
        if (self.weight is None) != (self.height is None):
            raise ValueError(
                "Cân nặng và chiều cao phải được nhập đầy đủ"
            )

        if self.measure_date > date.today():
            raise ValueError("Ngày đo không được lớn hơn ngày hiện tại")

        return self