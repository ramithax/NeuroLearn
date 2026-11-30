from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.openapi.docs import get_swagger_ui_html, get_swagger_ui_oauth2_redirect_html
from fastapi.staticfiles import StaticFiles
from swagger_ui_bundle import swagger_ui_path
from fastapi.middleware.cors import CORSMiddleware
from scalar_fastapi import add_scalar_reference
from datetime import datetime, timezone

from app.core.config import settings
from app.core.database import init_db
from app.api.v1.router import api_v1_router
from app.services.demo_account_service import seed_demo_accounts

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables on startup
    await init_db()
    await seed_demo_accounts()
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="NeuroLearn API — Adaptive AI-Powered Learning Platform",
    version=settings.VERSION,
    lifespan=lifespan,
    docs_url=None,
)

# The bundled Swagger UI supports OpenAPI 3.0.x. FastAPI otherwise emits 3.1.0.
app.openapi_version = "3.0.3"

# Serve Swagger assets from this backend so /docs works without a trusted CDN.
app.mount("/docs-assets", StaticFiles(directory=swagger_ui_path), name="docs-assets")

@app.get("/docs", include_in_schema=False)
def swagger_docs():
    return get_swagger_ui_html(
        openapi_url=app.openapi_url,
        title=f"{settings.PROJECT_NAME} - Swagger UI",
        oauth2_redirect_url="/docs/oauth2-redirect",
        swagger_js_url="/docs-assets/swagger-ui-bundle.js",
        swagger_css_url="/docs-assets/swagger-ui.css",
        swagger_favicon_url="/docs-assets/favicon-32x32.png",
    )

@app.get("/docs/oauth2-redirect", include_in_schema=False)
def swagger_redirect():
    return get_swagger_ui_oauth2_redirect_html()

# Enable CORS for frontend Vite client
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(api_v1_router, prefix=settings.API_V1_STR)

# Interactive API client generated from FastAPI's OpenAPI schema.
add_scalar_reference(app, route="/scalar")

@app.get("/")
def read_root():
    return {
        "project": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "docs_url": "/docs",
        "api_v1": f"{settings.API_V1_STR}"
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "service": "NeuroLearn Backend",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
