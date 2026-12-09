
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.database.connection import Base, engine

# Import model
from app import models

# Import router
from app.routers.auth import router as auth_router
from app.routers.child import router as child_router
from app.routers.growth import router as growth_router
from app.routers.medical import router as medical_router
from app.routers.ai import router as ai_router
from app.routers.meal import router as meal_router
from app.routers.clinics import router as clinics_router
from app.routers import administrative
from app.routers.vaccine import router as vaccine_router
from app.routers.notification import router as notification_router

# Import notification scheduler
from app.services.notification_scheduler import (
    start_scheduler,
    stop_scheduler,
)

# Tạo bảng nếu chưa tồn tại
Base.metadata.create_all(bind=engine)


app = FastAPI(
    title=settings.APP_NAME,
    description="Backend ứng dụng chăm sóc trẻ từ 0 đến 3 tuổi",
    version="1.0.0"
)


# =====================================================
# SCHEDULER LIFECYCLE
# =====================================================

@app.on_event("startup")
def startup_event():
    start_scheduler()
    print("BABYCARE NOTIFICATION SCHEDULER: STARTED")


@app.on_event("shutdown")
def shutdown_event():
    stop_scheduler()
    print("BABYCARE NOTIFICATION SCHEDULER: STOPPED")


# =====================================================
# CORS
# =====================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# =====================================================
# ĐĂNG KÝ ROUTER
# =====================================================

app.include_router(auth_router)
app.include_router(child_router)
app.include_router(growth_router)
app.include_router(medical_router)
app.include_router(ai_router)
app.include_router(meal_router)
app.include_router(clinics_router)
app.include_router(administrative.router)
app.include_router(vaccine_router)
app.include_router(notification_router)


# =====================================================
# HEALTH CHECK
# =====================================================

@app.get("/")
def home():
    return {
        "message": "Childcare API is running!",
        "database": "SQLite"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "database": "connected"
    }
