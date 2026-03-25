"""
Vindhyachal API — entry point.

V.I.N.D.H.Y.A.C.H.A.L
Virtual Intelligence Network for Delivering Holistic Youth Academic & Cognitive Help for Accelerated Learning
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="Vindhyachal API",
    description="AI Tutoring Platform with Advanced Context Pruning",
    version="1.0.0",
)

# CORS — allow the Next.js frontend
allowed_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

# Add production Vercel URL if set
import os
vercel_url = os.getenv("FRONTEND_URL", "")
if vercel_url:
    allowed_origins.append(vercel_url)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")


@app.get("/")
async def root():
    return {
        "name": "Vindhyachal",
        "meaning": "Virtual Intelligence Network for Delivering Holistic Youth Academic & Cognitive Help for Accelerated Learning",
        "version": "1.0.0",
        "docs": "/docs",
    }
