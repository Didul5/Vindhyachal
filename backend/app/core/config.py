"""
App configuration — pulls from environment variables.
Nothing fancy, just the essentials.
"""

from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    app_name: str = "Vindhyachal"
    environment: str = "development"

    # Groq — where the LLM magic happens
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"

    # Supabase — our database + auth backbone
    supabase_url: str = ""
    supabase_key: str = ""
    supabase_service_key: str = ""

    # OCR.Space — for cracking open scanned PDFs
    ocr_space_api_key: str = ""

    # Auth
    jwt_secret: str = "change-me-in-production"

    # Context pruning knobs
    max_token_budget: int = 3000
    top_k_chapters: int = 3
    top_k_chunks: int = 8
    similarity_threshold: float = 0.3
    mmr_lambda: float = 0.7

    # Embedding model (runs locally, no API cost)
    embedding_model: str = "all-MiniLM-L6-v2"

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
