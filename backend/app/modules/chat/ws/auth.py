from app.modules.chat.core.security import CurrentUser, decode_access_token


def authenticate_websocket(token: str | None) -> CurrentUser:
    """Browsers cannot set custom headers on the WebSocket handshake, so the
    access token travels as a query param (?token=...) instead of an
    Authorization header — same JWT, same shared secret, same decode path as
    REST (app/core/security.py::decode_access_token). No separate, weaker
    auth mechanism for WS (plan section 5)."""
    if not token:
        raise ValueError("Missing token query parameter")
    return decode_access_token(token)
