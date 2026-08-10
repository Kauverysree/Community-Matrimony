from pydantic import BaseModel, EmailStr, Field

from app.schemas.token import TokenPairResponse
from app.schemas.user import UserResponse


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginResponse(BaseModel):
    user: UserResponse
    tokens: TokenPairResponse


class LogoutRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class OTPSendRequest(BaseModel):
    user_id: str
    purpose: str = Field(pattern="^(email_verification|phone_verification|login)$")
    channel: str = Field(pattern="^(email|sms)$")


class OTPVerifyRequest(BaseModel):
    user_id: str
    code: str = Field(min_length=4, max_length=8)
    purpose: str = Field(pattern="^(email_verification|phone_verification|login)$")


class MessageResponse(BaseModel):
    message: str
