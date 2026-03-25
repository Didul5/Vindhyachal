"""
Local embedding generation using sentence-transformers.
No API calls = zero cost per embedding. Runs on CPU just fine
for the volume we're dealing with.
"""

import numpy as np
from functools import lru_cache
from sentence_transformers import SentenceTransformer
from app.core.config import get_settings


@lru_cache(maxsize=1)
def get_model() -> SentenceTransformer:
    settings = get_settings()
    return SentenceTransformer(settings.embedding_model)


def generate_embeddings(texts: list[str]) -> list[list[float]]:
    """Generate embeddings for a batch of texts."""
    model = get_model()
    embeddings = model.encode(texts, show_progress_bar=False, normalize_embeddings=True)
    return embeddings.tolist()


def generate_embedding(text: str) -> list[float]:
    """Single text embedding — convenience wrapper."""
    return generate_embeddings([text])[0]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    """Cosine similarity between two vectors. Already normalized so just dot product."""
    return float(np.dot(a, b))


def batch_cosine_similarity(query_embedding: list[float], embeddings: list[list[float]]) -> list[float]:
    """Compute similarity between a query and a batch of embeddings."""
    query = np.array(query_embedding)
    matrix = np.array(embeddings)
    return (matrix @ query).tolist()
