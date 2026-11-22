
import aiAssistantHTML from "./ai-assistant.html?raw";
import "./ai-assistant.css";

import { renderProfile } from "../profile/profile.js";
import { renderGrowth } from "../growth/growth-board/growth.js";
import { renderBottomNav } from "../../components/bottom-nav/bottom-nav.js";

const API_URL = "http://127.0.0.1:8000";

export function renderAIAssistant() {
    const app = document.querySelector("#app");

    if (!app) {
        console.error("Không tìm thấy #app");
        return;
    }

    const parser = new DOMParser();
    const html = parser.parseFromString(aiAssistantHTML, "text/html");

    app.innerHTML = html.body.innerHTML;


    renderBottomNav(document.body, "ai", async (tabId) => {
        switch (tabId) {
            case "ai":
                break;

            case "vaccination": {
                const { renderVaccineBoard } = await import(
                    "../vaccination/vaccine-board/vaccine-board.js"
                );
                renderVaccineBoard();
                break;
            }

            case "growth":
                renderGrowth();
                break;

            case "profile":
                renderProfile();
                break;

            case "home": {
                const { renderHome } = await import(
                    "../home/home.js"
                );
                renderHome();
                window.location.hash = "#home";
                break;
            }
        }
    });


    initAIAssistant();
}

// ========================================
// KHỞI TẠO AI ASSISTANT
// ========================================

function initAIAssistant() {
    const aiPage = document.querySelector(".PAGE-TR-l-AI");

    const chatMessages = document.querySelector("[data-chat-messages]");
    const chatTemplate = document.querySelector("#chat-log-template");
    const chatForm = document.querySelector("#chat-form");
    const questionInput = document.querySelector("#question");
    const newChatButton = document.querySelector("[data-new-chat]");
    const historyButton = document.querySelector("#open-chat-history");

    if (
        !aiPage ||
        !chatMessages ||
        !chatTemplate ||
        !chatForm ||
        !questionInput
    ) {
        console.error("Không tìm thấy các thành phần cần thiết của AI Assistant.");
        return;
    }

    // ========================================
    // XÁC THỰC VÀ GỌI API
    // ========================================

    function getAuthHeaders() {
        const token = localStorage.getItem("access_token");

        if (!token) {
            throw new Error(
                "Phiên đăng nhập không tồn tại. Vui lòng đăng nhập lại."
            );
        }

        return {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        };
    }

    async function callAPI(endpoint, options = {}) {
        const {
            method = "POST",
            body
        } = options;

        const response = await fetch(`${API_URL}${endpoint}`, {
            method,
            headers: getAuthHeaders(),
            ...(body !== undefined
                ? { body: JSON.stringify(body) }
                : {})
        });

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (!response.ok) {
            throw new Error(
                data.detail || `Lỗi máy chủ (${response.status}).`
            );
        }

        return data;
    }

    // ========================================
    // TRẠNG THÁI HỘI THOẠI
    // ========================================

    let conversationId = null;
    let isSending = false;
    let isLoadingHistory = false;

    const chatLogs = [];

    function createWelcomeLog() {
        return {
            messageId: null,
            createdAt: new Date(),
            prompt: "",
            response: `Mình là trợ lý AI đồng hành cùng bố mẹ trong hành trình chăm sóc bé yêu từ 0–3 tuổi.
Hôm nay bố mẹ muốn tìm hiểu điều gì về bé nhỉ? Mình luôn sẵn sàng hỗ trợ!`,
            feedback: null
        };
    }

    chatLogs.push(createWelcomeLog());

    // ========================================
    // ĐỊNH DẠNG NGÀY GIỜ
    // ========================================

    function parseDate(date) {
        const result = date ? new Date(date) : new Date();

        return Number.isNaN(result.getTime())
            ? new Date()
            : result;
    }

    function formatDateTime(date) {
        return new Intl.DateTimeFormat("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        }).format(parseDate(date));
    }

    // ========================================
    // RENDER TIN NHẮN
    // ========================================

    function renderChatLog(log) {
        const fragment = chatTemplate.content.cloneNode(true);

        const timestamp = fragment.querySelector("[data-created-at]");
        const prompt = fragment.querySelector("[data-prompt]");
        const response = fragment.querySelector("[data-response]");
        const feedbackButton = fragment.querySelector("[data-feedback]");

        const createdAt = parseDate(log.createdAt);

        if (timestamp) {
            timestamp.textContent = formatDateTime(createdAt);

            if (timestamp.tagName === "TIME") {
                timestamp.dateTime = createdAt.toISOString();
            }
        }

        if (prompt) {
            prompt.textContent = log.prompt || "";

            const userMessage = prompt.closest(".bong-bng-ph-huynh");

            if (userMessage) {
                userMessage.style.display = log.prompt ? "" : "none";
            } else {
                prompt.style.display = log.prompt ? "" : "none";
            }
        }

        if (response) {
            if (log.response === "typing") {
                response.innerHTML = `
                    <div class="ai-typing" role="status" aria-label="AI đang trả lời">
                        <span></span>
                        <span></span>
                        <span></span>
                    </div>
                `;
            } else {
                response.textContent = log.response || "";
            }
        }

        if (feedbackButton) {
            if (log.messageId) {
                feedbackButton.dataset.messageId = log.messageId;
            } else {
                delete feedbackButton.dataset.messageId;
            }

            feedbackButton.classList.toggle(
                "is-active",
                log.feedback === true
            );

            feedbackButton.setAttribute(
                "aria-pressed",
                String(log.feedback === true)
            );
        }

        chatMessages.appendChild(fragment);
    }

    // ========================================
    // CUỘN ĐẾN TIN NHẮN MỚI NHẤT
    // ========================================

    function scrollToLatestMessage() {
        const chatContainer = document.querySelector(
            ".vng-ni-dung-hi-thoi"
        );

        if (!chatContainer) return;

        requestAnimationFrame(() => {
            chatContainer.scrollTop = chatContainer.scrollHeight;
        });
    }

    // ========================================
    // RENDER TOÀN BỘ TIN NHẮN
    // ========================================

    function renderAllChatLogs() {
        chatMessages.innerHTML = "";

        chatLogs.forEach((log) => {
            renderChatLog(log);
        });

        scrollToLatestMessage();
    }

    // ========================================
    // TẠO GIAO DIỆN LỊCH SỬ
    // ========================================

    const historyDrawer = document.createElement("div");

    historyDrawer.className = "ai-history-overlay";

    historyDrawer.innerHTML = `
        <div class="ai-history-backdrop" data-close-history></div>

        <aside
            class="ai-history-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Lịch sử trò chuyện"
        >
            <div class="ai-history-header">
                <div class="ai-history-heading">
                    <h2>Lịch sử trò chuyện</h2>
                    <p>Những cuộc trò chuyện trước đây</p>
                </div>

                <button
                    type="button"
                    class="ai-history-close"
                    data-close-history
                    aria-label="Đóng lịch sử"
                >
                    &times;
                </button>
            </div>

            <button
                type="button"
                class="ai-history-new-chat"
                data-history-new-chat
            >
                <span class="ai-history-new-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#FFFFFF">
                        <path d="M5,21q-0.83,0-1.41-0.59T3,19V5Q3,4.17 3.59,3.59T5,3h8.93l-2,2H5V19H19V12.05l2-2V19q0,0.82-0.59,1.41T19,21H5Zm7-9ZM9,15V10.75l9.18-9.18q0.3-.3 0.68-.45q0.38-.15 0.75-.15q0.4 0 0.76,0.15q0.36,0.15 0.66.45L22.43,3q0.28 0.3 0.43 0.66T23,4.4T22.86,5.14T22.43,5.8L13.25,15H9ZM21.03,4.4L19.63,3l1.4,1.4ZM11,13h1.4l5.8-5.8L17.5,6.5L16.78,5.8L11,11.58V13Zm6.5-6.5L16.78,5.8L17.5,6.5l0.7 0.7L17.5,6.5Z"/>
                    </svg>
                </span>
                <span>Cuộc trò chuyện mới</span>
            </button>

            <div class="ai-history-list-heading">
                GẦN ĐÂY
            </div>

            <div class="ai-history-list" data-history-list>
                <div class="ai-history-loading">
                    Đang tải lịch sử trò chuyện...
                </div>
            </div>
        </aside>
    `;

    aiPage.appendChild(historyDrawer);

    const historyList = historyDrawer.querySelector("[data-history-list]");

    // ========================================
    // ĐÓNG / MỞ LỊCH SỬ
    // ========================================

    function openHistoryDrawer() {
        historyDrawer.classList.add("is-open");
        document.body.classList.add("ai-history-open");

        loadConversationList();
    }

    function closeHistoryDrawer() {
        historyDrawer.classList.remove("is-open");
        document.body.classList.remove("ai-history-open");
    }

    if (historyButton) {
        historyButton.addEventListener("click", openHistoryDrawer);
    }

    historyDrawer.querySelectorAll("[data-close-history]").forEach((button) => {
        button.addEventListener("click", closeHistoryDrawer);
    });

    document.addEventListener("keydown", (event) => {
        if (
            event.key === "Escape" &&
            historyDrawer.classList.contains("is-open")
        ) {
            closeHistoryDrawer();
        }
    });

    // ========================================
    // HIỂN THỊ DANH SÁCH LỊCH SỬ
    // ========================================

    function renderConversationList(conversations) {
        historyList.innerHTML = "";

        if (!conversations || conversations.length === 0) {
            historyList.innerHTML = `
                <div class="ai-history-empty">
                    <div class="ai-history-empty-icon">☁</div>
                    <p>Chưa có cuộc trò chuyện nào</p>
                    <span>
                        Những cuộc trò chuyện của bố mẹ sẽ xuất hiện ở đây.
                    </span>
                </div>
            `;
            return;
        }

        conversations.forEach((conversation) => {
            const item = document.createElement("div");
            item.className = "ai-history-item";

            if (
                String(conversation.conversation_id) ===
                String(conversationId)
            ) {
                item.classList.add("is-current");
            }

            // TIÊU ĐỀ
            const title = document.createElement("span");
            title.className = "ai-history-item-title";
            title.textContent =
                conversation.title || "Cuộc trò chuyện mới";

            // THỜI GIAN
            const date = document.createElement("span");
            date.className = "ai-history-item-date";
            date.textContent = formatDateTime(conversation.updated_at);

            item.append(title, date);

            // BẤM VÀO CUỘC TRÒ CHUYỆN
            item.addEventListener("click", () => {
                loadConversationDetail(conversation.conversation_id);
            });

            historyList.appendChild(item);
        });
    }

    // ========================================
    // TẢI DANH SÁCH LỊCH SỬ TỪ BACKEND
    // ========================================

    async function loadConversationList() {
        if (isLoadingHistory) return;

        isLoadingHistory = true;

        historyList.innerHTML = `
            <div class="ai-history-loading">
                Đang tải lịch sử trò chuyện...
            </div>
        `;

        try {
            const data = await callAPI("/ai/conversations", {
                method: "GET"
            });

            renderConversationList(data.conversations || []);

        } catch (error) {
            console.error("Lỗi tải danh sách hội thoại:", error);

            historyList.innerHTML = `
                <div class="ai-history-error">
                    <p>Không thể tải lịch sử trò chuyện.</p>
                    <button type="button" data-retry-history>
                        Thử lại
                    </button>
                </div>
            `;

        } finally {
            isLoadingHistory = false;
        }
    }

    historyList.addEventListener("click", (event) => {
        const retryButton = event.target.closest("[data-retry-history]");

        if (retryButton) {
            loadConversationList();
        }
    });

    // ========================================
    // CHUYỂN TIN NHẮN BACKEND THÀNH CHAT LOGS
    // ========================================

    function convertMessagesToChatLogs(messages) {
        const logs = [];

        let pendingPrompt = "";

        messages.forEach((message) => {
            if (message.role === "user") {
                pendingPrompt = message.content;

            } else if (message.role === "assistant") {
                logs.push({
                    messageId: message.message_id,
                    createdAt: parseDate(message.created_at),
                    prompt: pendingPrompt,
                    response: message.content,
                    feedback: message.feedback
                });

                pendingPrompt = "";
            }
        });

        if (pendingPrompt) {
            logs.push({
                messageId: null,
                createdAt: new Date(),
                prompt: pendingPrompt,
                response: "",
                feedback: null
            });
        }

        return logs;
    }

    // ========================================
    // TẢI CHI TIẾT CUỘC HỘI THOẠI
    // ========================================

    async function loadConversationDetail(id) {
        if (isSending) return;

        try {
            const data = await callAPI(
                `/ai/conversations/${encodeURIComponent(id)}`,
                { method: "GET" }
            );

            conversationId = data.conversation_id;

            const logs = convertMessagesToChatLogs(data.messages || []);

            chatLogs.length = 0;
            chatLogs.push(...logs);

            if (chatLogs.length === 0) {
                chatLogs.push(createWelcomeLog());
            }

            renderAllChatLogs();

            closeHistoryDrawer();

            questionInput.value = "";
            questionInput.focus();

        } catch (error) {
            console.error("Lỗi tải nội dung hội thoại:", error);

            alert(error.message || "Không thể tải cuộc trò chuyện.");
        }
    }

    // ========================================
    // GỬI CÂU HỎI CHO AI
    // ========================================

    async function handleSendQuestion(question) {
        const trimmedQuestion = question.trim();

        if (!trimmedQuestion || isSending) return;

        isSending = true;

        const submitButton = chatForm.querySelector('[type="submit"]');

        if (submitButton) {
            submitButton.disabled = true;
        }

        const newLog = {
            messageId: null,
            createdAt: new Date(),
            prompt: trimmedQuestion,
            response: "typing",
            feedback: null
        };

        chatLogs.push(newLog);

        questionInput.value = "";
        renderAllChatLogs();

        try {
            const data = await callAPI("/ai/chat", {
                method: "POST",
                body: {
                    conversation_id: conversationId,
                    prompt: trimmedQuestion
                }
            });

            conversationId = data.conversation_id;

            newLog.messageId = data.message_id;
            newLog.createdAt = parseDate(data.created_at);
            newLog.prompt = data.prompt;
            newLog.response = data.response;

            renderAllChatLogs();

        } catch (error) {
            console.error("Lỗi gửi câu hỏi:", error);

            newLog.response =
                "Xin lỗi, hiện tại chưa thể nhận được phản hồi. Bố mẹ vui lòng thử lại nhé!";

            renderAllChatLogs();

        } finally {
            isSending = false;

            if (submitButton) {
                submitButton.disabled = false;
            }

            questionInput.focus();
        }
    }

    // ========================================
    // GỬI CÂU HỎI TỪ Ô NHẬP
    // ========================================

    chatForm.addEventListener("submit", (event) => {
        event.preventDefault();

        handleSendQuestion(questionInput.value);
    });

    // ========================================
    // CÂU HỎI GỢI Ý
    // ========================================

    document.querySelectorAll("[data-question]").forEach((button) => {
        button.addEventListener("click", () => {
            const question = button.dataset.question;

            if (question) {
                handleSendQuestion(question);
            }
        });
    });

    // ========================================
    // TẠO CUỘC TRÒ CHUYỆN MỚI
    // Chưa lưu database cho đến khi gửi câu hỏi
    // ========================================

    function createNewConversation() {
        if (isSending) return;

        conversationId = null;

        chatLogs.length = 0;
        chatLogs.push(createWelcomeLog());

        renderAllChatLogs();

        questionInput.value = "";
        questionInput.focus();

        closeHistoryDrawer();
    }

    if (newChatButton) {
        newChatButton.addEventListener("click", createNewConversation);
    }

    const historyNewChatButton = historyDrawer.querySelector(
        "[data-history-new-chat]"
    );

    if (historyNewChatButton) {
        historyNewChatButton.addEventListener(
            "click",
            createNewConversation
        );
    }

    // ========================================
    // ĐÁNH GIÁ CÂU TRẢ LỜI AI
    // ========================================

    chatMessages.addEventListener("click", async (event) => {
        const feedbackButton = event.target.closest("[data-feedback]");

        if (!feedbackButton || !chatMessages.contains(feedbackButton)) {
            return;
        }

        const messageId = Number(feedbackButton.dataset.messageId);

        if (!messageId) return;

        const isActive = feedbackButton.classList.contains("is-active");
        const newFeedback = !isActive;

        try {
            await callAPI("/ai/feedback", {
                method: "POST",
                body: {
                    message_id: messageId,
                    feedback: newFeedback
                }
            });

            feedbackButton.classList.toggle("is-active", newFeedback);

            feedbackButton.setAttribute(
                "aria-pressed",
                String(newFeedback)
            );

            const log = chatLogs.find(
                (item) => Number(item.messageId) === messageId
            );

            if (log) {
                log.feedback = newFeedback;
            }

        } catch (error) {
            console.error("Lỗi lưu đánh giá:", error);

            alert(error.message || "Không thể lưu đánh giá.");
        }
    });

    // ========================================
    // HIỂN THỊ BAN ĐẦU
    // ========================================

    renderAllChatLogs();
}
