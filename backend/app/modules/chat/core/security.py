from dataclasses import dataclass, field

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.modules.chat.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    """Claims lifted straight out of the access token minted by the User
    Service — no DB lookup needed to authorize a request here (same pattern
    as every other microservice, see services/groom-service/app/core/security.py)."""

    id: str
    roles: list[str] = field(default_factory=list)
    permissions: list[str] = field(default_factory=list)


def decode_access_token(token: str) -> CurrentUser:
    """Shared by the REST bearer-token dependency below and the WebSocket
    handshake (app/ws/auth.py) — one decode path, two entry points."""
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as exc:
        raise ValueError("Invalid or expired token") from exc

    if payload.get("type") != "access":
        raise ValueError("Not an access token")

    return CurrentUser(
        id=payload["sub"],
        roles=payload.get("roles", []),
        permissions=payload.get("permissions", []),
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUser:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    try:
        return decode_access_token(credentials.credentials)
    except ValueError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc)) from exc
