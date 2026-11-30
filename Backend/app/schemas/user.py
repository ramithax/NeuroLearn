from pydantic import BaseModel, EmailStr, Field
from datetime import datetime
from typing import Literal

UserRole = Literal["student", "teacher"]

class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=100)

class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=128, description="Minimum 6 characters")
    role: UserRole = "student"

class UserLogin(BaseModel):
    email: EmailStr
    password: str
    role: UserRole | None = None

class UserResponse(UserBase):
    id: str
    role: UserRole
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
