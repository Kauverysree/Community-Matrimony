from pydantic import BaseModel, EmailStr, Field

from app.modules.auth.schemas.token import TokenPairResponse
from app.modules.auth.schemas.user import UserResponse


class LoginRequest(BaseModel):
    # Deliberately `str`, not `EmailStr`/min-length-8: this validates a login
    # attempt against whatever is already stored, not a new credential being
    # created. A handful of legacy/dev-seeded accounts (email="admin",
    # password="admin") predate those policies being added to the register/
    # create-admin paths — policy enforcement belongs on those write paths,
    # not here. See UserResponse.email for the same reasoning on the read side.
    email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=128)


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


class LoginOtpRequestRequest(BaseModel):
    # Email or phone number — resolved to a channel/lookup at the route level
    # (see resolve_login_identifier in app/api/v1/auth.py).
    identifier: str = Field(min_length=1, max_length=254)


class LoginOtpVerifyRequest(BaseModel):
    identifier: str = Field(min_length=1, max_length=254)
    code: str = Field(min_length=4, max_length=8)


class MessageResponse(BaseModel):
    message: str
