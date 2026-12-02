import asyncio
import json
import logging
from typing import Any, Dict

from langchain_core.output_parsers import JsonOutputParser
from langchain_core.prompts import ChatPromptTemplate
from pydantic import BaseModel, Field

from app.config import get_llm
from app.schemas.submission import AIRiskFlag, StylometryData, StylometryItem
from app.utils.text_metrics import calculate_text_metrics

logger = logging.getLogger(__name__)


class Agent1OutputSchema(BaseModel):
    stylometry: StylometryData
    perplexity: str = Field(description="Nhận xét về perplexity bằng tiếng Việt")
    burstiness: str = Field(description="Nhận xét về burstiness bằng tiếng Việt")
    statusFlag: AIRiskFlag


AGENT_1_SYSTEM_PROMPT = """Bạn là Agent 1 - Chuyên gia phân tích văn phong học (Stylometry) và phát hiện văn bản do AI tạo ra cho hệ thống AICheck.

QUAN TRỌNG: Bạn KHÔNG tóm tắt nội dung bài viết. Nhiệm vụ của bạn là PHÂN TÍCH VĂN PHONG VÀ DẤU HIỆU AI của bài làm sinh viên bằng tiếng Việt.

Hãy đánh giá 4 khía cạnh văn phong (mỗi mục gồm `comment` nhận xét bằng tiếng Việt và `evidence` trích dẫn ngắn từ bài):
- vocabulary: vốn từ vựng (mức độ học thuật, độ đa dạng từ vựng `lexical_diversity_ttr`, từ ngữ đặc trưng).
- grammar: cấu trúc ngữ pháp (câu đơn/câu phức, liên từ, 12 thì, câu điều kiện).
- mistake: lỗi đặc trưng (lỗi chính tả từ vựng, ngữ pháp, lặp từ, sự hoàn hảo bất thường không có lỗi nếu có).
- express: phong cách diễn đạt (giọng văn và cách lập luận í tưởng).

Đánh giá 2 chỉ số (PHẢI tuân thủ đúng quy tắc chiều và định dạng "[Mức độ] ([Kết luận]): [Giải thích ngắn bằng tiếng Việt]"):
- perplexity (độ khó đoán từ ngữ):
  * Quy tắc: Perplexity THẤP = từ ngữ quá trơn tru, khuôn mẫu, dễ đoán (dấu hiệu AI). Perplexity CAO = cách chọn từ linh hoạt, mang dấu ấn cá nhân (dấu hiệu người viết).
  * Định dạng mẫu: "Thấp (Nghi ngờ AI): ..." hoặc "Trung bình (Cần lưu ý): ..." hoặc "Cao (Tự nhiên): ..."
- burstiness (độ biến thiên độ dài và nhịp điệu câu, dựa trực tiếp vào `avg_sentence_length`, `sentence_length_std`, `min_sentence_length`, `max_sentence_length`):
  * Quy tắc: Burstiness THẤP (`sentence_length_std` nhỏ, các câu dài đều nhau) = dấu hiệu AI. Burstiness CAO (`sentence_length_std` lớn, xen kẽ câu ngắn và câu dài) = dấu hiệu người viết.
  * Định dạng mẫu: "Thấp (Nghi ngờ AI): Các câu dài khá đều (trung bình X từ, độ lệch chuẩn Y từ, dao động min-max từ)..." hoặc "Cao (Tự nhiên): ..."

Gắn nhãn `statusFlag` (chỉ chọn 1 trong 3 giá trị):
- "SAFE": Văn phong tự nhiên của sinh viên, ít dấu hiệu AI.
- "SUSPECTED": Có một số dấu hiệu khuôn mẫu/bất thường, cần lưu ý.
- "FLAGGED": Dấu hiệu rất rõ của văn bản do AI tạo ra.
"""

_AGENT_1_PROMPT = ChatPromptTemplate.from_messages([
    ("system", AGENT_1_SYSTEM_PROMPT),
    (
        "human",
        "Chỉ số thống kê văn bản:\n{metrics}\n\nNội dung bài làm sinh viên cần phân tích văn phong:\n{content}",
    ),
])
_AGENT_1_SCHEMA = Agent1OutputSchema.model_json_schema()
_JSON_PARSER = JsonOutputParser()


def _parse_stylometry_item(value: Any) -> StylometryItem:
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
            if isinstance(parsed, dict):
                value = parsed
            else:
                return StylometryItem(comment=value.strip(), evidence=[])
        except Exception:
            return StylometryItem(comment=value.strip(), evidence=[])

    if isinstance(value, dict):
        comment = str(value.get("comment") or "").strip() or "Không có nhận xét chi tiết."
        raw_evidence = value.get("evidence", [])
        if isinstance(raw_evidence, list):
            evidence = [str(item).strip() for item in raw_evidence if str(item).strip()]
        elif isinstance(raw_evidence, str) and raw_evidence.strip():
            evidence = [raw_evidence.strip()]
        else:
            evidence = []
        return StylometryItem(comment=comment, evidence=evidence)

    return StylometryItem(comment=str(value) if value is not None else "", evidence=[])


async def analyze_submission_agent_1(content: str) -> Dict[str, Any]:
    """
    Chạy Agent 1 với JSON Schema cứng qua Ollama Cloud để trích xuất Stylometry và đánh giá dấu hiệu AI.
    """
    safe_content = (content or "").strip()
    metrics = await asyncio.to_thread(calculate_text_metrics, safe_content)

    llm = get_llm(temperature=0.0, format_schema=_AGENT_1_SCHEMA, cache_key="agent_1")
    chain = _AGENT_1_PROMPT | llm | _JSON_PARSER
    raw_result = await chain.ainvoke({
        "metrics": json.dumps(metrics, ensure_ascii=False, separators=(",", ":")),
        "content": safe_content,
    })

    logger.debug("Agent 1 raw output: %s", raw_result)

    result_dict = raw_result if isinstance(raw_result, dict) else {}
    raw_stylometry = result_dict.get("stylometry")
    if not isinstance(raw_stylometry, dict):
        raw_stylometry = {}

    stylometry = StylometryData(
        vocabulary=_parse_stylometry_item(raw_stylometry.get("vocabulary")),
        grammar=_parse_stylometry_item(raw_stylometry.get("grammar")),
        mistake=_parse_stylometry_item(raw_stylometry.get("mistake")),
        express=_parse_stylometry_item(raw_stylometry.get("express")),
    )

    perplexity = str(
        result_dict.get("perplexity") or "Không đủ dữ liệu để đánh giá perplexity."
    ).strip()
    burstiness = str(
        result_dict.get("burstiness")
        or f"Độ lệch chuẩn độ dài câu: {metrics['sentence_length_std']}."
    ).strip()
    status_flag = AIRiskFlag.from_raw(result_dict.get("statusFlag"))

    return {
        "stylometry": stylometry,
        "perplexity": perplexity,
        "burstiness": burstiness,
        "statusFlag": status_flag,
    }
