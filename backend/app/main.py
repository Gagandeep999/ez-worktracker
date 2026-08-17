from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.api.routes.auth import router as auth_router
from app.api.routes.companies import router as companies_router
from app.api.routes.clients import router as clients_router
from app.api.routes.learning import router as learning_router
from app.api.routes.reports import router as reports_router
from app.api.routes.search import router as search_router

app = FastAPI(title="Simplify API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(companies_router)
app.include_router(clients_router)
app.include_router(learning_router)
app.include_router(reports_router)
app.include_router(search_router)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/startup")
def startup() -> dict[str, str]:
    return {"status": "ready"}


@app.get("/ready")
def ready() -> dict[str, str]:
    return {"status": "ready"}
