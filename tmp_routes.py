"""
All API routes — the main interface between frontend and backend.
Organized by feature, all in one file to keep it simple.
"""

import time
import json
import asyncio
import io
import httpx
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends, Header, Request
from fastapi.responses import StreamingResponse
from typing import Optional

from app.models.schemas import (
    AskRequest, AskResponse,
    QuizRequest, QuizResponse,
    SummaryRequest, SummaryResponse,
    EvaluateRequest, EvaluateResponse,
    UploadResponse, ProgressData, StudyProfile,
    StudyPackRequest, DoubtDetectionResponse,
)
from app.services.context_pruning import prune_context, count_tokens
from app.services.llm_service import ask_llm, ask_llm_json, estimate_cost
from app.services.ingestion_service import ingest_textbook
from app.services.query_service import rewrite_query, detect_doubt, translate_query, translate_response
from app.services.gamification_service import award_xp, update_streak, get_progress
from app.core.supabase_client import get_supabase
from app.core.config import get_settings

router = APIRouter()


# ── Helper: extract user_id from auth header ──────────

async def get_current_user(authorization: Optional[str] = Header(None)) -> str:
    """
    In production, this validates the Supabase JWT.
    For now, we accept the user_id from the header for simplicity.
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing authorization header")

    token = authorization.replace("Bearer ", "")

    try:
        db = get_supabase()
        # verify with Supabase
        user = db.auth.get_user(token)
        return user.user.id
    except Exception:
        # fallback: treat the token as user_id directly (dev mode)
        settings = get_settings()
        if settings.environment == "development":
            return token
        raise HTTPException(status_code=401, detail="Invalid token")


# ── Ask / Query (with context pruning) ────────────────

@router.post("/ask", response_model=AskResponse)
async def ask_question(req: AskRequest, user_id: str = Depends(get_current_user)):
    """
    The main question-answering endpoint. This is where the magic happens:
    1. Rewrite the query for better retrieval
    2. Prune context from the textbook
    3. Send pruned context + question to LLM
    4. Track costs and award XP
    """
    start = time.time()
    db = get_supabase()

    # handle multilingual input
    processed_query = req.question
    if req.language != "en":
        processed_query = translate_query(req.question, req.language, "en")

    # rewrite for better retrieval
    rewritten = rewrite_query(processed_query)

    # the core: prune context intelligently
    pruning_result = await prune_context(rewritten, req.textbook_id)

    if not pruning_result["context"]:
        return AskResponse(
            answer="I couldn't find relevant content in the textbook for this question. Try rephrasing or uploading a different textbook.",
            tokens_used=0,
            tokens_saved=0,
        )

    # build the prompt with pruned context
    system_prompt = """You are Vindhyachal, an AI tutor helping students in rural India understand their textbooks.
Be clear, patient, and thorough. Use simple language and real-world analogies when possible.
Break complex topics into digestible steps.
Always reference which chapter/section your answer comes from.
If the context doesn't fully answer the question, say so honestly."""

    user_prompt = f"""Context from textbook:
{pruning_result['context']}

Student's question: {req.question}

Provide a clear, step-by-step explanation. Highlight key concepts.
At the end, suggest 2-3 follow-up questions the student might want to ask."""

    if req.low_bandwidth:
        user_prompt += "\n\nKeep the response concise (under 200 words) for low bandwidth."

    # call Groq
    llm_result = ask_llm(system_prompt, user_prompt)

    answer = llm_result["text"]

    # translate back if needed
    if req.language != "en":
        answer = translate_response(answer, req.language)

    # extract follow-up questions (simple parsing)
    follow_ups = []
    lines = answer.split("\n")
    for line in lines:
        stripped = line.strip()
        if stripped and (stripped.startswith("- ") or stripped.startswith("• ") or (len(stripped) > 5 and stripped.endswith("?"))):
            q = stripped.lstrip("-•").strip()
            if q.endswith("?") and len(q) > 10:
                follow_ups.append(q)
    follow_ups = follow_ups[-3:]  # keep last 3 at most

    # calculate savings
    tokens_used = llm_result["total_tokens"]
    tokens_saved = pruning_result["total_tokens_before"] - pruning_result["total_tokens_after"]
    cost = estimate_cost(llm_result["prompt_tokens"], llm_result["completion_tokens"])
    latency = (time.time() - start) * 1000

    # log the query
    db.table("query_logs").insert({
        "user_id": user_id,
        "textbook_id": req.textbook_id,
        "query": req.question,
        "answer": answer[:2000],
        "tokens_used": tokens_used,
        "tokens_saved": tokens_saved,
        "cost_usd": cost,
        "latency_ms": round(latency, 2),
    }).execute()

    # track costs
    db.table("cost_tracking").insert({
        "user_id": user_id,
        "query": req.question,
        "baseline_tokens": pruning_result["total_tokens_before"],
        "pruned_tokens": pruning_result["total_tokens_after"],
        "cost_saved_usd": estimate_cost(tokens_saved, 0),
        "latency_baseline_ms": latency * 2,  # estimate
        "latency_pruned_ms": latency,
    }).execute()

    # gamification
    award_xp(user_id, "ask_question")
    update_streak(user_id)

    return AskResponse(
        answer=answer,
        sources=pruning_result["sources"],
        tokens_used=tokens_used,
        tokens_saved=tokens_saved,
        cost_usd=round(cost, 8),
        latency_ms=round(latency, 2),
        follow_up_questions=follow_ups,
    )


# ── Quiz Generation ───────────────────────────────────

@router.post("/quiz", response_model=QuizResponse)
async def generate_quiz(req: QuizRequest, user_id: str = Depends(get_current_user)):
    db = get_supabase()

    # get chapter content
    if req.chapter_id:
        ch_resp = db.table("chapters").select("*").eq("id", req.chapter_id).execute()
    else:
        ch_resp = db.table("chapters").select("*").eq("textbook_id", req.textbook_id).limit(3).execute()

    if not ch_resp.data:
        raise HTTPException(status_code=404, detail="No chapters found")

    content = "\n\n".join(ch["content"][:2000] for ch in ch_resp.data)

    system = f"""You are a quiz generator for students. Create exactly {req.num_questions} multiple choice questions.
Difficulty: {req.difficulty}

IMPORTANT: Randomize the position of the correct answer across all questions.
Do NOT always put the correct answer in the same position.
Spread correct answers evenly among positions 0, 1, 2, and 3.

Return a JSON array where each item has:
- "question": the question text
- "options": array of 4 options
- "correct_answer": index (0-3) of the correct option
- "explanation": brief explanation of the correct answer
- "chapter": which chapter/topic this is from"""

    result = ask_llm_json(system, f"Generate quiz from this content:\n{content[:3000]}")

    questions = result["parsed"]
    if isinstance(questions, dict) and "questions" in questions:
        questions = questions["questions"]

    # shuffle options server-side to eliminate any LLM position bias
    import random
    for q in questions:
        if not isinstance(q, dict) or "options" not in q:
            continue
        options = q["options"]
        correct_idx = q.get("correct_answer", 0)
        if not isinstance(correct_idx, int) or correct_idx < 0 or correct_idx >= len(options):
            correct_idx = 0
        correct_text = options[correct_idx]

        random.shuffle(options)
        q["correct_answer"] = options.index(correct_text)

    award_xp(user_id, "complete_quiz")

    return QuizResponse(
        questions=questions[:req.num_questions],
        tokens_used=result["total_tokens"],
    )


# ── Chapter Summaries ─────────────────────────────────

@router.post("/summaries", response_model=SummaryResponse)
async def generate_summaries(req: SummaryRequest, user_id: str = Depends(get_current_user)):
    db = get_supabase()

    if req.chapter_id:
        ch_resp = db.table("chapters").select("*").eq("id", req.chapter_id).execute()
    else:
        ch_resp = db.table("chapters").select("*").eq("textbook_id", req.textbook_id).execute()

    if not ch_resp.data:
        raise HTTPException(status_code=404, detail="No chapters found")

    summaries = []
    total_tokens = 0

    for chapter in ch_resp.data:
        system = """Summarize this chapter concisely. Include:
1. Main topics covered
2. Key concepts and definitions
3. Important formulas/facts
4. How this connects to other topics
Keep it under 300 words."""

        result = ask_llm(system, chapter["content"][:3000])
        total_tokens += result["total_tokens"]

        summaries.append({
            "chapter_id": chapter["id"],
            "chapter_number": chapter["chapter_number"],
            "chapter_title": chapter["title"],
            "summary": result["text"],
        })

    return SummaryResponse(summaries=summaries, tokens_used=total_tokens)


# ── Answer Evaluation ─────────────────────────────────

@router.post("/evaluate", response_model=EvaluateResponse)
async def evaluate_answer(req: EvaluateRequest, user_id: str = Depends(get_current_user)):
    pruning_result = await prune_context(req.question, req.textbook_id)

    system = """You are evaluating a student's answer. Be encouraging but honest.
Return a JSON object with:
- "score": float 0-10
- "feedback": detailed feedback on what they got right/wrong
- "correct_answer": what the correct answer should be
- "areas_to_improve": list of specific areas to study more"""

    user_prompt = f"""Context: {pruning_result['context'][:2000]}

Question: {req.question}
Student's Answer: {req.student_answer}

Evaluate the student's answer."""

    result = ask_llm_json(system, user_prompt)
    parsed = result["parsed"]

    return EvaluateResponse(
        score=parsed.get("score", 0),
        feedback=parsed.get("feedback", ""),
        correct_answer=parsed.get("correct_answer", ""),
        areas_to_improve=parsed.get("areas_to_improve", []),
    )


# ── PDF Upload ────────────────────────────────────────

@router.post("/upload", response_model=UploadResponse)
async def upload_textbook(
    file: UploadFile = File(...),
    title: str = Form("Untitled Textbook"),
    user_id: str = Depends(get_current_user),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    pdf_bytes = await file.read()

    # 50MB limit
    if len(pdf_bytes) > 50 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 50MB)")

    result = await ingest_textbook(pdf_bytes, title, user_id)

    return UploadResponse(**result)


# ── Progress & Gamification ───────────────────────────

@router.get("/progress", response_model=ProgressData)
async def get_user_progress(user_id: str = Depends(get_current_user)):
    return get_progress(user_id)


@router.get("/profile", response_model=StudyProfile)
async def get_user_profile(user_id: str = Depends(get_current_user)):
    db = get_supabase()
    resp = db.table("profiles").select("*").eq("id", user_id).execute()

    if not resp.data:
        raise HTTPException(status_code=404, detail="Profile not found")

    profile = resp.data[0]
    return StudyProfile(
        user_id=user_id,
        preferred_language=profile.get("preferred_language", "en"),
        difficulty_level=profile.get("difficulty_level", "medium"),
        study_goal_minutes=profile.get("study_goal_minutes", 30),
        subjects_of_interest=profile.get("subjects_of_interest", []),
    )


@router.put("/profile")
async def update_profile(profile: StudyProfile, user_id: str = Depends(get_current_user)):
    db = get_supabase()
    db.table("profiles").update({
        "preferred_language": profile.preferred_language,
        "difficulty_level": profile.difficulty_level,
        "study_goal_minutes": profile.study_goal_minutes,
        "subjects_of_interest": profile.subjects_of_interest,
    }).eq("id", user_id).execute()

    return {"status": "updated"}


# ── Doubt Detection ──────────────────────────────────

@router.post("/detect-doubt", response_model=DoubtDetectionResponse)
async def detect_student_doubt(req: AskRequest, user_id: str = Depends(get_current_user)):
    result = detect_doubt(req.question)
    return DoubtDetectionResponse(**result)


# ── Key Concepts ──────────────────────────────────────

@router.get("/concepts/{textbook_id}")
async def get_key_concepts(textbook_id: str, chapter_id: Optional[str] = None, user_id: str = Depends(get_current_user)):
    db = get_supabase()

    if chapter_id:
        ch_resp = db.table("chapters").select("*").eq("id", chapter_id).execute()
    else:
        ch_resp = db.table("chapters").select("*").eq("textbook_id", textbook_id).limit(3).execute()

    if not ch_resp.data:
        raise HTTPException(status_code=404, detail="No chapters found")

    content = "\n\n".join(ch["content"][:2000] for ch in ch_resp.data)

    system = """Extract the most important concepts from this textbook content.
Return a JSON object with:
- "concepts": array of objects with "term", "definition", "importance" (high/medium/low), "chapter"
Keep it focused — only truly important concepts."""

    result = ask_llm_json(system, content[:3000])
    return result["parsed"]


# ── Study Pack Download ──────────────────────────────

@router.post("/study-pack")
async def generate_study_pack(req: StudyPackRequest, user_id: str = Depends(get_current_user)):
    db = get_supabase()

    # get chapters
    if req.chapter_ids:
        ch_resp = db.table("chapters").select("*").eq("textbook_id", req.textbook_id).in_("id", req.chapter_ids).execute()
    else:
        ch_resp = db.table("chapters").select("*").eq("textbook_id", req.textbook_id).execute()

    if not ch_resp.data:
        raise HTTPException(status_code=404, detail="No chapters found")

    pack = {"chapters": []}

    for chapter in ch_resp.data:
        ch_pack = {
            "chapter_number": chapter["chapter_number"],
            "title": chapter["title"],
        }

        content_preview = chapter["content"][:3000]

        if req.include_summaries:
            result = ask_llm(
                "Summarize this chapter in under 200 words. Focus on key takeaways.",
                content_preview,
            )
            ch_pack["summary"] = result["text"]

        if req.include_key_concepts:
            result = ask_llm_json(
                'Extract key concepts as JSON: {"concepts": [{"term": "...", "definition": "..."}]}',
                content_preview,
            )
            ch_pack["key_concepts"] = result["parsed"].get("concepts", [])

        if req.include_quiz:
            result = ask_llm_json(
                'Generate 3 quiz questions as JSON array. Randomize which option index (0-3) is correct for each question. Format: [{"question": "...", "options": ["A","B","C","D"], "correct_answer": <0-3>, "explanation": "..."}]',
                content_preview,
            )
            quiz_qs = result["parsed"] if isinstance(result["parsed"], list) else result["parsed"].get("questions", [])
            import random
            for q in quiz_qs:
                if isinstance(q, dict) and "options" in q:
                    opts = q["options"]
                    ci = q.get("correct_answer", 0)
                    if isinstance(ci, int) and 0 <= ci < len(opts):
                        ct = opts[ci]
                        random.shuffle(opts)
                        q["correct_answer"] = opts.index(ct)
            ch_pack["quiz"] = quiz_qs

        pack["chapters"].append(ch_pack)

    return pack


# ── Textbooks list ────────────────────────────────────

@router.get("/textbooks")
async def list_textbooks(user_id: str = Depends(get_current_user)):
    db = get_supabase()
    resp = db.table("textbooks").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
    return resp.data


# ── Cost analytics ────────────────────────────────────

@router.get("/analytics/costs")
async def get_cost_analytics(user_id: str = Depends(get_current_user)):
    db = get_supabase()
    resp = db.table("cost_tracking").select("*").eq("user_id", user_id).order("created_at", desc=True).limit(100).execute()

    if not resp.data:
        return {"total_saved": 0, "avg_reduction": 0, "entries": []}

    total_baseline = sum(e["baseline_tokens"] for e in resp.data)
    total_pruned = sum(e["pruned_tokens"] for e in resp.data)
    total_saved = sum(e["cost_saved_usd"] for e in resp.data)

    return {
        "total_queries": len(resp.data),
        "total_baseline_tokens": total_baseline,
        "total_pruned_tokens": total_pruned,
        "total_cost_saved_usd": round(float(total_saved), 6),
        "avg_token_reduction_pct": round((1 - total_pruned / max(total_baseline, 1)) * 100, 1),
        "entries": resp.data[:20],
    }


# ── Delete Textbook ───────────────────────────────────

@router.delete("/textbooks/{textbook_id}")
async def delete_textbook(textbook_id: str, user_id: str = Depends(get_current_user)):
    db = get_supabase()

    # verify ownership
    resp = db.table("textbooks").select("id").eq("id", textbook_id).eq("user_id", user_id).execute()
    if not resp.data:
        raise HTTPException(status_code=404, detail="Textbook not found")

    # delete in order: chunks → chapters → textbook
    db.table("chunks").delete().eq("textbook_id", textbook_id).execute()
    db.table("chapters").delete().eq("textbook_id", textbook_id).execute()
    db.table("textbooks").delete().eq("id", textbook_id).execute()

    return {"status": "deleted", "textbook_id": textbook_id}


# ── Chapters list ─────────────────────────────────────

@router.get("/textbooks/{textbook_id}/chapters")
async def get_chapters(textbook_id: str, user_id: str = Depends(get_current_user)):
    db = get_supabase()
    resp = (
        db.table("chapters")
        .select("id, textbook_id, chapter_number, title, created_at")
        .eq("textbook_id", textbook_id)
        .order("chapter_number")
        .execute()
    )
    return resp.data


# ── Chapter content ───────────────────────────────────

@router.get("/chapters/{chapter_id}")
async def get_chapter_content(chapter_id: str, user_id: str = Depends(get_current_user)):
    db = get_supabase()
    resp = db.table("chapters").select("*").eq("id", chapter_id).execute()
    if not resp.data:
        raise HTTPException(status_code=404, detail="Chapter not found")
    return resp.data[0]


# ── Study Planner ─────────────────────────────────────

@router.post("/study-plan")
async def generate_study_plan(
    data: dict,
    user_id: str = Depends(get_current_user),
):
    db = get_supabase()
    textbook_id = data.get("textbook_id", "")
    num_days = data.get("num_days", 7)
    focus_chapter_ids = data.get("chapter_ids", [])

    if focus_chapter_ids:
        ch_resp = (
            db.table("chapters")
            .select("chapter_number, title, content")
            .eq("textbook_id", textbook_id)
            .in_("id", focus_chapter_ids)
            .order("chapter_number")
            .execute()
        )
    else:
        ch_resp = (
            db.table("chapters")
            .select("chapter_number, title, content")
            .eq("textbook_id", textbook_id)
            .order("chapter_number")
            .execute()
        )

    if not ch_resp.data:
        raise HTTPException(status_code=404, detail="No chapters found")

    chapters_summary = "\n".join(
        f"Chapter {ch['chapter_number']}: {ch['title']} ({len(ch['content'])} chars)"
        for ch in ch_resp.data
    )

    system = f"""You are a study planner for students. Create a {num_days}-day study plan.

Return a JSON object with:
- "plan": array of objects, each with:
  - "day": day number (1-{num_days})
  - "title": day title
  - "chapters": array of chapter numbers to cover
  - "topics": array of specific topics to focus on
  - "activities": array of activities (read, practice, quiz, revise)
  - "duration_minutes": estimated time in minutes
  - "tips": one helpful tip for the day
- "overview": a brief 2-3 sentence overview of the study strategy"""

    result = ask_llm_json(system, f"Chapters available:\n{chapters_summary}")
    return result["parsed"]


# ── SSE Upload (real-time progress) ───────────────────

@router.post("/upload/stream")
async def upload_textbook_stream(
    file: UploadFile = File(...),
    title: str = Form("Untitled Textbook"),
    user_id: str = Depends(get_current_user),
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    pdf_bytes = await file.read()

    if len(pdf_bytes) > 50 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 50MB)")

    async def progress_stream():
        import uuid
        from app.services.ocr_service import extract_text_from_pdf, is_scanned_pdf, clean_ocr_text
        from app.services.embedding_service import generate_embeddings
        from app.services.ingestion_service import detect_chapters, semantic_chunk, sanitize_text

        db = get_supabase()
        start_time = time.time()

        yield f"data: {json.dumps({'step': 'detecting', 'message': 'Analyzing PDF type...'})}\n\n"
        await asyncio.sleep(0)

        scanned = is_scanned_pdf(pdf_bytes)
        pdf_type = "Scanned (OCR)" if scanned else "Digital"
        yield f"data: {json.dumps({'step': 'detected', 'message': f'PDF type: {pdf_type}'})}\n\n"
        await asyncio.sleep(0)

        yield f"data: {json.dumps({'step': 'extracting', 'message': 'Extracting text from PDF...'})}\n\n"
        await asyncio.sleep(0)

        need_ocr = scanned
        raw_text = ""
        if not scanned:
            raw_text = extract_text_from_pdf(pdf_bytes)
            if not raw_text.strip():
                need_ocr = True
                yield f"data: {json.dumps({'step': 'ocr_fallback', 'message': 'Text appears garbled, falling back to OCR...'})}\n\n"
                await asyncio.sleep(0)

        if need_ocr:
            import fitz as _fitz
            from app.services.ocr_service import HAS_TESSERACT

            doc = _fitz.open(stream=pdf_bytes, filetype="pdf")
            total_pages = len(doc)
            all_text = []

            if HAS_TESSERACT:
                import pytesseract as _tess
                from PIL import Image as _Img

                yield f"data: {json.dumps({'step': 'ocr_start', 'message': f'OCR processing {total_pages} pages (Tesseract)...'})}\n\n"
                await asyncio.sleep(0)

                zoom = 300 / 72
                matrix = _fitz.Matrix(zoom, zoom)
                for i, page in enumerate(doc):
                    try:
                        pix = page.get_pixmap(matrix=matrix)
                        img = _Img.open(io.BytesIO(pix.tobytes("png")))
                        text = _tess.image_to_string(img, lang="eng")
                        if text.strip():
                            all_text.append(f"\n--- Page {i + 1} ---\n{text}")
                    except Exception:
                        pass
                    yield f"data: {json.dumps({'step': 'ocr_page', 'message': f'OCR page {i + 1}/{total_pages}', 'current': i + 1, 'total': total_pages})}\n\n"
                    await asyncio.sleep(0)
            else:
                # fallback to OCR.Space API page-by-page
                import base64 as _b64
                yield f"data: {json.dumps({'step': 'ocr_start', 'message': f'OCR processing {total_pages} pages (API)...'})}\n\n"
                await asyncio.sleep(0)
                settings = get_settings()
                async with httpx.AsyncClient(timeout=120.0) as ocr_client:
                    for i in range(total_pages):
                        try:
                            single = _fitz.open()
                            single.insert_pdf(doc, from_page=i, to_page=i)
                            page_bytes_single = single.tobytes()
                            single.close()
                            b64 = _b64.b64encode(page_bytes_single).decode("utf-8")
                            resp = await ocr_client.post(
                                "https://api.ocr.space/parse/image",
                                data={
                                    "base64Image": f"data:application/pdf;base64,{b64}",
                                    "apikey": settings.ocr_space_api_key,
                                    "language": "eng",
                                    "isTable": "true",
                                    "OCREngine": "2",
                                    "isOverlayRequired": "false",
                                },
                            )
                            result = resp.json()
                            if isinstance(result, dict) and not result.get("IsErroredOnProcessing"):
                                for pr in result.get("ParsedResults", []):
                                    text = pr.get("ParsedText", "")
                                    if text.strip():
                                        all_text.append(f"\n--- Page {i + 1} ---\n{text}")
                        except Exception:
                            pass
                        yield f"data: {json.dumps({'step': 'ocr_page', 'message': f'OCR page {i + 1}/{total_pages}', 'current': i + 1, 'total': total_pages})}\n\n"
                        await asyncio.sleep(0)
                        if i < total_pages - 1:
                            await asyncio.sleep(1.1)

            doc.close()
            raw_text = clean_ocr_text("\n".join(all_text))
            scanned = True

        raw_text = sanitize_text(raw_text)
        text_len = len(raw_text)
        yield f"data: {json.dumps({'step': 'extracted', 'message': f'Extracted {text_len:,} characters', 'text_length': text_len})}\n\n"
        await asyncio.sleep(0)

        yield f"data: {json.dumps({'step': 'chapters', 'message': 'Detecting chapters...'})}\n\n"
        await asyncio.sleep(0)

        chapters = detect_chapters(raw_text)
        yield f"data: {json.dumps({'step': 'chapters_done', 'message': f'Found {len(chapters)} chapters', 'chapters_found': len(chapters)})}\n\n"
        await asyncio.sleep(0)

        textbook_id = str(uuid.uuid4())
        db.table("textbooks").insert({
            "id": textbook_id,
            "user_id": user_id,
            "title": title,
            "total_chapters": len(chapters),
            "is_scanned": scanned,
            "raw_text_length": text_len,
        }).execute()

        total_chunks = 0

        for idx, chapter in enumerate(chapters):
            ch_title = sanitize_text(chapter["title"])
            yield f"data: {json.dumps({'step': 'processing_chapter', 'message': f'Processing chapter {idx+1}/{len(chapters)}: {ch_title}', 'current_chapter': idx+1, 'total_chapters': len(chapters)})}\n\n"
            await asyncio.sleep(0)

            chapter_id = str(uuid.uuid4())
            db.table("chapters").insert({
                "id": chapter_id,
                "textbook_id": textbook_id,
                "chapter_number": chapter["number"],
                "title": ch_title,
                "content": sanitize_text(chapter["content"]),
            }).execute()

            chunks = semantic_chunk(chapter["content"])
            if not chunks:
                continue

            yield f"data: {json.dumps({'step': 'embedding', 'message': f'Generating embeddings for {len(chunks)} chunks...', 'chunks_in_chapter': len(chunks)})}\n\n"
            await asyncio.sleep(0)

            embeddings = generate_embeddings(chunks)

            chunk_records = []
            for i, (chunk_text, embedding) in enumerate(zip(chunks, embeddings)):
                chunk_records.append({
                    "id": str(uuid.uuid4()),
                    "chapter_id": chapter_id,
                    "textbook_id": textbook_id,
                    "content": sanitize_text(chunk_text),
                    "chunk_index": i,
                    "embedding": embedding,
                })

            db.table("chunks").insert(chunk_records).execute()
            total_chunks += len(chunk_records)

            yield f"data: {json.dumps({'step': 'chapter_done', 'message': f'Chapter {idx+1} done — {len(chunk_records)} chunks stored', 'total_chunks_so_far': total_chunks})}\n\n"
            await asyncio.sleep(0)

        processing_time = (time.time() - start_time) * 1000

        yield f"data: {json.dumps({'step': 'complete', 'message': 'Upload complete!', 'textbook_id': textbook_id, 'title': title, 'chapters_found': len(chapters), 'chunks_created': total_chunks, 'is_scanned': scanned, 'processing_time_ms': round(processing_time, 2)})}\n\n"

    return StreamingResponse(
        progress_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


# ── Health check ──────────────────────────────────────

@router.get("/health")
async def health_check():
    return {"status": "healthy", "service": "vindhyachal"}
