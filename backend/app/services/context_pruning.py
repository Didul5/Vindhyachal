"""
Context Pruning Engine — the heart of Vindhyachal.

This is where we save tokens (and money) without losing answer quality.
Instead of dumping an entire textbook into the LLM, we intelligently
select only what's relevant.

Pipeline:
1. Embed the query
2. Two-stage retrieval: chapters first, then chunks within top chapters
3. Rank by semantic similarity
4. Apply keyword boosting
5. Remove redundancy via MMR (Maximal Marginal Relevance)
6. Enforce token budget
7. Safety fallback: expand if we pruned too aggressively
"""

import re
import json
import tiktoken
import numpy as np
from app.services.embedding_service import (
    generate_embedding,
    batch_cosine_similarity,
    cosine_similarity,
)
from app.core.config import get_settings
from app.core.supabase_client import get_supabase


def parse_embedding(embedding) -> list[float]:
    """Supabase pgvector returns embeddings as strings — parse them."""
    if isinstance(embedding, list):
        return embedding
    if isinstance(embedding, str):
        # pgvector format: "[0.1,0.2,...]"
        return json.loads(embedding)
    return list(embedding)


def count_tokens(text: str) -> int:
    """Count tokens using tiktoken (cl100k_base works well as a proxy)."""
    enc = tiktoken.get_encoding("cl100k_base")
    return len(enc.encode(text))


def extract_keywords(query: str) -> list[str]:
    """Pull out meaningful keywords from the query for boosting."""
    # remove common stop words
    stop_words = {
        "what", "is", "the", "a", "an", "how", "does", "do", "can", "you",
        "explain", "tell", "me", "about", "please", "in", "of", "and", "or",
        "to", "for", "with", "this", "that", "are", "was", "were", "be",
        "have", "has", "had", "will", "would", "could", "should", "may",
        "might", "from", "by", "at", "on", "it", "its", "which", "who",
        "why", "when", "where",
    }

    words = re.findall(r"\b[a-zA-Z]{3,}\b", query.lower())
    return [w for w in words if w not in stop_words]


def keyword_boost(chunk_text: str, keywords: list[str], boost: float = 0.1) -> float:
    """Give a small similarity boost if the chunk contains query keywords."""
    text_lower = chunk_text.lower()
    matches = sum(1 for kw in keywords if kw in text_lower)
    return min(matches * boost, 0.3)  # cap at 0.3 so it doesn't overwhelm embeddings


def mmr_rerank(
    query_embedding: list[float],
    chunks: list[dict],
    lambda_param: float = 0.7,
    top_k: int = 8,
) -> list[dict]:
    """
    Maximal Marginal Relevance — balances relevance with diversity.
    Avoids selecting chunks that say the same thing.

    lambda=1.0 → pure relevance (no diversity)
    lambda=0.0 → pure diversity (no relevance)
    We default to 0.7 — mostly relevant, slightly diverse.
    """
    if len(chunks) <= top_k:
        return chunks

    selected = []
    remaining = list(range(len(chunks)))

    # first pick: highest similarity to query
    similarities = [c["similarity"] for c in chunks]
    best_idx = int(np.argmax(similarities))
    selected.append(best_idx)
    remaining.remove(best_idx)

    embeddings = [c["embedding"] for c in chunks]

    while len(selected) < top_k and remaining:
        best_score = -float("inf")
        best_candidate = -1

        for idx in remaining:
            # relevance to query
            relevance = chunks[idx]["similarity"]

            # max similarity to already selected chunks (redundancy penalty)
            max_redundancy = max(
                cosine_similarity(embeddings[idx], embeddings[s])
                for s in selected
            )

            # MMR score
            score = lambda_param * relevance - (1 - lambda_param) * max_redundancy

            if score > best_score:
                best_score = score
                best_candidate = idx

        if best_candidate >= 0:
            selected.append(best_candidate)
            remaining.remove(best_candidate)

    return [chunks[i] for i in selected]


def enforce_token_budget(chunks: list[dict], max_tokens: int) -> list[dict]:
    """
    Keep adding chunks (already ranked by importance) until we hit the budget.
    """
    result = []
    running_total = 0

    for chunk in chunks:
        chunk_tokens = count_tokens(chunk["content"])
        if running_total + chunk_tokens <= max_tokens:
            result.append(chunk)
            running_total += chunk_tokens
        else:
            break

    return result


async def prune_context(query: str, textbook_id: str) -> dict:
    """
    The full context pruning pipeline. Returns the pruned context
    along with metadata about what was kept/removed.
    """
    settings = get_settings()
    db = get_supabase()

    # step 1: embed the query
    query_embedding = generate_embedding(query)
    keywords = extract_keywords(query)

    # step 2a: retrieve all chapters for this textbook
    chapters_resp = db.table("chapters").select("*").eq("textbook_id", textbook_id).execute()
    chapters = chapters_resp.data

    if not chapters:
        return {
            "context": "",
            "sources": [],
            "total_tokens_before": 0,
            "total_tokens_after": 0,
            "chunks_retrieved": 0,
        }

    # step 2b: get chapter-level embeddings (average of their chunks)
    chapter_scores = []
    for ch in chapters:
        chunks_resp = (
            db.table("chunks")
            .select("embedding")
            .eq("chapter_id", ch["id"])
            .execute()
        )

        if not chunks_resp.data:
            chapter_scores.append({"chapter": ch, "score": 0.0})
            continue

        # average embedding for the chapter
        ch_embeddings = [parse_embedding(c["embedding"]) for c in chunks_resp.data]
        avg_embedding = np.mean(ch_embeddings, axis=0).tolist()
        score = cosine_similarity(query_embedding, avg_embedding)
        chapter_scores.append({"chapter": ch, "score": score})

    # sort by relevance, keep top chapters
    chapter_scores.sort(key=lambda x: x["score"], reverse=True)
    top_chapters = chapter_scores[:settings.top_k_chapters]

    # step 3: retrieve chunks from top chapters
    all_chunks = []
    for ch_entry in top_chapters:
        ch = ch_entry["chapter"]
        chunks_resp = (
            db.table("chunks")
            .select("*")
            .eq("chapter_id", ch["id"])
            .execute()
        )

        for chunk in chunks_resp.data:
            chunk_emb = parse_embedding(chunk["embedding"])
            sim = cosine_similarity(query_embedding, chunk_emb)
            boost = keyword_boost(chunk["content"], keywords)
            all_chunks.append({
                **chunk,
                "embedding": chunk_emb,
                "similarity": sim + boost,
                "chapter_title": ch["title"],
                "chapter_number": ch["chapter_number"],
            })

    # filter by minimum similarity threshold
    all_chunks = [c for c in all_chunks if c["similarity"] >= settings.similarity_threshold]

    # calculate baseline (what we'd send without pruning)
    all_text_resp = db.table("chapters").select("content").eq("textbook_id", textbook_id).execute()
    total_text = " ".join(ch["content"] for ch in all_text_resp.data)
    total_tokens_before = count_tokens(total_text)

    if not all_chunks:
        # safety fallback: if pruning was too aggressive, grab top chunks anyway
        for ch_entry in top_chapters[:1]:
            ch = ch_entry["chapter"]
            chunks_resp = (
                db.table("chunks")
                .select("*")
                .eq("chapter_id", ch["id"])
                .limit(settings.top_k_chunks)
                .execute()
            )
            for chunk in chunks_resp.data:
                all_chunks.append({
                    **chunk,
                    "embedding": parse_embedding(chunk["embedding"]),
                    "similarity": 0.5,
                    "chapter_title": ch["title"],
                    "chapter_number": ch["chapter_number"],
                })

    # sort by similarity
    all_chunks.sort(key=lambda x: x["similarity"], reverse=True)

    # step 4: MMR reranking for diversity
    pruned_chunks = mmr_rerank(
        query_embedding,
        all_chunks,
        lambda_param=settings.mmr_lambda,
        top_k=settings.top_k_chunks,
    )

    # step 5: enforce token budget
    pruned_chunks = enforce_token_budget(pruned_chunks, settings.max_token_budget)

    # safety: if we ended up with nothing, expand context
    if not pruned_chunks and all_chunks:
        pruned_chunks = all_chunks[:3]

    # build the final context string
    context_parts = []
    sources = []
    for chunk in pruned_chunks:
        header = f"[Chapter {chunk.get('chapter_number', '?')}: {chunk.get('chapter_title', 'Unknown')}]"
        context_parts.append(f"{header}\n{chunk['content']}")
        sources.append({
            "chapter": chunk.get("chapter_title", ""),
            "chapter_number": chunk.get("chapter_number", 0),
            "relevance": round(chunk["similarity"], 3),
            "preview": chunk["content"][:150] + "...",
        })

    context = "\n\n---\n\n".join(context_parts)
    total_tokens_after = count_tokens(context)

    return {
        "context": context,
        "sources": sources,
        "total_tokens_before": total_tokens_before,
        "total_tokens_after": total_tokens_after,
        "chunks_retrieved": len(pruned_chunks),
        "token_reduction_pct": round(
            (1 - total_tokens_after / max(total_tokens_before, 1)) * 100, 1
        ),
    }
