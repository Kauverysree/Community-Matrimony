from app.core.exceptions import ConflictException, UnauthorizedException
from app.core.logging import get_logger
from app.core.security import hash_password, verify_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginResponse
from app.schemas.user import UserRegisterRequest, UserResponse
from app.services.rbac_service import RBACService
from app.services.token_service import TokenService

logger = get_logger(__name__)


class AuthService:
    def __init__(
        self,
        user_repository: UserRepository,
        rbac_service: RBACService,
        token_service: TokenService,
    ):
        self.user_repository = user_repository
        self.rbac_service = rbac_service
        self.token_service = token_service

    async def register(self, payload: UserRegisterRequest) -> User:
        if await self.user_repository.get_by_email(payload.email):
            raise ConflictException("An account with this email already exists")
        if payload.phone and await self.user_repository.get_by_phone(payload.phone):
            raise ConflictException("An account with this phone number already exists")

        user = User(
            email=payload.email,
            phone=payload.phone,
            hashed_password=hash_password(payload.password),
        )
        user = await self.user_repository.create(user)

        default_role = await self.rbac_service.ensure_default_role()
        await self.rbac_service.assign_role_to_user(user.id, default_role.name)
        await self.user_repository.session.refresh(user, attribute_names=["user_roles"])
        return user

    async def register_as_admin(self, payload: UserRegisterRequest) -> User:
        """TEMPORARY / INSECURE: unauthenticated self-service admin creation
        for previewing the admin panel UI. No caller-permission check — this
        must be removed or locked behind an invite/env-gated flow before any
        real deployment, since anyone can mint themselves an admin account."""
        user = await self.register(payload)
        await self.rbac_service.assign_role_to_user(user.id, "admin")
        await self.user_repository.session.refresh(user, attribute_names=["user_roles"])
        return user

    async def authenticate(self, email: str, password: str) -> User:
        user = await self.user_repository.get_by_email(email)
        if not user or not verify_password(password, user.hashed_password):
            logger.warning("auth event=login_failed reason=invalid_credentials")
            raise UnauthorizedException("Invalid email or password")
        if not user.is_active:
            logger.warning("auth event=login_failed reason=account_deactivated user_id=%s", user.id)
            raise UnauthorizedException("Account is deactivated")
        logger.info("auth event=login_succeeded user_id=%s", user.id)
        return user

    async def login(
        self, email: str, password: str, device_info: str | None = None, ip_address: str | None = None,
    ) -> LoginResponse:
        user = await self.authenticate(email, password)
        roles = self.rbac_service.extract_role_names(user)
        permissions = self.rbac_service.extract_permission_codes(user)

        tokens = await self.token_service.issue_token_pair(
            user.id, roles, permissions, device_info=device_info, ip_address=ip_address,
        )
        user_response = UserResponse.model_validate(user)
        user_response.roles = roles
        return LoginResponse(user=user_response, tokens=tokens)

    def to_user_response(self, user: User) -> UserResponse:
        response = UserResponse.model_validate(user)
        response.roles = self.rbac_service.extract_role_names(user)
        return response
