from dotenv import load_dotenv

# Load .env file before any other imports that use env vars
load_dotenv()

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

from routers.admin import router as admin_router
from routers.analyze import router as analyze_router
from routers.pdf import router as pdf_router
from routers.users import router as users_router
from routers.optimizations import router as optimizations_router
from routers.payments import router as payments_router
from routers.webpay import router as webpay_router

app = FastAPI(
    title="CVOptimizador API",
    description="Backend API for CV optimization with AI",
    version="0.1.0",
)


@app.exception_handler(IntegrityError)
async def integrity_error_handler(request: Request, exc: IntegrityError) -> JSONResponse:
    """Handle database integrity errors (duplicates, FK violations)."""
    error_msg = str(exc.orig) if exc.orig else str(exc)
    
    if "duplicate key" in error_msg.lower():
        return JSONResponse(
            status_code=409,
            content={"detail": "El recurso ya existe"},
        )
    elif "foreign key" in error_msg.lower():
        return JSONResponse(
            status_code=400,
            content={"detail": "Referencia a recurso inexistente"},
        )
    else:
        return JSONResponse(
            status_code=400,
            content={"detail": "Error de integridad de datos"},
        )

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(admin_router)
app.include_router(analyze_router)
app.include_router(pdf_router)
app.include_router(users_router)
app.include_router(optimizations_router)
app.include_router(payments_router)
app.include_router(webpay_router)


@app.get("/health")
async def health_check() -> dict[str, str]:
    """Health check endpoint for monitoring."""
    return {"status": "ok"}
