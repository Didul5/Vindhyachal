"""
Query processing — rewriting, doubt detection, and multilingual support.
"""

from app.services.llm_service import ask_llm, ask_llm_json


def rewrite_query(original_query: str, language: str = "en") -> str:
    """
    Rewrites a vague or poorly formed student query into something
    the retrieval pipeline can work with better.
    """
    system = """You are a query rewriter for an educational search system.
Your job is to take a student's question and rewrite it to be clearer and more specific,
while preserving the original intent. Keep it concise — one clear question.
If the query is already clear, return it unchanged.
Return ONLY the rewritten query, nothing else."""

    result = ask_llm(system, f"Original query: {original_query}", temperature=0.1, max_tokens=100)
    return result["text"].strip()


def detect_doubt(query: str) -> dict:
    """
    Figures out if a student's message is expressing confusion/doubt,
    and if so, what topics they're struggling with.
    """
    system = """You are analyzing a student's message to detect if they're expressing doubt or confusion.
Return a JSON object with:
- "is_doubt": boolean
- "confidence": float between 0 and 1
- "suggested_topics": list of topic strings they might need help with
- "rewritten_query": a clearer version of their question if it's a doubt"""

    result = ask_llm_json(system, f"Student message: {query}", temperature=0.1)
    return result["parsed"]


def translate_query(query: str, source_lang: str, target_lang: str = "en") -> str:
    """Translate a query for processing. We always process in English internally."""
    if source_lang == target_lang:
        return query

    system = f"Translate the following text from {source_lang} to {target_lang}. Return ONLY the translation."
    result = ask_llm(system, query, temperature=0.1, max_tokens=200)
    return result["text"].strip()


def translate_response(response: str, target_lang: str, source_lang: str = "en") -> str:
    """Translate the response back to the student's language."""
    if source_lang == target_lang:
        return response

    system = f"Translate the following educational content from {source_lang} to {target_lang}. Maintain formatting and accuracy. Return ONLY the translation."
    result = ask_llm(system, response, temperature=0.1, max_tokens=2000)
    return result["text"].strip()
