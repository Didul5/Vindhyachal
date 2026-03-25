"""
Groq LLM service — handles all interactions with the Groq API.
We use their blazing-fast inference for the OSS models.
"""

import time
import json
from groq import Groq
from app.core.config import get_settings

_groq_client: Groq | None = None


def get_groq() -> Groq:
    global _groq_client
    if _groq_client is None:
        settings = get_settings()
        _groq_client = Groq(api_key=settings.groq_api_key)
    return _groq_client


def ask_llm(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.3,
    max_tokens: int = 1500,
) -> dict:
    """
    Core LLM call. Returns the response text along with token usage info.
    """
    settings = get_settings()
    client = get_groq()

    start = time.time()

    completion = client.chat.completions.create(
        model=settings.groq_model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        temperature=temperature,
        max_tokens=max_tokens,
    )

    latency_ms = (time.time() - start) * 1000

    usage = completion.usage
    return {
        "text": completion.choices[0].message.content,
        "prompt_tokens": usage.prompt_tokens,
        "completion_tokens": usage.completion_tokens,
        "total_tokens": usage.total_tokens,
        "latency_ms": round(latency_ms, 2),
    }


def ask_llm_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.3,
    max_tokens: int = 2000,
) -> dict:
    """
    Same as ask_llm but instructs the model to return valid JSON.
    Parses the response automatically.
    """
    system_prompt += "\n\nIMPORTANT: Respond ONLY with valid JSON. No markdown, no explanation."

    result = ask_llm(system_prompt, user_prompt, temperature, max_tokens)

    # try to parse the JSON from the response
    text = result["text"].strip()
    # handle markdown code blocks if the model wraps it anyway
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text[3:]
        text = text.rsplit("```", 1)[0]

    parsed = json.loads(text)
    result["parsed"] = parsed
    return result


# cost per token for Groq (as of early 2025, very cheap)
GROQ_COST_PER_INPUT_TOKEN = 0.00000059   # ~$0.59 per 1M tokens
GROQ_COST_PER_OUTPUT_TOKEN = 0.00000079  # ~$0.79 per 1M tokens


def estimate_cost(prompt_tokens: int, completion_tokens: int) -> float:
    """Returns estimated cost in USD."""
    return (
        prompt_tokens * GROQ_COST_PER_INPUT_TOKEN
        + completion_tokens * GROQ_COST_PER_OUTPUT_TOKEN
    )
