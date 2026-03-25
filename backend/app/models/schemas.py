"""
Pydantic models for request/response validation.
Keeping it clean — one file for all schemas since the app isn't huge.
"""

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


# ── Auth ──────────────────────────────────────────

class SignUpRequest(BaseModel):
    email: str
    password: str
    full_name: str = ""

class LoginRequest(BaseModel):
    email: str
    password: str

class AuthResponse(BaseModel):
    access_token: str
    user_id: str
    email: str


# ── Ask / Query ───────────────────────────────────

class AskRequest(BaseModel):
    question: str
    textbook_id: str
    language: str = "en"
    low_bandwidth: bool = False

class AskResponse(BaseModel):
    answer: str
    sources: list[dict] = []
    tokens_used: int = 0
    tokens_saved: int = 0
    cost_usd: float = 0.0
    latency_ms: float = 0.0
    follow_up_questions: list[str] = []


# ── Quiz ──────────────────────────────────────────

class QuizRequest(BaseModel):
    textbook_id: str
    chapter_id: Optional[str] = None
    num_questions: int = Field(default=5, ge=1, le=20)
    difficulty: str = "medium"

class QuizQuestion(BaseModel):
    question: str
    options: list[str]
    correct_answer: int
    explanation: str
    chapter: str = ""

class QuizResponse(BaseModel):
    questions: list[QuizQuestion]
    tokens_used: int = 0


# ── Summary ───────────────────────────────────────

class SummaryRequest(BaseModel):
    textbook_id: str
    chapter_id: Optional[str] = None

class SummaryResponse(BaseModel):
    summaries: list[dict]
    tokens_used: int = 0


# ── Evaluation ────────────────────────────────────

class EvaluateRequest(BaseModel):
    question: str
    student_answer: str
    textbook_id: str

class EvaluateResponse(BaseModel):
    score: float
    feedback: str
    correct_answer: str
    areas_to_improve: list[str] = []


# ── Upload ────────────────────────────────────────

class UploadResponse(BaseModel):
    textbook_id: str
    title: str
    chapters_found: int
    chunks_created: int
    is_scanned: bool
    processing_time_ms: float


# ── Progress & Gamification ───────────────────────

class ProgressData(BaseModel):
    total_questions: int = 0
    correct_answers: int = 0
    study_streak: int = 0
    xp_points: int = 0
    badges: list[dict] = []
    daily_activity: list[dict] = []
    total_tokens_saved: int = 0
    total_cost_saved_usd: float = 0.0
    avg_latency_ms: float = 0.0

class StudyProfile(BaseModel):
    user_id: str
    preferred_language: str = "en"
    difficulty_level: str = "medium"
    study_goal_minutes: int = 30
    subjects_of_interest: list[str] = []


# ── Voice ─────────────────────────────────────────

class VoiceRequest(BaseModel):
    audio_base64: str
    textbook_id: str
    language: str = "en"


# ── Cost Tracking ─────────────────────────────────

class CostEntry(BaseModel):
    query: str
    baseline_tokens: int
    pruned_tokens: int
    cost_saved_usd: float
    latency_baseline_ms: float
    latency_pruned_ms: float
    timestamp: datetime = Field(default_factory=datetime.utcnow)


# ── Doubt Detection ──────────────────────────────

class DoubtDetectionResponse(BaseModel):
    is_doubt: bool
    confidence: float
    suggested_topics: list[str] = []
    rewritten_query: str = ""


# ── Download Study Pack ──────────────────────────

class StudyPackRequest(BaseModel):
    textbook_id: str
    chapter_ids: list[str] = []
    include_summaries: bool = True
    include_key_concepts: bool = True
    include_quiz: bool = True
