"""
Text-extraction pipeline for PDFs.

Strategy (three levels of fallback):
  1. PyMuPDF (fitz) direct text extraction — fast, handles most custom fonts.
  2. PyMuPDF renders pages to images → Tesseract OCR — local, no API limits.
  3. If Tesseract is not installed, falls back to OCR.Space API (best-effort).

Why not PyPDF2?  NCERT and many Indian-textbook PDFs use custom CID font
encodings that PyPDF2 maps to wrong Unicode codepoints (garbled symbols).
MuPDF's font handling is far more robust.
"""

import re
import io
import logging
from pathlib import Path

import fitz  # PyMuPDF

logger = logging.getLogger(__name__)

# ── Optional dependencies (graceful degradation) ─────────────

try:
    import pytesseract
    from PIL import Image

    # Auto-detect Tesseract on Windows
    _win_tesseract = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
    if _win_tesseract.exists():
        pytesseract.pytesseract.tesseract_cmd = str(_win_tesseract)

    HAS_TESSERACT = True
    # quick sanity check
    try:
        pytesseract.get_tesseract_version()
    except Exception:
        HAS_TESSERACT = False
except ImportError:
    HAS_TESSERACT = False

logger.info("Tesseract available: %s", HAS_TESSERACT)


# ── Helpers ───────────────────────────────────────────────────

def is_scanned_pdf(pdf_bytes: bytes) -> bool:
    """
    Heuristic: if a PDF page has very little extractable text,
    it's probably scanned.  Check the first 3 pages.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    pages_to_check = min(3, len(doc))
    total_text = ""

    for i in range(pages_to_check):
        total_text += doc[i].get_text() or ""

    doc.close()
    avg_chars = len(total_text.strip()) / max(pages_to_check, 1)
    return avg_chars < 50


def is_garbled_text(text: str) -> bool:
    """
    Detect garbled Unicode from custom-font PDFs (common in NCERT books).
    Normal English text is 90 %+ readable ASCII; garbled text drops below 40 %.
    """
    if not text or len(text.strip()) < 100:
        return True

    sample = text[:2000]
    total = len(sample)

    # readable = ASCII alphanumerics + common punctuation + whitespace
    readable = sum(
        1 for c in sample
        if c.isascii() and (c.isalnum() or c in ' .,;:!?()-/\n\t\'"')
    )
    readable_ratio = readable / max(total, 1)
    if readable_ratio < 0.4:
        return True

    # many Dingbats / Symbols / Box Drawing chars = garbled
    special = sum(1 for c in sample if ord(c) > 0x2000 and not c.isalpha())
    if special / max(total, 1) > 0.15:
        return True

    return False


# ── Level 1: PyMuPDF direct text extraction ───────────────────

def extract_via_pymupdf(pdf_bytes: bytes) -> str:
    """Fast direct text extraction using MuPDF engine."""
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    parts = []

    for i, page in enumerate(doc):
        text = page.get_text() or ""
        if text.strip():
            parts.append(f"\n--- Page {i + 1} ---\n{text}")

    doc.close()
    return "\n".join(parts)


# ── Level 2: PyMuPDF render → Tesseract OCR ──────────────────

def ocr_via_tesseract(pdf_bytes: bytes, dpi: int = 300) -> str:
    """
    Render each page to an image with PyMuPDF, then OCR with Tesseract.
    Fully local — no API calls, no size/rate limits.
    """
    if not HAS_TESSERACT:
        raise RuntimeError("Tesseract is not installed")

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    parts = []
    zoom = dpi / 72  # default PDF resolution is 72 dpi
    matrix = fitz.Matrix(zoom, zoom)

    for i, page in enumerate(doc):
        pix = page.get_pixmap(matrix=matrix)
        img = Image.open(io.BytesIO(pix.tobytes("png")))
        text = pytesseract.image_to_string(img, lang="eng")
        if text.strip():
            parts.append(f"\n--- Page {i + 1} ---\n{text}")

    doc.close()
    return "\n".join(parts)


# ── Level 3: OCR.Space API fallback ──────────────────────────

async def ocr_via_api(pdf_bytes: bytes) -> str:
    """
    Last resort — OCR.Space API, page-by-page to stay under 1 MB limit.
    Only used if Tesseract is not installed locally.
    """
    import base64
    import asyncio
    import httpx
    from app.core.config import get_settings

    settings = get_settings()
    if not settings.ocr_space_api_key:
        raise RuntimeError("No OCR method available: Tesseract not installed and OCR_SPACE_API_KEY not set")

    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    all_text = []

    async with httpx.AsyncClient(timeout=120.0) as client:
        for i in range(len(doc)):
            # write single page to bytes
            single = fitz.open()
            single.insert_pdf(doc, from_page=i, to_page=i)
            page_bytes = single.tobytes()
            single.close()

            try:
                b64 = base64.b64encode(page_bytes).decode("utf-8")
                resp = await client.post(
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
            except Exception as exc:
                logger.warning("OCR.Space failed on page %d: %s", i + 1, exc)
                continue

            # rate-limit delay for free tier
            if i < len(doc) - 1:
                await asyncio.sleep(1.1)

    doc.close()
    return "\n".join(all_text)


# ── Public API ────────────────────────────────────────────────

def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """
    Main entry point.  Tries PyMuPDF text extraction first.
    Returns empty string if text is garbled (caller should invoke OCR).
    """
    text = extract_via_pymupdf(pdf_bytes)
    if is_garbled_text(text):
        return ""
    return text


def ocr_extract(pdf_bytes: bytes) -> str:
    """
    Synchronous OCR via Tesseract (preferred).
    Raises RuntimeError if Tesseract is not available.
    """
    return ocr_via_tesseract(pdf_bytes)


async def ocr_extract_async(pdf_bytes: bytes) -> str:
    """
    Async OCR — tries Tesseract first, falls back to OCR.Space API.
    """
    if HAS_TESSERACT:
        return ocr_via_tesseract(pdf_bytes)
    return await ocr_via_api(pdf_bytes)


def clean_ocr_text(text: str) -> str:
    """Post-processing to clean up common OCR artifacts."""
    text = re.sub(r"  +", " ", text)
    text = re.sub(r"(?<=[a-z,])\n(?=[a-z])", " ", text)
    text = re.sub(r"\s+([.,;:!?])", r"\1", text)
    return text.strip()
