"""Structured JSON logging with request correlation IDs and secret masking."""
import json
import logging
import os
import re
import sys
import time
from contextvars import ContextVar

_request_id_ctx: ContextVar[str | None] = ContextVar("request_id", default=None)
_user_id_ctx: ContextVar[str | None] = ContextVar("user_id", default=None)


def set_request_context(request_id: str | None = None, user_id: str | None = None):
    if request_id is not None:
        _request_id_ctx.set(request_id)
    if user_id is not None:
        _user_id_ctx.set(user_id)


SENSITIVE_KEYS = {"password", "password_hash", "token", "access_token", "refresh_token",
                  "authorization", "cookie", "api_key", "stripe_secret", "jwt_secret"}


def _mask(value: str) -> str:
    if not value:
        return value
    return value[:2] + "***" + value[-2:] if len(value) > 6 else "***"


def _scrub(obj):
    if isinstance(obj, dict):
        return {k: (_mask(str(v)) if k.lower() in SENSITIVE_KEYS else _scrub(v)) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_scrub(x) for x in obj]
    if isinstance(obj, str):
        # mask JWT-looking strings
        if re.match(r"^ey[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.", obj):
            return _mask(obj)
    return obj


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "ts": time.strftime("%Y-%m-%dT%H:%M:%S", time.gmtime(record.created)),
            "level": record.levelname,
            "logger": record.name,
            "msg": record.getMessage(),
            "request_id": _request_id_ctx.get(),
            "user_id": _user_id_ctx.get(),
        }
        if record.exc_info:
            payload["exc"] = self.formatException(record.exc_info)
        # attach extras
        for k, v in record.__dict__.items():
            if k in ("args", "msg", "levelname", "levelno", "pathname", "filename",
                     "module", "exc_info", "exc_text", "stack_info", "lineno",
                     "funcName", "created", "msecs", "relativeCreated", "thread",
                     "threadName", "processName", "process", "name", "message"):
                continue
            payload[k] = _scrub(v)
        return json.dumps(payload, default=str)


def configure_logging():
    level = os.environ.get("LOG_LEVEL", "INFO").upper()
    root = logging.getLogger()
    root.handlers.clear()
    h = logging.StreamHandler(sys.stdout)
    h.setFormatter(JsonFormatter())
    root.addHandler(h)
    root.setLevel(level)
    # tame noisy loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("motor").setLevel(logging.WARNING)
    logging.getLogger("pymongo").setLevel(logging.WARNING)


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
