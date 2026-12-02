import json
import logging
from typing import Any

from langchain_core.output_parsers import JsonOutputParser
from langchain_core.prompts import ChatPromptTemplate
from pydantic import BaseModel, Field

from app.config import get_llm
from app.schemas.submission import AIRiskFlag

logger = logging.getLogger(__name__)

MAX_AGENT2_SECTION_CHARS = 3000


class Agent2OutputSchema(BaseModel):
    perplexity: str = Field(
        description="Nhận định cuối cùng về perplexity và độ lệch văn phong bằng tiếng Việt"
    )
    burstiness: str = Field(
        description="Nhận định cuối cùng về burstiness và so sánh nhịp điệu câu bằng tiếng Việt"
    )
    statusFlag: AIRiskFlag


AGENT_2_SYSTEM_PROMPT = """Bạn là Agent 2 - Chuyên gia đối chiếu lịch sử văn phong và đưa ra phán quyết cuối cùng cho hệ thống AICheck.

Nhiệm vụ của bạn:
1. So sánh đặc trưng văn phong bài làm MỚI (từ Agent 1) với mốc văn phong CŨ gần nhất của chính sinh viên đó (`previousStylometry`).
2. Phát hiện các dấu hiệu bất thường giữa 2 lần làm bài:
   - Vốn từ (vocabulary) tăng đột biến về độ học thuật hoặc khác hoàn toàn thói quen cũ.
   - Ngữ pháp (grammar) đột nhiên trơn tru, cấu trúc khuôn mẫu như AI.
   - Các lỗi chính tả/diễn đạt đặc trưng (mistake) trước đây đột nhiên biến mất hoàn toàn.
   - Giọng văn và cách diễn đạt (express) lệch mạnh so với phong cách gốc.
3. Đưa ra phán quyết cuối cùng bằng tiếng Việt gồm `perplexity`, `burstiness`, và `statusFlag`:
   - Quy tắc bắt buộc (KHÔNG ĐƯỢC NHẦM CHIỀU):
     * Perplexity THẤP = từ ngữ khuôn mẫu, dễ đoán (dấu hiệu AI); Perplexity CAO = diễn đạt tự nhiên, có nét riêng (người viết).
     * Burstiness THẤP = độ dài câu đều tăm tắp (dấu hiệu AI); Burstiness CAO = nhịp điệu câu biến thiên đa dạng (người viết).
   - Định dạng bắt buộc cho cả `perplexity` và `burstiness`: "[Thấp/Trung bình/Cao] ([Nghi ngờ AI/Cần lưu ý/Tự nhiên]): [Giải thích ngắn có đề cập so sánh với mốc văn phong cũ]".
   - `statusFlag`:
     * "SAFE": Văn phong nhất quán với lịch sử sinh viên, không có dấu hiệu gian lận AI.
     * "SUSPECTED": Có sự thay đổi đáng chú ý so với mốc cũ hoặc nghi ngờ hỗ trợ từ AI.
     * "FLAGGED": Lệch văn phong nghiêm trọng so với lịch sử và mang rõ dấu hiệu AI tạo sinh.
"""

_AGENT_2_PROMPT = ChatPromptTemplate.from_messages([
    ("system", AGENT_2_SYSTEM_PROMPT),
    (
        "human",
        "Mốc văn phong CŨ gần nhất của sinh viên (previousStylometry):\n{previous_stylometry}\n\n"
        "Kết quả phân tích bài MỚI từ Agent 1:\n{current_analysis}",
    ),
])
_AGENT_2_SCHEMA = Agent2OutputSchema.model_json_schema()
_JSON_PARSER = JsonOutputParser()


async def compare_and_judge_agent_2(
    current_analysis: dict[str, Any],
    previous_stylometry: dict[str, Any] | None,
) -> dict[str, Any]:
    """
    Chạy Agent 2 với JSON Schema cứng qua Ollama Cloud để so sánh bài mới với mốc Stylometry cũ.
    """
    prev_json = json.dumps(previous_stylometry or {}, ensure_ascii=False, separators=(",", ":"))[:MAX_AGENT2_SECTION_CHARS]
    curr_json = json.dumps(current_analysis, ensure_ascii=False, separators=(",", ":"))[:MAX_AGENT2_SECTION_CHARS]

    llm = get_llm(temperature=0.0, format_schema=_AGENT_2_SCHEMA, cache_key="agent_2")
    chain = _AGENT_2_PROMPT | llm | _JSON_PARSER
    raw_result = await chain.ainvoke({
        "previous_stylometry": prev_json,
        "current_analysis": curr_json,
    })

    logger.debug("Agent 2 raw output: %s", raw_result)

    result_dict = raw_result if isinstance(raw_result, dict) else {}
    fallback_flag = AIRiskFlag.from_raw(current_analysis.get("statusFlag"))

    perplexity = str(
        result_dict.get("perplexity") or current_analysis.get("perplexity", "")
    ).strip()
    burstiness = str(
        result_dict.get("burstiness") or current_analysis.get("burstiness", "")
    ).strip()
    status_flag = AIRiskFlag.from_raw(result_dict.get("statusFlag"), fallback=fallback_flag)

    return {
        "perplexity": perplexity,
        "burstiness": burstiness,
        "statusFlag": status_flag,
    }
