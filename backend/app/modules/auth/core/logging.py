import logging
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path

from app.modules.auth.core.config import settings

_FORMATTER = logging.Formatter(
    fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S%z",
)


def configure_logging() -> None:
    stdout_handler = logging.StreamHandler(sys.stdout)
    stdout_handler.setFormatter(_FORMATTER)

    root_logger = logging.getLogger()
    root_logger.setLevel(settings.log_level.upper())
    root_logger.handlers.clear()
    root_logger.addHandler(stdout_handler)

    # Additive: rotating file handler alongside stdout. Stdout logging (what
    # container orchestrators / `docker logs` rely on today) is unchanged;
    # this only adds a second, disk-based sink for local/persistent-volume
    # log retention. Controlled by LOG_TO_FILE (default on) and LOG_DIR so it
    # can be disabled in environments without a writable/persistent filesystem.
    if settings.log_to_file:
        try:
            log_dir = Path(settings.log_dir)
            log_dir.mkdir(parents=True, exist_ok=True)
            file_handler = RotatingFileHandler(
                log_dir / "auth-service.log",
                maxBytes=settings.log_max_bytes,
                backupCount=settings.log_backup_count,
                encoding="utf-8",
            )
            file_handler.setFormatter(_FORMATTER)
            root_logger.addHandler(file_handler)
        except OSError:
            # Do not fail startup if the log directory isn't writable (e.g. a
            # read-only container filesystem); stdout logging still works.
            root_logger.warning("Could not initialize rotating file log handler; continuing with stdout only.")

    logging.getLogger("uvicorn.access").setLevel(settings.log_level.upper())
    logging.getLogger("sqlalchemy.engine").setLevel(
        logging.INFO if settings.debug else logging.WARNING
    )


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
