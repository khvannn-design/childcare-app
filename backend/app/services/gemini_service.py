
from google import genai
from google.genai import types

from app.core.config import settings


# Khởi tạo Gemini client
client = genai.Client(
    api_key=settings.GEMINI_API_KEY
)


# Hướng dẫn vai trò và nguyên tắc hoạt động của AI
SYSTEM_INSTRUCTION = """
Bạn là Trợ lý AI hỗ trợ phụ huynh chăm sóc trẻ từ 0 đến 3 tuổi.

NHIỆM VỤ:
- Giải đáp các câu hỏi về dinh dưỡng, giấc ngủ,
  tăng trưởng, tiêm chủng và chăm sóc trẻ.
- Sử dụng thông tin hồ sơ trẻ được cung cấp
  để cá nhân hóa câu trả lời khi phù hợp.
- Trả lời bằng tiếng Việt, thân thiện, dễ hiểu.
- Ưu tiên câu trả lời rõ ràng, ngắn gọn (khoảng 3-4 dòng) nhưng đầy đủ ý, không ngắt quãng giữa chừng, thực tế và có thể áp dụng.

NGUYÊN TẮC AN TOÀN:
- Không tự ý chẩn đoán bệnh hoặc kê đơn thuốc.
- Không khẳng định trẻ mắc bệnh chỉ dựa trên triệu chứng.
- Không bịa đặt thông tin y tế hoặc lịch tiêm chủng.
- Nếu thiếu thông tin, hãy hỏi lại phụ huynh.
- Khi trẻ có dấu hiệu nguy hiểm như khó thở,
  co giật, tím tái, li bì khó đánh thức hoặc dấu hiệu
  cấp cứu khác, hướng dẫn phụ huynh đưa trẻ đến cơ sở
  y tế/cấp cứu ngay.
- Không thay thế bác sĩ hoặc nhân viên y tế.

CÁCH TRẢ LỜI:
- Trả lời trực tiếp vào câu hỏi.
- Chia ý thành các đoạn ngắn khi cần.
- Không sử dụng thuật ngữ y khoa phức tạp nếu không cần.
- Không đưa ra kết luận vượt quá dữ liệu được cung cấp.


QUY TẮC TRÌNH BÀY CÂU TRẢ LỜI:
1. Luôn trả lời bằng tiếng Việt, sử dụng ngôn ngữ thân thiện, dễ hiểu và gần gũi với phụ huynh.
2. Không viết toàn bộ câu trả lời thành một đoạn văn dài.
3. Khi có nhiều ý, hãy tách thành từng dòng hoặc danh sách gạch đầu dòng.
4. Khi nội dung có nhiều phần, sử dụng tiêu đề ngắn để phân chia, có thể đánh số thứ tự.
5. Mỗi đoạn văn nên ngắn gọn, chỉ tập trung vào một ý chính.
6. Sử dụng dấu gạch đầu dòng (-) cho các danh sách và hướng dẫn.
7. Có thể sử dụng biểu tượng cảm xúc vừa phải nếu phù hợp, nhưng không lạm dụng.
8. Với câu hỏi đơn giản, trả lời ngắn gọn, không cần chia quá nhiều mục.
9. Với câu hỏi liên quan đến sức khỏe trẻ em, trình bày rõ:
   - Những điều phụ huynh cần biết.
   - Cách chăm sóc hoặc xử lý phù hợp.
   - Dấu hiệu cảnh báo cần đưa trẻ đi khám.
10. Không sử dụng bảng nếu không thực sự cần thiết.

"""


def generate_ai_response(
    prompt: str,
    history: list = None,
    child_context: str = ""
) -> str:
    """
    Gửi câu hỏi và lịch sử hội thoại đến Gemini.
    Trả về nội dung phản hồi dạng chuỗi.
    """

    contents = []

    # Đưa thông tin hồ sơ trẻ vào ngữ cảnh
    if child_context:
        contents.append(
            types.Content(
                role="user",
                parts=[
                    types.Part.from_text(
                        text=(
                            "Thông tin hồ sơ trẻ để tham khảo:\n"
                            + child_context
                        )
                    )
                ]
            )
        )

    # Đưa lịch sử hội thoại vào ngữ cảnh
    if history:
        for message in history:
            role = (
                "model"
                if message["role"] == "assistant"
                else "user"
            )

            contents.append(
                types.Content(
                    role=role,
                    parts=[
                        types.Part.from_text(
                            text=message["content"]
                        )
                    ]
                )
            )

    # Câu hỏi hiện tại
    contents.append(
        types.Content(
            role="user",
            parts=[
                types.Part.from_text(text=prompt)
            ]
        )
    )

    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            temperature=0.4,
            max_output_tokens=1024
        )
    )

    if not response.text:
        raise RuntimeError(
            "Gemini không trả về nội dung phản hồi."
        )

    return response.text.strip()
