# Vindhyachal

**V**irtual **I**ntelligence **N**etwork for **D**elivering **H**olistic **Y**outh **A**cademic & **C**ognitive **H**elp for **A**ccelerated **L**earning

An AI-powered tutoring platform built for rural India — designed for low bandwidth, minimal cost per query, and real-world usability. Upload any textbook (including scanned PDFs), ask questions, and get intelligent answers using advanced context pruning.

---

## The Problem

Students in rural India face a paradox: textbooks are available, but understanding them without a good teacher is hard. Private tutoring is expensive, internet is slow, and existing AI tools send entire textbooks to LLMs (costing a fortune in tokens).

**Vindhyachal solves this** by intelligently pruning textbook content before sending it to the AI — only the relevant parts reach the model. This means:
- **85% fewer tokens** per query
- **3x faster** responses
- **~$0.001** per question

---

## Architecture

```
┌─────────────────┐     ┌──────────────────────────────────┐
│   Next.js App    │────▶│         FastAPI Backend           │
│  (TailwindCSS)   │◀────│                                  │
└─────────────────┘     │  ┌────────────┐ ┌─────────────┐  │
                        │  │ OCR Engine  │ │ Groq API    │  │
                        │  │ (OCR.Space) │ │ (LLM calls) │  │
                        │  └────────────┘ └─────────────┘  │
                        │  ┌──────────────────────────────┐ │
                        │  │   Context Pruning Pipeline    │ │
                        │  │  embed → retrieve → MMR →     │ │
                        │  │  budget → safety fallback     │ │
                        │  └──────────────────────────────┘ │
                        │  ┌────────────┐ ┌─────────────┐  │
                        │  │ Embeddings │ │  Supabase    │  │
                        │  │ (MiniLM)   │ │  (DB+Auth)   │  │
                        │  └────────────┘ └─────────────┘  │
                        └──────────────────────────────────┘
```

---

## Context Pruning Pipeline (Core Innovation)

This is the heart of Vindhyachal. Instead of dumping an entire textbook into the LLM:

1. **PDF Ingestion** → Extract text (PyPDF2 for digital, OCR.Space for scanned)
2. **Chapter Detection** → Regex-based heading detection with fallback page grouping
3. **Semantic Chunking** → Paragraph/sentence-aware splitting with overlap
4. **Embedding Generation** → Local MiniLM-L6 model (zero API cost)
5. **Two-Stage Retrieval**:
   - Stage 1: Rank chapters by avg embedding similarity
   - Stage 2: Rank chunks within top chapters
6. **Context Pruning**:
   - Semantic similarity ranking
   - Keyword boosting (query terms in chunk → small bonus)
   - **MMR (Maximal Marginal Relevance)** → diversity without redundancy
   - Token budget enforcement
   - Coverage safety fallback (if too aggressive, expand)
7. **Prompt Construction** → Pruned context + question → Groq API

**Result**: Only 3-8 relevant chunks reach the LLM instead of the entire book.

---

## OCR Pipeline

For scanned PDFs (common in rural India where textbooks are photocopied):

1. **Detection**: Heuristic check — if <50 chars per page on average, it's scanned
2. **OCR.Space API**: Send pages → get structured text back
3. **Post-processing**: Clean up double spaces, broken lines, punctuation artifacts
4. **Output**: Same structured text as digital PDFs → feeds into the same pipeline

---

## Features

| Feature | Page | Description |
|---------|------|-------------|
| Ask Questions | `/ask` | Chat-style Q&A with context pruning, source highlighting |
| Auto Quiz | `/quiz` | AI-generated MCQs from your textbook content |
| Chapter Summaries | `/summaries` | Collapsible summaries with key concepts |
| PDF Upload | `/upload` | Drag-and-drop upload with OCR support |
| Answer Evaluation | `/evaluate` | Submit answers, get scored with detailed feedback |
| Voice Interaction | `/voice` | Speak questions via Groq Whisper |
| Learning Progress | `/progress` | Activity charts, streaks, badges, XP, cost savings |
| Student Profile | `/profile` | Language, difficulty, study goals, subjects |
| Settings | `/settings` | Low bandwidth mode, notifications |
| Dashboard | `/dashboard` | Overview with stats, quick actions, textbook list |

**Additional capabilities**: Query rewriting, doubt detection, multilingual support (Hindi, Tamil, Telugu, Bengali, Marathi), follow-up questions, study pack download, key concept extraction, low bandwidth mode.

**Gamification**: Study streaks, XP points (10 XP per question, 25 per quiz, 50 for perfect scores), 9 earnable badges (Curious Mind, Scholar, Perfectionist, etc.), streak bonuses at 7 and 30 days.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, TypeScript, TailwindCSS, Framer Motion |
| Backend | Python, FastAPI |
| LLM | Groq API (llama-3.3-70b-versatile) |
| Embeddings | sentence-transformers (all-MiniLM-L6-v2, local) |
| OCR | OCR.Space API |
| Database | Supabase (PostgreSQL + pgvector) |
| Auth | Supabase Auth |
| Voice | Groq Whisper (whisper-large-v3) |

---

## Setup

### Prerequisites
- Python 3.10+
- Node.js 18+
- Supabase account
- Groq API key
- OCR.Space API key

### 1. Database Setup

Run the SQL schema in your Supabase SQL editor:

```sql
-- Copy contents of supabase/schema.sql
```

### 2. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your actual keys

# Run
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend

```bash
cd frontend
npm install

# Configure environment
cp .env.local.example .env.local
# Edit .env.local with your Supabase URL and key

# Run
npm run dev
```

Visit `http://localhost:3000` — the landing page should load.

---

## Evaluation

Run the evaluation script to see context pruning performance:

```bash
cd backend
python -m scripts.evaluate <textbook_id>
```

This outputs:
- Token reduction per query
- Cost savings (baseline vs pruned)
- Latency comparison
- JSON report saved to `evaluation_report.json`

Sample output:
```
Full textbook tokens: 45,000
Token budget: 3,000

Question: What is photosynthesis?
  Baseline: 45,200 tokens | $0.026668
  Pruned:   3,200 tokens  | $0.001888
  Saved:    92.9% tokens  | $0.024780
```

---

## Project Structure

```
Vindhyachal/
├── backend/
│   ├── app/
│   │   ├── api/routes.py          # All API endpoints
│   │   ├── core/
│   │   │   ├── config.py          # Environment config
│   │   │   └── supabase_client.py # DB client
│   │   ├── models/schemas.py      # Pydantic models
│   │   ├── services/
│   │   │   ├── context_pruning.py # The pruning engine
│   │   │   ├── embedding_service.py
│   │   │   ├── gamification_service.py
│   │   │   ├── ingestion_service.py
│   │   │   ├── llm_service.py     # Groq integration
│   │   │   ├── ocr_service.py     # OCR.Space pipeline
│   │   │   └── query_service.py   # Rewrite, translate, doubt
│   │   └── main.py                # FastAPI entry point
│   ├── scripts/evaluate.py        # Evaluation script
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx           # Landing page
│   │   │   ├── login/page.tsx
│   │   │   ├── signup/page.tsx
│   │   │   └── (app)/             # Auth-protected routes
│   │   │       ├── dashboard/
│   │   │       ├── ask/
│   │   │       ├── quiz/
│   │   │       ├── summaries/
│   │   │       ├── upload/
│   │   │       ├── evaluate/
│   │   │       ├── voice/
│   │   │       ├── progress/
│   │   │       ├── profile/
│   │   │       └── settings/
│   │   ├── components/
│   │   │   ├── Navbar.tsx
│   │   │   └── Sidebar.tsx
│   │   ├── hooks/useAuth.ts
│   │   └── lib/
│   │       ├── api.ts             # API client
│   │       └── supabase.ts
│   ├── tailwind.config.ts
│   └── package.json
├── supabase/schema.sql            # Database schema
└── README.md
```

---

## Future Scope

- **Offline mode**: Cache chunks and embeddings locally for truly offline Q&A
- **Teacher dashboard**: Let teachers track student progress across a class
- **Collaborative learning**: Students can share questions and answers
- **Adaptive difficulty**: Auto-adjust quiz difficulty based on performance
- **Mobile app**: React Native wrapper for better mobile experience
- **More languages**: Support for all 22 scheduled languages of India
- **Audio responses**: Text-to-speech for answer playback
- **Handwriting OCR**: Support for handwritten notes
