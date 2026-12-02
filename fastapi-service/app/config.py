import json
import logging
from typing import Any, Dict, Optional

from langchain_ollama import ChatOllama
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    # App
    APP_NAME: str = "AICheck FastAPI AI Service"
    DEBUG: bool = False
    ENABLE_TEST_ENDPOINT: bool = False

    # Qwen Local (Ollama)
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "qwen2.5:3b"
    OLLAMA_NUM_CTX: int = 3072
    OLLAMA_NUM_PREDICT: int = 768
    OLLAMA_NUM_GPU: Optional[int] = None  # None = Ollama tự chia layer vừa khít VRAM trống
    OLLAMA_KEEP_ALIVE: str = "5m"
    OLLAMA_TIMEOUT: float = 120.0

    # Concurrency & RabbitMQ Settings (bắt buộc = 1 khi chạy Ollama local để tránh tràn VRAM/CPU)
    MAX_CONCURRENT_AI_TASKS: int = 1
    RABBITMQ_URL: str = "amqp://guest:guest@localhost:5672/"
    SUBMISSION_QUEUE: str = "aicheck.submission.queue"
    RABBITMQ_MAX_RETRIES: int = 3
    RABBITMQ_RETRY_DELAY: float = 5.0

    # Spring Boot Backend Callback Settings
    SPRING_BASE_URL: str = "http://localhost:8080"
    SPRING_REPORT_CALLBACK_PATH: str = "/api/v1/internal/submissions/{answerId}/ai-report"
    INTERNAL_API_KEY: str = "aicheck-internal-secret-key"
    SPRING_CALLBACK_TIMEOUT: float = 30.0

    model_config = SettingsConfigDict(extra="ignore")


settings = Settings()

_llm_cache: Dict[str, ChatOllama] = {}


def get_llm(
    temperature: float = 0.0,
    format_schema: Any = "json",
    cache_key: Optional[str] = None,
) -> ChatOllama:
    """
    Trả về instance ChatOllama (Qwen local) được cache để tái sử dụng HTTP connection pool
    và áp dụng các giới hạn tránh tràn VRAM, RAM, CPU.
    """
    key = cache_key or f"{temperature}:{json.dumps(format_schema, sort_keys=True, default=str)}"
    cached = _llm_cache.get(key)
    if cached is not None:
        return cached

    kwargs: Dict[str, Any] = {
        "base_url": settings.OLLAMA_BASE_URL,
        "model": settings.OLLAMA_MODEL,
        "temperature": temperature,
        "format": format_schema,
        "num_ctx": settings.OLLAMA_NUM_CTX,
        "num_predict": settings.OLLAMA_NUM_PREDICT,
        "keep_alive": settings.OLLAMA_KEEP_ALIVE,
        "client_kwargs": {"timeout": settings.OLLAMA_TIMEOUT},
    }
    if settings.OLLAMA_NUM_GPU is not None:
        kwargs["num_gpu"] = settings.OLLAMA_NUM_GPU

    llm = ChatOllama(**kwargs)
    _llm_cache[key] = llm
    return llm


async def close_cached_llms() -> None:
    """
    Đóng các HTTP client nội bộ của ChatOllama khi shutdown service để tránh rò rỉ socket/RAM.
    """
    for llm in _llm_cache.values():
        async_client = getattr(llm, "_async_client", None)
        inner_httpx = getattr(async_client, "_client", None)
        if inner_httpx is not None and hasattr(inner_httpx, "aclose"):
            try:
                await inner_httpx.aclose()
            except Exception:
                pass
    _llm_cache.clear()
