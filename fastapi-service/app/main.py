import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query

from app.config import close_cached_llms, settings
from app.schemas.submission import AIReportCallbackPayload, SubmissionMessage
from app.services.rabbitmq_consumer import start_rabbitmq_consumer
from app.services.submission_service import (
    close_spring_client,
    process_student_submission,
    send_report_to_spring,
)

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
# Giảm log frame chi tiết từ thư viện mạng để console dễ đọc
for noisy_logger in ("aiormq", "aio_pika", "httpcore", "httpx"):
    logging.getLogger(noisy_logger).setLevel(logging.WARNING)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    consumer_task = asyncio.create_task(start_rabbitmq_consumer())
    logger.info("Started RabbitMQ background consumer task.")
    try:
        yield
    finally:
        consumer_task.cancel()
        try:
            await consumer_task
        except asyncio.CancelledError:
            pass
        await close_spring_client()
        await close_cached_llms()
        logger.info("RabbitMQ consumer and HTTP clients stopped cleanly.")


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    lifespan=lifespan,
)


@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "ollama_base_url": settings.OLLAMA_BASE_URL,
        "ollama_model": settings.OLLAMA_MODEL,
        "rabbitmq_queue": settings.SUBMISSION_QUEUE,
    }


if settings.DEBUG or settings.ENABLE_TEST_ENDPOINT:

    @app.post("/api/v1/analyze/test", response_model=AIReportCallbackPayload)
    async def test_analyze_submission(
        payload: SubmissionMessage,
        send_callback: bool = Query(
            default=False,
            description="Đặt true nếu muốn gửi luôn kết quả về Spring Boot Internal Callback API",
        ),
    ):
        """
        Endpoint test thủ công Agent 1 & Agent 2 (chỉ bật khi DEBUG=true hoặc ENABLE_TEST_ENDPOINT=true).
        """
        try:
            result = await process_student_submission(payload)
            if send_callback:
                await send_report_to_spring(payload.answerId, result)
            return result
        except Exception as exc:
            logger.exception("Error in /api/v1/analyze/test: %s", exc)
            raise HTTPException(status_code=500, detail=str(exc))
