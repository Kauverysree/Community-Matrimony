"""Local sqladmin DB console for THIS service's own database only, mounted
at /admin on this service's own port (see app/main.py). Same delegated-login
pattern as bride-service/app/admin.py — see that file for why each service
runs its own console instead of one shared multi-DB console."""

import httpx
from jose import JWTError, jwt
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request

from app.modules.master_data.core import settings
from app.modules.master_data.db import engine
from app.modules.master_data.models import (
    Community,
    District,
    FamilyType,
    Hobby,
    Interest,
    MatchWeightConfig,
    Occupation,
    Place,
    Qualification,
    Religion,
)

ADMIN_CONSOLE_ROLES = {"super_admin"}


class AdminAuth(AuthenticationBackend):
    async def login(self, request: Request) -> bool:
        form = await request.form()
        email, password = form.get("username"), form.get("password")
        if not email or not password:
            return False

        async with httpx.AsyncClient(base_url=settings.user_service_url, timeout=10.0) as client:
            response = await client.post(
                "/api/v1/auth/login", json={"email": str(email), "password": str(password)}
            )
        if response.status_code != 200:
            return False

        body = response.json()
        access_token = body["tokens"]["access_token"]
        roles = set(body.get("user", {}).get("roles", []))
        if roles.isdisjoint(ADMIN_CONSOLE_ROLES):
            return False
        request.session["access_token"] = access_token
        return True

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        token = request.session.get("access_token")
        if not token:
            return False
        try:
            payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        except JWTError:
            return False
        return not set(payload.get("roles", [])).isdisjoint(ADMIN_CONSOLE_ROLES)


class ReligionAdmin(ModelView, model=Religion):
    name_plural = "Religions"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Religion.name, Religion.description]
    column_searchable_list = [Religion.name]


class CommunityAdmin(ModelView, model=Community):
    name_plural = "Communities"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Community.name, Community.religion_id]
    column_searchable_list = [Community.name]


class DistrictAdmin(ModelView, model=District):
    name_plural = "Districts"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [District.name, District.state]
    column_searchable_list = [District.name]


class PlaceAdmin(ModelView, model=Place):
    name_plural = "Places"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Place.name, Place.district_id]
    column_searchable_list = [Place.name]


class OccupationAdmin(ModelView, model=Occupation):
    name_plural = "Occupations"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Occupation.name, Occupation.category]
    column_searchable_list = [Occupation.name]


class QualificationAdmin(ModelView, model=Qualification):
    name_plural = "Qualifications"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Qualification.name, Qualification.level]
    column_searchable_list = [Qualification.name]


class FamilyTypeAdmin(ModelView, model=FamilyType):
    name_plural = "Family Types"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [FamilyType.name]
    column_searchable_list = [FamilyType.name]


class HobbyAdmin(ModelView, model=Hobby):
    name_plural = "Hobbies"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Hobby.name, Hobby.category, Hobby.is_active]
    column_searchable_list = [Hobby.name]


class InterestAdmin(ModelView, model=Interest):
    name_plural = "Interests"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [Interest.name, Interest.category, Interest.is_active]
    column_searchable_list = [Interest.name]


class MatchWeightConfigAdmin(ModelView, model=MatchWeightConfig):
    name_plural = "Match Weight Config"
    can_create = True
    can_edit = True
    can_delete = True
    column_list = [
        MatchWeightConfig.factor_code,
        MatchWeightConfig.label,
        MatchWeightConfig.weight_percent,
        MatchWeightConfig.is_active,
    ]
    column_searchable_list = [MatchWeightConfig.factor_code, MatchWeightConfig.label]


def register_admin(app) -> None:
    admin = Admin(
        app,
        engine,
        authentication_backend=AdminAuth(secret_key=settings.jwt_secret_key),
        base_url="/admin",
        title="Community Matrimony — Master Data Service DB Viewer",
    )
    admin.add_view(ReligionAdmin)
    admin.add_view(CommunityAdmin)
    admin.add_view(DistrictAdmin)
    admin.add_view(PlaceAdmin)
    admin.add_view(OccupationAdmin)
    admin.add_view(QualificationAdmin)
    admin.add_view(FamilyTypeAdmin)
    admin.add_view(HobbyAdmin)
    admin.add_view(InterestAdmin)
    admin.add_view(MatchWeightConfigAdmin)
