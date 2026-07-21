"""Legal Dictation SaaS API — FastAPI entrypoint.

Wires all routers under /api, sets up structured JSON logging with correlation
IDs, seeds DB on startup (users, plans, skills), and adds a request-id middleware
that also populates the logging context.
"""
import os
import uuid
from pathlib import Path

from fastapi import FastAPI, APIRouter, Request
from fastapi.responses import JSONResponse
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from src.logging_setup import configure_logging, set_request_context, get_logger
from src.db import get_client, ensure_indexes
from src.seed import run_all_seeds

from src.routes.auth import router as auth_router
from src.routes.clients import router as clients_router
from src.routes.cases import router as cases_router
from src.routes.documents import router as documents_router
from src.routes.rag import router as rag_router
from src.routes.ai import router as ai_router
from src.routes.subscriptions import router as subs_router
from src.routes.usage import router as usage_router
from src.routes.transcripts import router as transcripts_router
from src.routes.legacy import router as legacy_router


configure_logging()
logger = get_logger(__name__)

app = FastAPI(title="Legal Dictation SaaS API", version="2.0.0")


class RequestIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        rid = request.headers.get("x-request-id") or str(uuid.uuid4())
        request.state.request_id = rid
        set_request_context(request_id=rid)
        try:
            response = await call_next(request)
        except Exception:
            logger.exception("unhandled_error", extra={"path": request.url.path,
                                                       "method": request.method,
                                                       "request_id": rid})
            return JSONResponse(
                status_code=500,
                content={"detail": "Internal server error", "request_id": rid},
            )
        response.headers["x-request-id"] = rid
        return response


app.add_middleware(RequestIDMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


api = APIRouter(prefix="/api")
api.include_router(legacy_router)  # /api/health, /api/, /api/grammar/cleanup
api.include_router(auth_router)
api.include_router(clients_router)
api.include_router(cases_router)
api.include_router(documents_router)
api.include_router(rag_router)
api.include_router(ai_router)
api.include_router(subs_router)
api.include_router(usage_router)
api.include_router(transcripts_router)
app.include_router(api)


@app.on_event("startup")
async def startup():
    logger.info("startup_begin")
    await ensure_indexes()
    await run_all_seeds()
    logger.info("startup_ready")


@app.on_event("shutdown")
async def shutdown():
    get_client().close()
    logger.info("shutdown_complete")
