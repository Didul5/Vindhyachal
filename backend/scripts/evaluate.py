"""
Evaluation script — measures how much context pruning saves.
Run this after ingesting at least one textbook to see the difference.

Usage:
    python -m scripts.evaluate
"""

import sys
import os
import json
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import get_settings
from app.core.supabase_client import get_supabase
from app.services.context_pruning import prune_context, count_tokens
from app.services.llm_service import ask_llm, estimate_cost
import asyncio


SAMPLE_QUESTIONS = [
    "What is photosynthesis?",
    "Explain Newton's second law of motion",
    "What causes rainfall?",
    "How does the human heart work?",
    "What is the difference between mitosis and meiosis?",
]


async def evaluate_textbook(textbook_id: str):
    db = get_supabase()
    settings = get_settings()

    # get full textbook content for baseline comparison
    chapters = db.table("chapters").select("content").eq("textbook_id", textbook_id).execute()
    full_text = " ".join(ch["content"] for ch in chapters.data)
    full_tokens = count_tokens(full_text)

    print(f"\n{'='*60}")
    print(f"VINDHYACHAL EVALUATION REPORT")
    print(f"{'='*60}")
    print(f"Full textbook tokens: {full_tokens:,}")
    print(f"Token budget: {settings.max_token_budget:,}")
    print(f"{'='*60}\n")

    total_baseline_tokens = 0
    total_pruned_tokens = 0
    total_baseline_cost = 0.0
    total_pruned_cost = 0.0
    total_baseline_latency = 0.0
    total_pruned_latency = 0.0

    results = []

    for q in SAMPLE_QUESTIONS:
        print(f"Question: {q}")
        print("-" * 40)

        # baseline: full textbook context
        baseline_tokens = full_tokens + count_tokens(q) + 200  # overhead
        baseline_cost = estimate_cost(baseline_tokens, 500)

        # pruned version
        start = time.time()
        pruning = await prune_context(q, textbook_id)
        pruned_latency = (time.time() - start) * 1000

        pruned_tokens = pruning["total_tokens_after"] + count_tokens(q) + 200
        pruned_cost = estimate_cost(pruned_tokens, 500)

        # estimate baseline latency (proportional to tokens)
        baseline_latency = pruned_latency * (baseline_tokens / max(pruned_tokens, 1))

        savings_pct = (1 - pruned_tokens / max(baseline_tokens, 1)) * 100
        cost_savings = baseline_cost - pruned_cost

        result = {
            "question": q,
            "baseline_tokens": baseline_tokens,
            "pruned_tokens": pruned_tokens,
            "token_reduction_pct": round(savings_pct, 1),
            "baseline_cost_usd": round(baseline_cost, 8),
            "pruned_cost_usd": round(pruned_cost, 8),
            "cost_savings_usd": round(cost_savings, 8),
            "baseline_latency_ms": round(baseline_latency, 2),
            "pruned_latency_ms": round(pruned_latency, 2),
            "chunks_used": pruning["chunks_retrieved"],
        }
        results.append(result)

        total_baseline_tokens += baseline_tokens
        total_pruned_tokens += pruned_tokens
        total_baseline_cost += baseline_cost
        total_pruned_cost += pruned_cost
        total_baseline_latency += baseline_latency
        total_pruned_latency += pruned_latency

        print(f"  Baseline: {baseline_tokens:,} tokens | ${baseline_cost:.6f}")
        print(f"  Pruned:   {pruned_tokens:,} tokens | ${pruned_cost:.6f}")
        print(f"  Saved:    {savings_pct:.1f}% tokens | ${cost_savings:.6f}")
        print(f"  Latency:  {baseline_latency:.0f}ms → {pruned_latency:.0f}ms")
        print(f"  Chunks:   {pruning['chunks_retrieved']}")
        print()

    # summary
    print(f"\n{'='*60}")
    print(f"SUMMARY")
    print(f"{'='*60}")
    print(f"Total baseline tokens:  {total_baseline_tokens:,}")
    print(f"Total pruned tokens:    {total_pruned_tokens:,}")
    print(f"Avg token reduction:    {(1 - total_pruned_tokens/max(total_baseline_tokens,1))*100:.1f}%")
    print(f"Total baseline cost:    ${total_baseline_cost:.6f}")
    print(f"Total pruned cost:      ${total_pruned_cost:.6f}")
    print(f"Total cost saved:       ${total_baseline_cost - total_pruned_cost:.6f}")
    print(f"Avg baseline latency:   {total_baseline_latency/len(SAMPLE_QUESTIONS):.0f}ms")
    print(f"Avg pruned latency:     {total_pruned_latency/len(SAMPLE_QUESTIONS):.0f}ms")
    print(f"{'='*60}\n")

    # save report
    report = {
        "textbook_id": textbook_id,
        "full_textbook_tokens": full_tokens,
        "questions": results,
        "summary": {
            "total_baseline_tokens": total_baseline_tokens,
            "total_pruned_tokens": total_pruned_tokens,
            "avg_token_reduction_pct": round((1 - total_pruned_tokens/max(total_baseline_tokens,1))*100, 1),
            "total_cost_saved_usd": round(total_baseline_cost - total_pruned_cost, 6),
        },
    }

    with open("evaluation_report.json", "w") as f:
        json.dump(report, f, indent=2)
    print("Report saved to evaluation_report.json")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python -m scripts.evaluate <textbook_id>")
        print("  First upload a textbook via the API, then pass its ID here.")
        sys.exit(1)

    asyncio.run(evaluate_textbook(sys.argv[1]))
