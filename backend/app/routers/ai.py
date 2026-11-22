
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.core.dependencies import get_current_user

from app.models.user import User
from app.models.conversation import AIConversation
from app.models.message import AIMessage

from app.schemas.ai import (
    AIChatRequest,
    AIChatResponse,
    AINewChatResponse,
    AIConversationListResponse,
    AIConversationDetailResponse,
    AIFeedbackRequest,
    AIFeedbackResponse,
)

from app.services.gemini_service import generate_ai_response


router = APIRouter(prefix="/ai", tags=["AI Assistant"])


# ========================================
# LẤY THÔNG TIN CỦA BÉ
# ========================================

def get_child_context(user: User) -> str:
    child = user.child_profile

    if not child:
        return ""

    context = [
        f"Tuổi của trẻ: {(datetime.now().date() - child.date_of_birth).days // 30} tháng",
        f"Giới tính: {child.gender}",
    ]

    medical_profile = child.medical_profile

    if medical_profile:
        allergies = [
            item.allergy_name
            for item in medical_profile.allergies
        ]

        diseases = [
            item.disease_name
            for item in medical_profile.diseases
        ]

        if allergies:
            context.append("Dị ứng: " + ", ".join(allergies))

        if diseases:
            context.append(
                "Bệnh lý đã ghi nhận: " + ", ".join(diseases)
            )

    return "\n".join(context)


# ========================================
# GỬI CÂU HỎI CHO AI
# ========================================

@router.post("/chat", response_model=AIChatResponse)
def chat_with_ai(
    request: AIChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if request.conversation_id is not None:

        conversation = db.query(AIConversation).filter(
            AIConversation.conversation_id == request.conversation_id,
            AIConversation.user_id == current_user.user_id
        ).first()

        if not conversation:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy cuộc hội thoại."
            )

    else:
        child = current_user.child_profile

        conversation = AIConversation(
            user_id=current_user.user_id,
            child_id=child.child_id if child else None
        )

        db.add(conversation)
        db.flush()

    history_messages = db.query(AIMessage).filter(
        AIMessage.conversation_id == conversation.conversation_id
    ).order_by(
        AIMessage.created_at.asc()
    ).all()

    history = [
        {
            "role": message.role,
            "content": message.content
        }
        for message in history_messages
    ]

    child_context = get_child_context(current_user)

    try:
        ai_response = generate_ai_response(
            prompt=request.prompt,
            history=history,
            child_context=child_context
        )

    except Exception as e:
        db.rollback()

        raise HTTPException(
            status_code=502,
            detail="Không thể kết nối hoặc nhận phản hồi từ AI. Vui lòng thử lại."
        ) from e

    user_message = AIMessage(
        conversation_id=conversation.conversation_id,
        role="user",
        content=request.prompt
    )

    assistant_message = AIMessage(
        conversation_id=conversation.conversation_id,
        role="assistant",
        content=ai_response
    )

    db.add_all([
        user_message,
        assistant_message
    ])

    conversation.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(assistant_message)

    return AIChatResponse(
        conversation_id=conversation.conversation_id,
        message_id=assistant_message.message_id,
        prompt=request.prompt,
        response=ai_response,
        created_at=assistant_message.created_at
    )


@router.post("/new-chat")
def create_new_chat():
    return {
        "message": "Sẵn sàng bắt đầu cuộc trò chuyện mới."
    }

# ========================================
# LẤY DANH SÁCH LỊCH SỬ HỘI THOẠI
# ========================================

@router.get(
    "/conversations",
    response_model=AIConversationListResponse
)
def get_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conversations = db.query(AIConversation).filter(
        AIConversation.user_id == current_user.user_id
    ).order_by(
        AIConversation.is_pinned.desc(),
        AIConversation.updated_at.desc()
    ).all()

    result = []

    for conversation in conversations:

        messages = conversation.messages

        # Lấy câu hỏi đầu tiên của phụ huynh làm tiêu đề
        first_user_message = next(
            (
                message
                for message in messages
                if message.role == "user"
            ),
            None
        )

        if first_user_message:
            title = first_user_message.content.strip()

            if len(title) > 40:
                title = title[:40].rstrip() + "..."
        else:
            title = "Cuộc trò chuyện mới"

        # Lấy tin nhắn cuối cùng để hiển thị bản xem trước
        last_message = None

        if messages:
            last_message = messages[-1].content

            if len(last_message) > 60:
                last_message = last_message[:60].rstrip() + "..."

        result.append({
            "conversation_id": conversation.conversation_id,
            "title": title,
            "last_message": last_message,
            "created_at": conversation.created_at,
            "updated_at": conversation.updated_at,
            "is_pinned": conversation.is_pinned
        })

    return {
        "conversations": result
    }


# ========================================
# LẤY CHI TIẾT MỘT CUỘC HỘI THOẠI
# ========================================

@router.get(
    "/conversations/{conversation_id}",
    response_model=AIConversationDetailResponse
)
def get_conversation_detail(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conversation = db.query(AIConversation).filter(
        AIConversation.conversation_id == conversation_id,
        AIConversation.user_id == current_user.user_id
    ).first()

    if not conversation:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy cuộc hội thoại."
        )

    messages = db.query(AIMessage).filter(
        AIMessage.conversation_id == conversation.conversation_id
    ).order_by(
        AIMessage.created_at.asc()
    ).all()

    return {
        "conversation_id": conversation.conversation_id,
        "created_at": conversation.created_at,
        "updated_at": conversation.updated_at,
        "messages": [
            {
                "message_id": message.message_id,
                "role": message.role,
                "content": message.content,
                "feedback": message.feedback,
                "created_at": message.created_at
            }
            for message in messages
        ]
    }


# ========================================
# ĐÁNH GIÁ CÂU TRẢ LỜI AI
# ========================================

@router.post(
    "/feedback",
    response_model=AIFeedbackResponse
)
def submit_feedback(
    request: AIFeedbackRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    message = (
        db.query(AIMessage)
        .join(
            AIConversation,
            AIMessage.conversation_id == AIConversation.conversation_id
        )
        .filter(
            AIMessage.message_id == request.message_id,
            AIConversation.user_id == current_user.user_id,
            AIMessage.role == "assistant"
        )
        .first()
    )

    if not message:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy câu trả lời AI."
        )

    message.feedback = request.feedback

    db.commit()

    return AIFeedbackResponse(
        message_id=message.message_id,
        feedback=message.feedback,
        message="Đã lưu đánh giá của bạn."
    )

# ========================================
# GHIM / BỎ GHIM HỘI THOẠI
# ========================================

@router.patch("/conversations/{conversation_id}/pin")
def toggle_pin_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conversation = db.query(AIConversation).filter(
        AIConversation.conversation_id == conversation_id,
        AIConversation.user_id == current_user.user_id
    ).first()

    if not conversation:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy cuộc hội thoại."
        )

    conversation.is_pinned = not conversation.is_pinned

    db.commit()
    db.refresh(conversation)

    return {
        "conversation_id": conversation.conversation_id,
        "is_pinned": conversation.is_pinned,
        "message": (
            "Đã ghim cuộc trò chuyện."
            if conversation.is_pinned
            else "Đã bỏ ghim cuộc trò chuyện."
        )
    }


# ========================================
# XÓA HỘI THOẠI
# ========================================

@router.delete("/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conversation = db.query(AIConversation).filter(
        AIConversation.conversation_id == conversation_id,
        AIConversation.user_id == current_user.user_id
    ).first()

    if not conversation:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy cuộc hội thoại."
        )

    try:
        # Xóa các tin nhắn trước
        db.query(AIMessage).filter(
            AIMessage.conversation_id == conversation_id
        ).delete(synchronize_session=False)

        # Xóa hội thoại
        db.delete(conversation)

        db.commit()

        return {
            "conversation_id": conversation_id,
            "message": "Đã xóa cuộc hội thoại."
        }

    except Exception as e:
        db.rollback()

        print("LỖI XÓA HỘI THOẠI:", repr(e))

        raise HTTPException(
            status_code=500,
            detail=f"Không thể xóa cuộc hội thoại: {str(e)}"
        )