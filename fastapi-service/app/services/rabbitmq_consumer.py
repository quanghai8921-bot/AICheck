import asyncio
import json
import logging

import aio_pika
import httpx
from aio_pika import DeliveryMode, Message
from aio_pika.abc import AbstractChannel, AbstractIncomingMessage
from pydantic import ValidationError

from app.config import settings
from app.schemas.submission import SubmissionMessage
from app.services.submission_service import process_student_submission, send_report_to_spring

logger = logging.getLogger(__name__)

NON_RETRIABLE_HTTP_STATUS = {400, 404, 422}
RETRY_HEADER = "x-retry-count"


def _get_retry_count(incoming: AbstractIncomingMessage) -> int:
    headers = incoming.headers or {}
    raw_count = headers.get(RETRY_HEADER, 0)
    try:
        return int(raw_count)
    except (TypeError, ValueError):
        return 0


async def _requeue_with_limit(
    channel: AbstractChannel,
    incoming: AbstractIncomingMessage,
    answer_id: str,
    reason: str,
) -> None:
    retry_count = _get_retry_count(incoming)
    if retry_count >= settings.RABBITMQ_MAX_RETRIES:
        logger.error(
            "Exceeded max retries (%s) for answerId=%s (%s). Rejecting without requeue.",
            settings.RABBITMQ_MAX_RETRIES,
            answer_id,
            reason,
        )
        await incoming.reject(requeue=False)
        return

    next_retry = retry_count + 1
    logger.warning(
        "Retry %s/%s for answerId=%s in %.1fs (%s).",
        next_retry,
        settings.RABBITMQ_MAX_RETRIES,
        answer_id,
        settings.RABBITMQ_RETRY_DELAY,
        reason,
    )
    await asyncio.sleep(settings.RABBITMQ_RETRY_DELAY)

    new_headers = dict(incoming.headers or {})
    new_headers[RETRY_HEADER] = next_retry

    await channel.default_exchange.publish(
        Message(
            body=incoming.body,
            headers=new_headers,
            content_type=incoming.content_type or "application/json",
            delivery_mode=DeliveryMode.PERSISTENT,
        ),
        routing_key=settings.SUBMISSION_QUEUE,
    )
    await incoming.ack()


async def _handle_message(channel: AbstractChannel, incoming: AbstractIncomingMessage) -> None:
    """
    Xử lý từng message nhận được từ RabbitMQ queue `aicheck.submission.queue`.
    """
    try:
        raw_body = incoming.body.decode("utf-8")
        data = json.loads(raw_body)
        submission = SubmissionMessage.model_validate(data)
    except (UnicodeDecodeError, json.JSONDecodeError, ValidationError) as parse_err:
        logger.error("Invalid message payload, rejecting without requeue: %s", parse_err)
        await incoming.reject(requeue=False)
        return

    try:
        report_payload = await process_student_submission(submission)
        await send_report_to_spring(submission.answerId, report_payload)
        await incoming.ack()
        logger.info("ACK message for answerId=%s completed.", submission.answerId)
    except httpx.HTTPStatusError as http_err:
        status_code = http_err.response.status_code
        body = http_err.response.text
        if status_code in NON_RETRIABLE_HTTP_STATUS:
            logger.warning(
                "Non-retriable HTTP %s from Spring Boot for answerId=%s (%s). Rejecting without requeue.",
                status_code,
                submission.answerId,
                body,
            )
            await incoming.reject(requeue=False)
        else:
            await _requeue_with_limit(
                channel,
                incoming,
                submission.answerId,
                f"HTTP {status_code}: {body[:200]}",
            )
    except Exception as err:
        logger.exception("Error processing answerId=%s: %s", submission.answerId, err)
        await _requeue_with_limit(channel, incoming, submission.answerId, str(err)[:200])


async def start_rabbitmq_consumer() -> None:
    """
    Lắng nghe hàng đợi RabbitMQ liên tục để tiếp nhận bài nộp từ Spring Boot.
    Tự động thử kết nối lại nếu RabbitMQ chưa sẵn sàng.
    """
    while True:
        connection = None
        try:
            logger.info("Connecting to RabbitMQ at %s ...", settings.RABBITMQ_URL)
            connection = await aio_pika.connect_robust(settings.RABBITMQ_URL)
            channel = await connection.channel()
            await channel.set_qos(prefetch_count=1)

            queue = await channel.declare_queue(
                settings.SUBMISSION_QUEUE,
                durable=True,
            )

            logger.info(
                "RabbitMQ Consumer connected. Listening on queue '%s' ...",
                settings.SUBMISSION_QUEUE,
            )

            async with queue.iterator() as queue_iter:
                async for message in queue_iter:
                    await _handle_message(channel, message)

        except asyncio.CancelledError:
            logger.info("RabbitMQ Consumer task cancelled. Closing connection...")
            if connection and not connection.is_closed:
                await connection.close()
            raise
        except Exception as exc:
            logger.error("RabbitMQ Consumer connection error: %s. Retrying in 5s...", exc)
            if connection and not connection.is_closed:
                await connection.close()
            await asyncio.sleep(5)
