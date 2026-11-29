from app.modules.auth.core.exceptions import ConflictException, UnauthorizedException
from app.modules.auth.core.logging import get_logger
from app.modules.auth.core.security import hash_password, verify_password
from app.modules.auth.models.profile import Profile
from app.modules.auth.models.user import User
from app.modules.auth.repositories.user_repository import UserRepository
from app.modules.auth.schemas.auth import LoginResponse
from app.modules.auth.schemas.user import CreateScopedAdminRequest, UserRegisterRequest, UserResponse
from app.modules.auth.services.profile_service import _generate_profile_code
from app.modules.auth.services.rbac_service import RBACService
from app.modules.auth.services.token_service import TokenService

logger = get_logger(__name__)


def normalize_phone(value: str) -> str:
    """Strip spaces/dashes so "+91 98765 43210" and "9876543210" compare the
    same way the register path stores them (digits with an optional leading +)."""
    return "".join(ch for ch in value.strip() if ch.isdigit() or ch == "+")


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
        phone = normalize_phone(payload.phone) if payload.phone else None
        if await self.user_repository.get_by_email(payload.email):
            raise ConflictException("An account with this email already exists")
        if phone and await self.user_repository.get_by_phone(phone):
            raise ConflictException("An account with this phone number already exists")

        user = User(
            email=payload.email,
            phone=phone,
            hashed_password=hash_password(payload.password),
            full_name=payload.full_name,
        )
        user = await self.user_repository.create(user)

        default_role = await self.rbac_service.ensure_default_role()
        await self.rbac_service.assign_role_to_user(user.id, default_role.name)

        # Member self-registration: the sign-up form asks for name, bride/
        # groom and date of birth, so the member's own profile row is created
        # here (pending_approval, owned by this login) instead of leaving them
        # with a login that points at nothing. Admin-authored profiles keep
        # going through ProfileService.create.
        if payload.profile_type:
            profile = Profile(
                profile_code=_generate_profile_code(payload.profile_type),
                profile_type=payload.profile_type,
                status="pending_approval",
                created_by=user.id,
                user_id=user.id,
                name=payload.full_name,
                date_of_birth=payload.date_of_birth,
                email=payload.email,
                mobile_number=phone,
            )
            self.user_repository.session.add(profile)
            await self.user_repository.session.flush()
            logger.info(
                "auth event=member_registered user_id=%s profile_id=%s profile_type=%s",
                user.id, profile.id, payload.profile_type,
            )

        await self.user_repository.session.refresh(user, attribute_names=["user_roles"])
        return user

    async def register_as_admin(self, payload: UserRegisterRequest) -> User:
        """TEMPORARY / INSECURE: unauthenticated self-service admin creation
        for previewing the admin panel UI. No caller-permission check — the
        route is gated behind Settings.enable_demo_admin_register (off by
        default) and is never reachable in production."""
        user = await self.register(payload)
        await self.rbac_service.assign_role_to_user(user.id, "admin")
        await self.user_repository.session.refresh(user, attribute_names=["user_roles"])
        return user

    async def create_scoped_admin(self, payload: CreateScopedAdminRequest) -> User:
        """Super-admin-only: create an admin account scoped to one community
        and location (e.g. Mudhaliyar community, Sulur, Coimbatore). Callers
        are gated on the `admin:create` permission at the route level (see
        POST /auth/admin) — this method assumes that check already passed."""
        if await self.user_repository.get_by_email(payload.email):
            raise ConflictException("An account with this email already exists")
        if payload.phone and await self.user_repository.get_by_phone(payload.phone):
            raise ConflictException("An account with this phone number already exists")
        if await self.user_repository.get_by_username(payload.username):
            raise ConflictException("An account with this username already exists")

        user = User(
            email=payload.email,
            phone=payload.phone,
            hashed_password=hash_password(payload.password),
            community=payload.community,
            district=payload.district,
            place=payload.place,
            full_name=payload.full_name,
            username=payload.username,
            religion=payload.religion,
            sub_community=payload.sub_community,
            office_code=payload.office_code,
            office_name=payload.office_name,
        )
        user = await self.user_repository.create(user)

        await self.rbac_service.assign_role_to_user(user.id, "admin")
        await self.user_repository.session.refresh(user, attribute_names=["user_roles"])
        return user

    async def resolve_identifier(self, identifier: str) -> User | None:
        """Look a user up by whatever they typed into the sign-in box: an
        email, a scoped-admin username, or a mobile number. Email first
        (the common case), then username (scoped community admins are
        created with one, see create_scoped_admin), then phone — only when
        the value looks like a number, so a plain email/username miss does
        not cost an extra query."""
        identifier = identifier.strip()
        user = await self.user_repository.get_by_email(identifier)
        if not user:
            user = await self.user_repository.get_by_username(identifier)
        if not user:
            digits = normalize_phone(identifier)
            if digits and len(digits.lstrip("+")) >= 7 and digits.lstrip("+").isdigit():
                user = await self.user_repository.get_by_phone(digits)
                if not user and not digits.startswith("+") and len(digits) == 10:
                    # Indian numbers may have been stored with the +91 prefix.
                    user = await self.user_repository.get_by_phone(f"+91{digits}")
        return user

    async def authenticate(self, email: str, password: str) -> User:
        user = await self.resolve_identifier(email)
        if not user or not verify_password(password, user.hashed_password):
            logger.warning("auth event=login_failed reason=invalid_credentials")
            raise UnauthorizedException("Invalid email/mobile number or password")
        if not user.is_active:
            logger.warning("auth event=login_failed reason=account_deactivated user_id=%s", user.id)
            raise UnauthorizedException("Account is deactivated")
        logger.info("auth event=login_succeeded user_id=%s", user.id)
        return user

    async def login(
        self, email: str, password: str, device_info: str | None = None, ip_address: str | None = None,
    ) -> LoginResponse:
        user = await self.authenticate(email, password)
        return await self.issue_session(user, device_info=device_info, ip_address=ip_address)

    async def issue_session(
        self, user: User, device_info: str | None = None, ip_address: str | None = None,
    ) -> LoginResponse:
        """Mint a token pair for an already-authenticated user (password login,
        OTP login, etc.) so every login path shares the same roles/permissions
        extraction and response shape."""
        roles = self.rbac_service.extract_role_names(user)
        permissions = self.rbac_service.extract_permission_codes(user)

        tokens = await self.token_service.issue_token_pair(
            user.id, roles, permissions, device_info=device_info, ip_address=ip_address,
            community=user.community, district=user.district, place=user.place,
            office_code=user.office_code,
        )
        user_response = UserResponse.model_validate(user)
        user_response.roles = roles
        return LoginResponse(user=user_response, tokens=tokens)

    def to_user_response(self, user: User) -> UserResponse:
        return self.rbac_service.to_user_response(user)
