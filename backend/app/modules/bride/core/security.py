from dataclasses import dataclass, field

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.modules.bride.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass
class CurrentUser:
    """Claims lifted straight out of the access token — no DB lookup. The
    User Service embeds roles/permissions/scope at token-mint time, so any
    downstream service can authorize a request from the token alone."""

    id: str
    roles: list[str] = field(default_factory=list)
    permissions: list[str] = field(default_factory=list)
    community: str | None = None
    district: str | None = None
    place: str | None = None
    office_code: str | None = None

    @property
    def is_scoped(self) -> bool:
        return self.community is not None


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> CurrentUser:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token") from exc

    if payload.get("type") != "access":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not an access token")

    return CurrentUser(
        id=payload["sub"],
        roles=payload.get("roles", []),
        permissions=payload.get("permissions", []),
        community=payload.get("community"),
        district=payload.get("district"),
        place=payload.get("place"),
        office_code=payload.get("office_code"),
    )


def require_permission(permission: str):
    def _check(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if permission not in user.permissions:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Missing permission: {permission}")
        return user

    return _check
