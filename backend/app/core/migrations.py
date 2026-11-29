"""Runs `alembic upgrade head` for every module, each into its own schema."""
import logging
from pathlib import Path

from alembic import command
from alembic.config import Config

from app.core.platform import MODULES

BACKEND_DIR = Path(__file__).resolve().parents[2]
logger = logging.getLogger("community_matrimony.migrations")


def upgrade_all() -> None:
    for m in MODULES:
        script_dir = BACKEND_DIR / "migrations" / m.package
        if not script_dir.exists():
            continue
        cfg = Config(str(BACKEND_DIR / "alembic.ini"), ini_section=m.package)
        cfg.set_main_option("script_location", str(script_dir))
        cfg.attributes["configure_logger"] = False
        logger.info("migrating module %s", m.package)
        command.upgrade(cfg, "head")
