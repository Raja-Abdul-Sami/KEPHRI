
from uuid import UUID

from pydantic import BaseModel, EmailStr, ConfigDict


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: UUID
    full_name: str
    email: EmailStr
    organization_id: UUID | None
    is_active: bool
    roles: list[str]

    model_config = ConfigDict(from_attributes=True)
