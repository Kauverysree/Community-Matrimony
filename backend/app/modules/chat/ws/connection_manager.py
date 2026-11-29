import asyncio
import uuid

from fastapi import WebSocket

from app.modules.chat.core.logging import get_logger

logger = get_logger(__name__)


class ConnectionManager:
    """Tracks the WebSocket connections held by THIS process only (plan
    section 19: multi-instance safety comes from Redis Pub/Sub, not from a
    shared connection registry). One user may hold several sockets at once
    (multiple tabs/devices) — every event fan-out is a broadcast to all of a
    user's locally-held sockets, not just one."""

    def __init__(self):
        self._connections: dict[str, set[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect(self, user_id: uuid.UUID | str, websocket: WebSocket) -> None:
        key = str(user_id)
        async with self._lock:
            self._connections.setdefault(key, set()).add(websocket)

    async def disconnect(self, user_id: uuid.UUID | str, websocket: WebSocket) -> None:
        key = str(user_id)
        async with self._lock:
            sockets = self._connections.get(key)
            if sockets is None:
                return
            sockets.discard(websocket)
            if not sockets:
                del self._connections[key]

    def has_local_connection(self, user_id: uuid.UUID | str) -> bool:
        return bool(self._connections.get(str(user_id)))

    async def send_to_user(self, user_id: uuid.UUID | str, payload: dict) -> bool:
        """Sends to every socket this user holds on THIS instance. Returns
        True if at least one send succeeded (i.e. the event was actually
        delivered locally) — the WS relay uses this to decide whether to
        flip a message to "delivered" (see app/ws/chat_ws.py)."""
        key = str(user_id)
        sockets = list(self._connections.get(key, ()))
        delivered = False
        for websocket in sockets:
            try:
                await websocket.send_json(payload)
                delivered = True
            except Exception:
                logger.info("Dropping dead socket for user=%s during send", key)
                await self.disconnect(user_id, websocket)
        return delivered


connection_manager = ConnectionManager()
