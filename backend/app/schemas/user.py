from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator


class UserRegister(BaseModel):
    full_name: str = Field(
        min_length=2,
        max_length=100
    )

    email: EmailStr

    phone_number: str = Field(
        default=None,
        max_length=20
    )

    password: str = Field(
        min_length=8,
        max_length=128
    )

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value):
        value = value.strip()

        if not value:
            raise ValueError("Họ tên không được để trống")

        return value

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return value.lower().strip()

    @field_validator("phone_number")
    @classmethod
    def normalize_phone(cls, value):
        if value is None:
            return None

        value = value.strip()

        return value if value else None


class UserResponse(BaseModel):
    user_id: int
    full_name: str
    email: EmailStr
    phone_number: str | None
    created_at: object | None = None

    model_config = ConfigDict(from_attributes=True)

class UserLogin(BaseModel):
    phone_number: str = Field(min_length=1, max_length=20)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"