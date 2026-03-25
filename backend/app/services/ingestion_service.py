"""
PDF ingestion pipeline — takes a raw PDF and breaks it down into
chapters and semantically meaningful chunks, ready for retrieval.
"""

import re
import uuid
import time
from app.services.ocr_service import (
    extract_text_from_pdf, is_scanned_pdf, clean_ocr_text,
    ocr_extract_async,
)
from app.services.embedding_service import generate_embeddings
from app.core.supabase_client import get_supabase


def sanitize_text(text: str) -> str:
    """Strip null bytes and other characters PostgreSQL can't handle."""
    return text.replace("\x00", "").replace("\u0000", "")


def _extract_titles_from_footers(text: str) -> dict[int, str]:
    """
    NCERT textbooks print the chapter title as a page footer on every page,
    e.g. 'Chemical Reactions and Equations 7' or '8 Science'.
    By scanning the last line of each page we can recover the real titles.

    Returns {chapter_number: title} mapping.
    """
    from collections import Counter

    pages = re.split(r"--- Page \d+ ---", text)
    footer_counts: Counter = Counter()

    for page_text in pages:
        lines = [l.strip() for l in page_text.strip().split("\n") if l.strip()]
        if not lines:
            continue
        last_line = lines[-1]
        # strip leading/trailing page numbers
        clean = re.sub(r"^\d+\s*", "", last_line)
        clean = re.sub(r"\s*\d+$", "", clean)
        clean = clean.strip()
        # filter out noise: too short, just "Science", or looks like body text
        if (
            clean
            and len(clean) > 3
            and clean != "Science"
            and len(clean) < 60
            and not clean.endswith(".")
            and not clean.endswith(",")
        ):
            footer_counts[clean] += 1

    # titles that appear on 2+ pages are almost certainly real chapter titles
    # (body text fragments are unlikely to repeat as the last line)
    titles = {t for t, c in footer_counts.items() if c >= 2}
    # also include titles that appear once but look like proper titles
    # (Title Case, no lowercase start, reasonable length)
    for t, c in footer_counts.items():
        if c == 1 and len(t) > 5 and t[0].isupper() and not any(ch in t for ch in ".;,()"):
            # check if it's Title Case-ish (most words capitalized)
            words = t.split()
            cap_words = sum(1 for w in words if w[0].isupper() or w.lower() in {"and", "of", "the", "in", "for", "a", "an", "or", "do", "—"})
            if cap_words >= len(words) * 0.6:
                titles.add(t)

    return titles


def _match_title_to_chapter(chapter_content: str, candidate_titles: set[str]) -> str:
    """
    Given a chapter's content and a set of candidate titles extracted from
    page footers, find which title belongs to this chapter by checking
    which title appears most frequently in the chapter's pages.
    """
    from collections import Counter

    if not candidate_titles:
        return ""

    pages = re.split(r"--- Page \d+ ---", chapter_content)
    title_hits: Counter = Counter()

    for page_text in pages:
        lines = [l.strip() for l in page_text.strip().split("\n") if l.strip()]
        if not lines:
            continue
        last_line = lines[-1]
        # check if any candidate title appears in the last line
        for title in candidate_titles:
            if title in last_line:
                title_hits[title] += 1

    if title_hits:
        return title_hits.most_common(1)[0][0]
    return ""


def _title_from_content(text: str) -> str:
    """
    Fallback: derive a chapter title from its opening content
    when footer-based extraction fails.
    """
    lines = text.split("\n")
    candidates = []
    for line in lines:
        line = line.strip()
        if not line or re.match(r"^---\s*Page\s+\d+\s*---$", line):
            continue
        if len(line) < 3 or line.isdigit():
            continue
        candidates.append(line)
        if len(candidates) >= 5:
            break

    if not candidates:
        return "Untitled"

    blob = " ".join(candidates)
    m = re.match(r"(.{10,80}?[.!?])", blob)
    if m:
        title = m.group(1).strip()
    else:
        title = blob[:60].rsplit(" ", 1)[0]

    title = re.sub(r"[\.\s]+$", "", title)
    if title and title[0].islower():
        title = title[0].upper() + title[1:]
    return title if len(title) >= 3 else "Untitled"


def _parse_chapter_number(raw_num: str, trailing: str) -> int:
    """
    Handle Tesseract OCR quirks with two-digit chapter numbers.
    OCR often splits 'CHAPTER 10' as 'CHAPTER 1' with trailing 'O' or '0',
    or 'CHAPTER 15' as 'CHAPTER 1' with trailing '5'.

    The trailing text MUST be short (1-2 chars) to qualify — if it's a word
    or sentence, it's content text, not a split digit.
    """
    num = int(raw_num)
    trailing = trailing.strip() if trailing else ""

    if not trailing:
        return num

    # only consider very short trailing text as a split digit
    # "O" or "5" yes — "onsider the following..." absolutely not
    if len(trailing) > 2:
        return num

    first_char = trailing[0]

    if first_char.isdigit():
        combined = int(f"{raw_num}{first_char}")
        if combined <= 50:
            return combined
    elif first_char == "O":
        # only uppercase 'O' standing alone — not lowercase 'o' in a word
        combined = int(f"{raw_num}0")
        if combined <= 50:
            return combined

    return num


def _detect_with_pattern(text: str, pattern: re.Pattern) -> list[dict]:
    """
    Given a compiled regex that captures (number, trailing) from chapter headings,
    find all chapter boundaries and return raw chapter dicts.
    """
    matches = list(pattern.finditer(text))
    if len(matches) < 2:
        return []

    chapters = []
    for i, match in enumerate(matches):
        start = match.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        chapter_num = _parse_chapter_number(match.group(1), match.group(2))
        content = text[start:end].strip()
        chapters.append({
            "number": chapter_num,
            "title": "",  # filled in later
            "content": content,
        })

    # deduplicate — keep first occurrence of each chapter number
    seen = set()
    unique = []
    for ch in chapters:
        if ch["number"] not in seen:
            seen.add(ch["number"])
            unique.append(ch)
    return unique


def detect_chapters(text: str) -> list[dict]:
    """
    Detect chapter boundaries from OCR-extracted text.

    Title extraction strategy (NCERT-aware):
      1. Extract candidate titles from page footers (NCERT prints chapter
         titles as page footers like 'Chemical Reactions and Equations 7')
      2. Match each chapter to its footer title
      3. Fall back to content-derived title if no footer match

    Handles Tesseract quirks:
    - Two-digit numbers split by space: 'CHAPTER 1 5' → Chapter 15
    - Zero read as 'O': 'CHAPTER 1 O' → Chapter 10
    """
    chapters = []

    # try heading patterns in order of specificity
    patterns = [
        re.compile(r"(?m)^[ \t]*(?:CHAPTER|Chapter|chapter)\s+(\d+)[ \t]*(.*?)[ \t]*$"),
        re.compile(r"(?m)^[ \t]*(?:UNIT|Unit)\s+(\d+)[ \t]*(.*?)[ \t]*$"),
        re.compile(r"(?m)^[ \t]*(?:LESSON|Lesson)\s+(\d+)[ \t]*(.*?)[ \t]*$"),
        re.compile(r"(?m)^[ \t]*(?:MODULE|Module)\s+(\d+)[ \t]*(.*?)[ \t]*$"),
    ]

    for pat in patterns:
        chapters = _detect_with_pattern(text, pat)
        if len(chapters) >= 2:
            break

    if len(chapters) < 2:
        # fallback: split by page markers, group every 10 pages
        pages = re.split(r"--- Page \d+ ---", text)
        chunk_size = 10
        chapters = []
        for i in range(0, len(pages), chunk_size):
            group = pages[i:i + chunk_size]
            content = "\n".join(g.strip() for g in group if g.strip())
            if content:
                chapters.append({
                    "number": (i // chunk_size) + 1,
                    "title": f"Section {(i // chunk_size) + 1}",
                    "content": content,
                })
        return chapters

    # ── Title extraction: footer-based (NCERT) then content fallback ──
    candidate_titles = _extract_titles_from_footers(text)

    for ch in chapters:
        # try footer-based title first
        footer_title = _match_title_to_chapter(ch["content"], candidate_titles)
        if footer_title:
            ch["title"] = footer_title
        else:
            # fall back to content-derived title
            ch["title"] = _title_from_content(ch["content"])

    return chapters


def semantic_chunk(text: str, max_chunk_size: int = 1000, overlap: int = 100) -> list[str]:
    """
    Splits text into semantically meaningful chunks.
    Tries to break at paragraph/sentence boundaries rather than mid-sentence.
    """
    # first split by paragraphs
    paragraphs = re.split(r"\n\s*\n", text)
    chunks = []
    current_chunk = ""

    for para in paragraphs:
        para = para.strip()
        if not para:
            continue

        # if adding this paragraph stays within budget, append it
        if len(current_chunk) + len(para) <= max_chunk_size:
            current_chunk += ("\n\n" + para) if current_chunk else para
        else:
            # current chunk is big enough, save it
            if current_chunk:
                chunks.append(current_chunk.strip())

            # if the paragraph itself is too long, split by sentences
            if len(para) > max_chunk_size:
                sentences = re.split(r"(?<=[.!?])\s+", para)
                current_chunk = ""
                for sentence in sentences:
                    if len(current_chunk) + len(sentence) <= max_chunk_size:
                        current_chunk += (" " + sentence) if current_chunk else sentence
                    else:
                        if current_chunk:
                            chunks.append(current_chunk.strip())
                        current_chunk = sentence
            else:
                # start fresh with overlap from previous chunk
                if chunks and overlap > 0:
                    prev = chunks[-1]
                    overlap_text = prev[-overlap:] if len(prev) > overlap else prev
                    current_chunk = overlap_text + "\n\n" + para
                else:
                    current_chunk = para

    if current_chunk.strip():
        chunks.append(current_chunk.strip())

    return chunks


async def ingest_textbook(pdf_bytes: bytes, title: str, user_id: str) -> dict:
    """
    Full pipeline: PDF → text → chapters → chunks → embeddings → stored in Supabase.
    Returns summary of what was processed.
    """
    start_time = time.time()
    db = get_supabase()

    scanned = is_scanned_pdf(pdf_bytes)

    # step 1: extract text (PyMuPDF first, then OCR if needed)
    raw_text = "" if scanned else extract_text_from_pdf(pdf_bytes)

    if not raw_text.strip():
        # either scanned or garbled — run OCR (Tesseract local → API fallback)
        raw_text = await ocr_extract_async(pdf_bytes)
        raw_text = clean_ocr_text(raw_text)
        scanned = True

    # strip null bytes — PostgreSQL text columns choke on \u0000
    raw_text = sanitize_text(raw_text)

    # step 2: detect chapters
    chapters = detect_chapters(raw_text)

    # step 3: create textbook record
    textbook_id = str(uuid.uuid4())
    db.table("textbooks").insert({
        "id": textbook_id,
        "user_id": user_id,
        "title": title,
        "total_chapters": len(chapters),
        "is_scanned": scanned,
        "raw_text_length": len(raw_text),
    }).execute()

    total_chunks = 0

    for chapter in chapters:
        # save chapter
        chapter_id = str(uuid.uuid4())
        db.table("chapters").insert({
            "id": chapter_id,
            "textbook_id": textbook_id,
            "chapter_number": chapter["number"],
            "title": sanitize_text(chapter["title"]),
            "content": sanitize_text(chapter["content"]),
        }).execute()

        # step 4: chunk the chapter
        chunks = semantic_chunk(chapter["content"])

        if not chunks:
            continue

        # step 5: generate embeddings in batch
        embeddings = generate_embeddings(chunks)

        # step 6: store chunks with embeddings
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

        # batch insert chunks
        db.table("chunks").insert(chunk_records).execute()
        total_chunks += len(chunk_records)

    processing_time = (time.time() - start_time) * 1000

    return {
        "textbook_id": textbook_id,
        "title": title,
        "chapters_found": len(chapters),
        "chunks_created": total_chunks,
        "is_scanned": scanned,
        "processing_time_ms": round(processing_time, 2),
    }
