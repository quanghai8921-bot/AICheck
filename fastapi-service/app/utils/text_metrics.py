import math
import re
from typing import Any, Dict, List

_SENTENCE_SPLIT_RE = re.compile(r"[.!?;\n]+")
_WORD_RE = re.compile(r"\b\w+\b", flags=re.UNICODE)


def calculate_text_metrics(content: str) -> Dict[str, Any]:
    """
    Tính các chỉ số thống kê định lượng thuần Python làm đầu vào tham chiếu cho Agent 1,
    giúp LLM đánh giá burstiness và độ đa dạng từ vựng chính xác hơn.
    """
    cleaned = (content or "").strip()
    if not cleaned:
        return {
            "word_count": 0,
            "sentence_count": 0,
            "avg_sentence_length": 0.0,
            "sentence_length_std": 0.0,
            "min_sentence_length": 0,
            "max_sentence_length": 0,
            "lexical_diversity_ttr": 0.0,
        }

    raw_sentences: List[str] = [
        s.strip() for s in _SENTENCE_SPLIT_RE.split(cleaned) if s.strip()
    ]
    if not raw_sentences:
        raw_sentences = [cleaned]

    words: List[str] = _WORD_RE.findall(cleaned.lower())
    word_count = len(words)

    sentence_lengths: List[int] = [
        len(_WORD_RE.findall(s)) for s in raw_sentences
    ]
    sentence_lengths = [length for length in sentence_lengths if length > 0]
    sentence_count = len(sentence_lengths)

    if sentence_count > 0:
        avg_len = sum(sentence_lengths) / sentence_count
        variance = sum((x - avg_len) ** 2 for x in sentence_lengths) / sentence_count
        std_len = math.sqrt(variance)
        min_len = min(sentence_lengths)
        max_len = max(sentence_lengths)
    else:
        avg_len = 0.0
        std_len = 0.0
        min_len = 0
        max_len = 0

    unique_words = len(set(words))
    ttr = (unique_words / word_count) if word_count > 0 else 0.0

    return {
        "word_count": word_count,
        "sentence_count": sentence_count,
        "avg_sentence_length": round(avg_len, 2),
        "sentence_length_std": round(std_len, 2),
        "min_sentence_length": min_len,
        "max_sentence_length": max_len,
        "lexical_diversity_ttr": round(ttr, 4),
    }
