
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# ========================================
# DỮ LIỆU GỬI CÂU HỎI CHO AI
# ========================================

class AIChatRequest(BaseModel):
    conversation_id: Optional[int] = None

    prompt: str = Field(
        min_length=1,
        max_length=2000,
        description="Nội dung câu hỏi của phụ huynh"
    )


# ========================================
# PHẢN HỒI SAU KHI AI TRẢ LỜI
# ========================================

class AIChatResponse(BaseModel):
    conversation_id: int
    message_id: int
    prompt: str
    response: str
    created_at: datetime


# ========================================
# TẠO CUỘC HỘI THOẠI MỚI
# ========================================

class AINewChatResponse(BaseModel):
    conversation_id: int
    created_at: datetime


# ========================================
# DANH SÁCH LỊCH SỬ HỘI THOẠI
# ========================================

class AIConversationListItem(BaseModel):
    conversation_id: int
    title: str
    last_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    is_pinned: bool = False


class AIConversationListResponse(BaseModel):
    conversations: List[AIConversationListItem]

# ========================================
# CHI TIẾT MỘT CUỘC HỘI THOẠI
# ========================================

class AIConversationMessage(BaseModel):
    message_id: int
    role: str
    content: str
    feedback: Optional[bool] = None
    created_at: datetime


class AIConversationDetailResponse(BaseModel):
    conversation_id: int
    created_at: datetime
    updated_at: datetime
    messages: List[AIConversationMessage]


# ========================================
# ĐÁNH GIÁ CÂU TRẢ LỜI AI
# ========================================

class AIFeedbackRequest(BaseModel):
    message_id: int

    feedback: bool = Field(
        description="True: Hữu ích, False: Không hữu ích"
    )


class AIFeedbackResponse(BaseModel):
    message_id: int
    feedback: bool
    message: str
