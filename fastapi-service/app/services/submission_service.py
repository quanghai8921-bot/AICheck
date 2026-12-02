import asyncio
import logging
from typing import Any, Dict, Optional

import httpx

from app.agents.agent_1 import analyze_submission_agent_1
from app.agents.agent_2 import compare_and_judge_agent_2
from app.config import settings
from app.schemas.submission import (
    AIReportCallbackPayload,
    StylometryData,
    SubmissionMessage,
)

logger = logging.getLogger(__name__)

_ai_semaphore = asyncio.Semaphore(max(1, settings.MAX_CONCURRENT_AI_TASKS))
_spring_client: Optional[httpx.AsyncClient] = None


def _get_spring_client() -> httpx.AsyncClient:
    global _spring_client
    if _spring_client is None or _spring_client.is_closed:
        _spring_client = httpx.AsyncClient(
            timeout=settings.SPRING_CALLBACK_TIMEOUT,
            limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
        )
    return _spring_client


async def close_spring_client() -> None:
    global _spring_client
    if _spring_client is not None and not _spring_client.is_closed:
        await _spring_client.aclose()
    _spring_client = None


async def process_student_submission(message: SubmissionMessage) -> AIReportCallbackPayload:
    """
    Điều phối Agent 1 và Agent 2 dựa trên cờ `isFirstSubmission`:
    - Luôn chạy Agent 1 để trích xuất mốc Stylometry mới và đánh giá sơ bộ.
    - Nếu isFirstSubmission = True (hoặc không có previousStylometry): dùng luôn kết quả Agent 1.
    - Nếu isFirstSubmission = False: đưa tiếp sang Agent 2 so sánh với previousStylometry để ra phán quyết cuối.
    """
    logger.info(
        "Processing submission answerId=%s, isFirstSubmission=%s",
        message.answerId,
        message.isFirstSubmission,
    )

    async with _ai_semaphore:
        agent1_result = await analyze_submission_agent_1(message.content)
        stylometry_data: StylometryData = agent1_result["stylometry"]

        if message.isFirstSubmission or message.previousStylometry is None:
            logger.info(
                "First submission for answerId=%s -> using Agent 1 result directly.",
                message.answerId,
            )
            final_perplexity = agent1_result["perplexity"]
            final_burstiness = agent1_result["burstiness"]
            final_status_flag = agent1_result["statusFlag"]
        else:
            logger.info(
                "Has previous stylometry for answerId=%s -> invoking Agent 2.",
                message.answerId,
            )
            agent2_result = await compare_and_judge_agent_2(
                current_analysis={
                    "stylometry": stylometry_data.model_dump(),
                    "perplexity": agent1_result["perplexity"],
                    "burstiness": agent1_result["burstiness"],
                    "statusFlag": agent1_result["statusFlag"],
                },
                previous_stylometry=message.previousStylometry.model_dump(),
            )
            final_perplexity = agent2_result["perplexity"]
            final_burstiness = agent2_result["burstiness"]
            final_status_flag = agent2_result["statusFlag"]

    return AIReportCallbackPayload(
        stylometry=stylometry_data,
        perplexity=final_perplexity,
        burstiness=final_burstiness,
        statusFlag=final_status_flag,
    )


async def send_report_to_spring(answer_id: str, payload: AIReportCallbackPayload) -> Dict[str, Any]:
    """
    Gửi kết quả phân tích (Stylometry + ReportAI) về Spring Boot Internal Callback API để lưu Database.
    Tái sử dụng chung một httpx.AsyncClient connection pool.
    """
    path = settings.SPRING_REPORT_CALLBACK_PATH.format(answerId=answer_id)
    url = f"{settings.SPRING_BASE_URL.rstrip('/')}{path}"
    headers = {
        "Content-Type": "application/json",
        "X-Internal-Api-Key": settings.INTERNAL_API_KEY,
    }

    logger.info(
        "Sending AI report callback to Spring Boot: POST %s (flag=%s)",
        url,
        payload.statusFlag,
    )

    client = _get_spring_client()
    response = await client.post(url, json=payload.model_dump(), headers=headers)
    response.raise_for_status()
    data = response.json()
    logger.info("Spring Boot callback succeeded for answerId=%s: %s", answer_id, data)
    return data
