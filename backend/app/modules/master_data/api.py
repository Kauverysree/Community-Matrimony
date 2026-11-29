import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.master_data.core import require_permission
from app.modules.master_data.db import get_db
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
from app.modules.master_data.repositories import CategoryRepository
from app.modules.master_data.schemas import (
    CommunityCreate,
    CommunityResponse,
    CommunityUpdate,
    DistrictCreate,
    DistrictResponse,
    DistrictUpdate,
    FamilyTypeCreate,
    FamilyTypeResponse,
    FamilyTypeUpdate,
    HobbyCreate,
    HobbyResponse,
    HobbyUpdate,
    InterestCreate,
    InterestResponse,
    InterestUpdate,
    MatchWeightConfigCreate,
    MatchWeightConfigResponse,
    MatchWeightConfigUpdate,
    OccupationCreate,
    OccupationResponse,
    OccupationUpdate,
    PlaceCreate,
    PlaceResponse,
    PlaceUpdate,
    QualificationCreate,
    QualificationResponse,
    QualificationUpdate,
    ReligionCreate,
    ReligionResponse,
    ReligionUpdate,
)
from app.modules.master_data.services import CategoryService

router = APIRouter(prefix="/api/v1", tags=["Master Data"])

# GET endpoints stay public/unauthenticated — reference data every service
# and the frontend needs to read freely. Writes require master-data:manage
# and go through CategoryService -> CategoryRepository, per the layering
# convention used elsewhere in the platform (e.g. bride-service).

MANAGE = Depends(require_permission("master-data:manage"))


def _service(model: type, session: AsyncSession) -> CategoryService:
    return CategoryService(CategoryRepository(session, model))


@router.get("/religions", response_model=list[ReligionResponse])
async def list_religions(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Religion, session).list()


@router.post("/religions", response_model=ReligionResponse, status_code=201, dependencies=[MANAGE])
async def create_religion(payload: ReligionCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Religion, session).create(**payload.model_dump())


@router.patch("/religions/{id_}", response_model=ReligionResponse, dependencies=[MANAGE])
async def update_religion(id_: uuid.UUID, payload: ReligionUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Religion, session).update(id_, **payload.model_dump())


@router.get("/communities", response_model=list[CommunityResponse])
async def list_communities(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Community, session).list()


@router.post("/communities", response_model=CommunityResponse, status_code=201, dependencies=[MANAGE])
async def create_community(payload: CommunityCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Community, session).create(**payload.model_dump())


@router.patch("/communities/{id_}", response_model=CommunityResponse, dependencies=[MANAGE])
async def update_community(id_: uuid.UUID, payload: CommunityUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Community, session).update(id_, **payload.model_dump())


@router.get("/districts", response_model=list[DistrictResponse])
async def list_districts(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(District, session).list()


@router.post("/districts", response_model=DistrictResponse, status_code=201, dependencies=[MANAGE])
async def create_district(payload: DistrictCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(District, session).create(**payload.model_dump())


@router.patch("/districts/{id_}", response_model=DistrictResponse, dependencies=[MANAGE])
async def update_district(id_: uuid.UUID, payload: DistrictUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(District, session).update(id_, **payload.model_dump())


@router.get("/places", response_model=list[PlaceResponse])
async def list_places(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Place, session).list()


@router.post("/places", response_model=PlaceResponse, status_code=201, dependencies=[MANAGE])
async def create_place(payload: PlaceCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Place, session).create(**payload.model_dump())


@router.patch("/places/{id_}", response_model=PlaceResponse, dependencies=[MANAGE])
async def update_place(id_: uuid.UUID, payload: PlaceUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Place, session).update(id_, **payload.model_dump())


@router.get("/occupations", response_model=list[OccupationResponse])
async def list_occupations(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Occupation, session).list()


@router.post("/occupations", response_model=OccupationResponse, status_code=201, dependencies=[MANAGE])
async def create_occupation(payload: OccupationCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Occupation, session).create(**payload.model_dump())


@router.patch("/occupations/{id_}", response_model=OccupationResponse, dependencies=[MANAGE])
async def update_occupation(id_: uuid.UUID, payload: OccupationUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Occupation, session).update(id_, **payload.model_dump())


@router.get("/qualifications", response_model=list[QualificationResponse])
async def list_qualifications(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Qualification, session).list()


@router.post("/qualifications", response_model=QualificationResponse, status_code=201, dependencies=[MANAGE])
async def create_qualification(payload: QualificationCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Qualification, session).create(**payload.model_dump())


@router.patch("/qualifications/{id_}", response_model=QualificationResponse, dependencies=[MANAGE])
async def update_qualification(
    id_: uuid.UUID, payload: QualificationUpdate, session: Annotated[AsyncSession, Depends(get_db)]
):
    return await _service(Qualification, session).update(id_, **payload.model_dump())


@router.get("/family-types", response_model=list[FamilyTypeResponse])
async def list_family_types(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(FamilyType, session).list()


@router.post("/family-types", response_model=FamilyTypeResponse, status_code=201, dependencies=[MANAGE])
async def create_family_type(payload: FamilyTypeCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(FamilyType, session).create(**payload.model_dump())


@router.patch("/family-types/{id_}", response_model=FamilyTypeResponse, dependencies=[MANAGE])
async def update_family_type(id_: uuid.UUID, payload: FamilyTypeUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(FamilyType, session).update(id_, **payload.model_dump())


@router.get("/hobbies", response_model=list[HobbyResponse])
async def list_hobbies(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Hobby, session).list()


@router.post("/hobbies", response_model=HobbyResponse, status_code=201, dependencies=[MANAGE])
async def create_hobby(payload: HobbyCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Hobby, session).create(**payload.model_dump())


@router.patch("/hobbies/{id_}", response_model=HobbyResponse, dependencies=[MANAGE])
async def update_hobby(id_: uuid.UUID, payload: HobbyUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Hobby, session).update(id_, **payload.model_dump())


@router.get("/interests", response_model=list[InterestResponse])
async def list_interests(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Interest, session).list()


@router.post("/interests", response_model=InterestResponse, status_code=201, dependencies=[MANAGE])
async def create_interest(payload: InterestCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Interest, session).create(**payload.model_dump())


@router.patch("/interests/{id_}", response_model=InterestResponse, dependencies=[MANAGE])
async def update_interest(id_: uuid.UUID, payload: InterestUpdate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(Interest, session).update(id_, **payload.model_dump())


@router.get("/match-weights", response_model=list[MatchWeightConfigResponse])
async def list_match_weights(session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(MatchWeightConfig, session).list()


@router.post("/match-weights", response_model=MatchWeightConfigResponse, status_code=201, dependencies=[MANAGE])
async def create_match_weight(payload: MatchWeightConfigCreate, session: Annotated[AsyncSession, Depends(get_db)]):
    return await _service(MatchWeightConfig, session).create(**payload.model_dump())


@router.patch("/match-weights/{id_}", response_model=MatchWeightConfigResponse, dependencies=[MANAGE])
async def update_match_weight(
    id_: uuid.UUID, payload: MatchWeightConfigUpdate, session: Annotated[AsyncSession, Depends(get_db)]
):
    return await _service(MatchWeightConfig, session).update(id_, **payload.model_dump())
