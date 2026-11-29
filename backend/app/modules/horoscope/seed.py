from sqlalchemy import select

from app.modules.horoscope.db import AsyncSessionLocal
from app.modules.horoscope.models import HoroscopeTemplate

DEFAULT_TEMPLATE_CONFIG = {
    "title": "Community Matrimony",
    "subtitle": "Horoscope Chart",
    "contactLine": "Chennai, Tamil Nadu, India · +91 90000 00000 · support@communitymatrimony.com",
    "logoUrl": None,
    "colors": {"primary": "#6b2f38", "accent": "#c2707a", "border": "#a85862", "panelBg": "#fdf2f4"},
    "fontFamily": "display",
    "fieldLabels": {
        "name": "Name", "gender": "Gender", "dob": "Date of Birth", "birthTime": "Time of Birth",
        "birthPlace": "Place", "star": "Star / Pada", "rasi": "Rasi", "lagnam": "Lagna", "gothram": "Gothram",
    },
    "sectionVisibility": {
        "showBirthTime": True, "showBirthPlace": True, "showLagnam": True, "showGothram": True,
        "showHoroscopePdfLink": True,
    },
    "footerText": None,
}


async def ensure_default_template() -> None:
    """Idempotent: only inserts if no template row exists at all yet — so a
    fresh DB (create_all-only, no alembic run) still has a working default,
    same convention as auth-service's `await seed()` in its own lifespan.
    Never overwrites a template that already exists (e.g. one an admin has
    since edited via PUT /admin/horoscope/template)."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(select(HoroscopeTemplate.id).limit(1))
        if result.scalar_one_or_none() is not None:
            return
        session.add(
            HoroscopeTemplate(
                template_code="default",
                label="Default Template",
                config=DEFAULT_TEMPLATE_CONFIG,
                is_default=True,
                is_active=True,
            )
        )
        await session.commit()
