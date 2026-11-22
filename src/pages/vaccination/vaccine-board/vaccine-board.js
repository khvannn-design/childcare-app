import vaccineBoardHTML from "./vaccine-board.html?raw";
import "./vaccine-board.css";
import { renderBottomNav } from "../../../components/bottom-nav/bottom-nav.js";

const API_BASE_URL = "http://127.0.0.1:8000";

// Lưu HTML mẫu để có thể render danh sách nhiều lần
let scheduleCardTemplateHTML = null;

// ================================
// HÀM HỖ TRỢ
// ================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
    })[char]);
}

function formatDate(dateString) {
    if (!dateString) return "Chưa xác định";

    const date = new Date(`${dateString}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "Chưa xác định";

    return date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}




function getStatusInfo(status) {
    const statusMap = {
        completed: {
            className: "pill-done",
            text: "Đã tiêm",
            textClass: "text-wrapper-9",
        },
        upcoming: {
            className: "pill-upcoming",
            text: "Sắp tới",
            textClass: "text-upcoming",
        },
        overdue: {
            className: "pill-due",
            text: "Quá hạn",
            textClass: "text-wrapper-10",
        },
        due: {
            className: "pill-due",
            text: "Đến hạn",
            textClass: "text-wrapper-10",
        },
        planned: {
            className: "pill-pending",
            text: "Chưa đến hạn",
            textClass: "text-wrapper-12",
        },
        not_due: {
            className: "pill-pending",
            text: "Chưa đến hạn",
            textClass: "text-wrapper-12",
        },
        postponed: {
            className: "pill-pending",
            text: "Tạm hoãn",
            textClass: "text-wrapper-12",
        },
        waiting_dependency: {
            className: "pill-waiting",
            text: "Chờ mũi trước",
            textClass: "text-waiting",
        },
        blocked: {
            className: "pill-pending",
            text: "Tạm hoãn",
            textClass: "text-wrapper-12",
        },
        needs_review: {
            className: "pill-pending",
            text: "Cần kiểm tra",
            textClass: "text-wrapper-12",
        },
    };

    return statusMap[status] || {
        className: "pill-pending",
        text: "Chưa xác định",
        textClass: "text-wrapper-12",
    };
}

// ================================
// GỌI API
// ================================

async function fetchAPI(endpoint) {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.detail || `Không thể tải dữ liệu từ ${endpoint}.`
        );
    }

    return data;
}

async function getVaccineSchedule() {
    const data = await fetchAPI("/vaccines/schedule");

    console.log("===== API LỊCH TIÊM =====");
    console.log("Dữ liệu trả về:", data);
    console.log("Kiểu dữ liệu:", typeof data);

    // Không throw ở đây để không ảnh hưởng việc tải thông tin bé
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        console.error(
            "API /vaccines/schedule không trả về object hợp lệ:",
            data
        );

        return null;
    }

    return data;
}

async function getChildInfo() {
    const data = await fetchAPI("/children/me");

    console.log("===== API THÔNG TIN BÉ =====");
    console.log("Dữ liệu trả về:", data);

    if (!data || typeof data !== "object") {
        throw new Error("API thông tin bé không trả về dữ liệu hợp lệ.");
    }

    return data;
}

// ========================================
// POPUP KHAI BÁO LỊCH SỬ TIÊM LẦN ĐẦU
// ========================================

async function postVaccineAPI(endpoint, body) {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error("Phiên đăng nhập đã hết hạn.");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.detail || "Không thể lưu khai báo lịch sử tiêm."
        );
    }

    return data;
}

// CSS riêng của popup
function injectVaccineOnboardingStyle() {
    if (document.querySelector("#vaccine-onboarding-style")) return;

    const style = document.createElement("style");
    style.id = "vaccine-onboarding-style";

    style.textContent = `
        .vaccine-onboarding-overlay {
            position: fixed;
            inset: 0;
            z-index: 99999;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 18px;
            background: rgba(35, 15, 32, .48);
            backdrop-filter: blur(4px);
        }

        .vaccine-onboarding-modal {
            width: 100%;
            max-width: 420px;
            max-height: 88vh;
            overflow-y: auto;
            background: #fff;
            border-radius: 50px;
            padding: 25px 22px;
            box-shadow: 0 15px 50px rgba(0, 0, 0, .18);
            font-family: Montserrat, sans-serif;
            animation: vaccinePopupIn .25s ease;
        }

        @keyframes vaccinePopupIn {
            from {
                opacity: 0;
                transform: translateY(15px) scale(.97);
            }

            to {
                opacity: 1;
                transform: translateY(0) scale(1);
            }
        }

        .vaccine-onboarding-modal * {
            box-sizing: border-box;
        }

        /* ICON */
        .vaccine-onboarding-icon {
            width: 58px;
            height: 58px;
            margin: 0 auto 14px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: #fff0f8;
            color: #730364;
            font-size: 25px;
        }

        /* TIÊU ĐỀ */
        .vaccine-onboarding-title {
            margin: 0 0 9px;
            color: #730364;
            font-size: 18px;
            font-weight: 700;
            text-align: center;
        }

        /* CÂU HỎI */
        .vaccine-onboarding-description {
            margin: 0 0 17px;
            color: #730364;
            font-size: 14px;
            line-height: 1.6;
            text-align: center;
        }

        /* HAI NÚT LỰA CHỌN */
        .vaccine-onboarding-actions {
            display: flex;
            flex-direction: row;
            align-items: stretch;
            justify-content: center;
            gap: 12px;
            width: 100%;
        }

        .vaccine-onboarding-btn {
            flex: 1;
            min-width: 0;
            min-height: 54px;
            border: none;
            border-radius: 50px;
            padding: 14px 10px;
            font-size: 14px;
            font-weight: 500;
            cursor: pointer;
            font-family: inherit;
            line-height: 1.4;
        }

        .vaccine-onboarding-primary {
            background: #730364;
            color: white;
        }

        .vaccine-onboarding-secondary {
            background: #ffffff;
            color: #730364;
            border: 1px solid #f0c9df;
        }

        /* NÚT QUAY LẠI */
        .vaccine-onboarding-back {
            background: #ffffff;
            color: #730364;
            border: 1px solid #f0c9df;
        }

        /* FORM NHẬP LỊCH SỬ */
        .vaccine-onboarding-field {
            display: flex;
            flex-direction: column;
            gap: 7px;
            min-width: 0;
            flex: 1;
        }

        .vaccine-onboarding-field label {
            color: #730364;
            font-size: 14px;
            font-weight: 500;
        }

        .vaccine-onboarding-field select,
        .vaccine-onboarding-field input {
            width: 100%;
            min-width: 0;
            height: 43px;
            padding: 0 9px;
            border: 1px solid #ead7e5;
            border-radius: 50px;
            background: #fff;
            color: #730364;
            font-size: 12px;
            font-family: inherit;
            outline: none;
        }

        .vaccine-onboarding-field select:focus,
        .vaccine-onboarding-field input:focus {
            border-color: #730364;
        }

        /* MỖI DÒNG VẮC XIN */
        .vaccine-onboarding-row {
            display: flex;
            gap: 10px;
            align-items: flex-end;
            margin-bottom: 14px;
        }

        .vaccine-onboarding-row .vaccine-name-field {
            flex: 1.35;
        }

        .vaccine-onboarding-row .vaccine-date-field {
            flex: 1;
        }

        /* NÚT THÊM MŨI TIÊM */
        .vaccine-onboarding-add {
            width: 100%;
            padding: 11px;
            margin: 2px 0 17px;
            border: 1px dashed #b77aaa;
            border-radius: 10px;
            background: #fff8fc;
            color: #730364;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
        }

        /* NÚT XÓA MŨI TIÊM */
        .vaccine-onboarding-remove {
            width: 29px;
            height: 29px;
            flex-shrink: 0;
            border: none;
            border-radius: 50%;
            background: #ffe9f1;
            color: #730364;
            cursor: pointer;
            font-size: 16px;
            transform: translateY(-5px);
        }

        /* THÔNG BÁO LỖI */
        .vaccine-onboarding-error {
            color: #d12c57;
            font-size: 12px;
            line-height: 1.5;
            margin: 0 0 12px;
        }

        .vaccine-onboarding-note {
            display: flex;
            align-items: flex-start;
            justify-content: center;
            gap: 6px;

            padding: 0;
            margin: 13px 0 0;

            background: transparent;
            border: none;
            border-radius: 0;

            color: #730364;
            font-size: 11px;
            line-height: 1.6;
            text-align: left;
        }

        .vaccine-onboarding-note svg {
            flex-shrink: 0;
            width: 16px;
            height: 16px;
            margin-top: 1px;
        }

        /* CẢNH BÁO XÁC NHẬN */
        .vaccine-confirm-warning {
            padding: 13px;
            margin-bottom: 18px;
            border-radius: 12px;
            background: #fff5e9;
            color: #80551c;
            font-size: 12px;
            line-height: 1.6;
        }

        /* TRẠNG THÁI ĐANG LƯU */
        .vaccine-onboarding-loading {
            opacity: .65;
            pointer-events: none;
        }

        /* ================================
           DROPDOWN MŨI TIÊM CUSTOM
        ================================= */

        .vaccine-custom-select {
            position: relative;
            width: 100%;
        }

        .vaccine-select-trigger {
            width: 100%;
            height: 43px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 0 13px;
            border: 1px solid #ead7e5;
            border-radius: 30px;
            background: #fff;
            color: #730364;
            font-family: inherit;
            font-size: 11px;
            text-align: left;
            cursor: pointer;
        }

        .vaccine-select-trigger span {
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
        }

        .vaccine-select-trigger svg {
            width: 17px;
            height: 17px;
            flex-shrink: 0;
            transition: transform .2s ease;
        }

        .vaccine-custom-select.is-open .vaccine-select-trigger {
            border-color: #730364;
            box-shadow: 0 0 0 3px rgba(115, 3, 100, .08);
        }

        .vaccine-custom-select.is-open .vaccine-select-trigger svg {
            transform: rotate(180deg);
        }

        .vaccine-select-menu {
            position: fixed;
            top: 0;
            left: 0;
            z-index: 100010;

            display: none;
            width: 100%;
            min-width: 300px;
            max-width: 420px;

            max-height: min(320px, calc(100vh - 24px));
            overflow-y: auto;
            overflow-x: hidden;

            padding: 8px;

            border: 1px solid #f0d6e8;
            border-radius: 16px;
            background: #fff;
            box-shadow: 0 10px 28px rgba(75, 20, 65, .16);
        }

        .vaccine-custom-select.is-open .vaccine-select-menu {
            display: block;
            animation: vaccineMenuIn .16s ease;
        }

        @keyframes vaccineMenuIn {
            from {
                opacity: 0;
                transform: translateY(-5px);
            }

            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        .vaccine-select-option {
            display: block;
            width: 100%;
            min-height: 48px;

            padding: 12px 14px;
            margin: 2px 0;

            border: none;
            border-radius: 10px;
            background: transparent;

            color: #493044;
            font-family: inherit;
            font-size: 14px;
            font-weight: 500;
            line-height: 1.5;
            text-align: left;

            white-space: normal;
            overflow-wrap: break-word;
            cursor: pointer;

            transition: background .15s ease, color .15s ease;
        }

        .vaccine-select-option:hover {
            background: #fff1f8;
            color: #730364;
        }

        .vaccine-select-option.is-selected {
            background: #f9e8f4;
            color: #730364;
            font-weight: 700;
        }

        /* Thanh cuộn */
        .vaccine-select-menu::-webkit-scrollbar {
            width: 6px;
        }

        .vaccine-select-menu::-webkit-scrollbar-thumb {
            background: #d9b5d0;
            border-radius: 10px;
        }

        .vaccine-select-menu::-webkit-scrollbar-track {
            background: #fff5fb;
            border-radius: 10px;
        }

        /* ================================
           LỊCH CHỌN NGÀY CUSTOM
        ================================= */

        .vaccine-custom-date {
            position: relative;
            width: 100%;
        }

        .vaccine-date-trigger {
            width: 100%;
            height: 43px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 5px;
            padding: 0 10px;
            border: 1px solid #ead7e5;
            border-radius: 30px;
            background: #fff;
            color: #730364;
            font-family: inherit;
            font-size: 11px;
            cursor: pointer;
        }

        .vaccine-date-trigger svg {
            width: 17px;
            height: 17px;
            flex-shrink: 0;
            color: #730364;
        }

        .vaccine-date-trigger:focus,
        .vaccine-date-trigger.is-active {
            border-color: #730364;
            box-shadow: 0 0 0 3px rgba(115, 3, 100, .08);
            outline: none;
        }

        .vaccine-calendar {
            position: fixed;
            top: 0;
            left: 0;
            z-index: 100020;
            display: none;
            width: 270px;
            max-width: calc(100vw - 20px);
            padding: 14px;
            border: 1px solid #f0d6e8;
            border-radius: 20px;
            background: #fff;
            box-shadow: 0 12px 30px rgba(75, 20, 65, .16);
        }

        .vaccine-custom-date.is-open .vaccine-calendar {
            display: block;
            animation: vaccineMenuIn .16s ease;
        }

        .vaccine-calendar-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 14px;
        }

        .vaccine-calendar-month {
            color: #730364;
            font-size: 13px;
            font-weight: 700;
            text-transform: capitalize;
        }

        .vaccine-calendar-nav {
            width: 29px;
            height: 29px;
            display: flex;
            align-items: center;
            justify-content: center;
            border: none;
            border-radius: 50%;
            background: #fff0f8;
            color: #730364;
            font-size: 18px;
            cursor: pointer;
        }

        .vaccine-calendar-nav:disabled {
            opacity: .3;
            cursor: not-allowed;
        }

        .vaccine-calendar-grid {
            display: grid;
            grid-template-columns: repeat(7, minmax(0, 1fr));
            gap: 4px;
            text-align: center;
        }

        .vaccine-calendar-weekday {
            padding: 5px 0;
            color: #a58a9e;
            font-size: 9px;
            font-weight: 600;
        }

        .vaccine-calendar-day {
            aspect-ratio: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            border: none;
            border-radius: 50%;
            background: transparent;
            color: #493044;
            font-family: inherit;
            font-size: 11px;
            cursor: pointer;
        }

        .vaccine-calendar-day:hover:not(:disabled) {
            background: #fff0f8;
            color: #730364;
        }

        .vaccine-calendar-day.is-selected {
            background: #730364;
            color: #fff;
            font-weight: 700;
        }

        .vaccine-calendar-day.is-today:not(.is-selected) {
            border: 1px solid #730364;
            color: #730364;
            font-weight: 700;
        }

        .vaccine-calendar-day:disabled {
            color: #d8cbd4;
            cursor: not-allowed;
        }

        .vaccine-calendar-empty {
            visibility: hidden;
        }

        .vaccine-calendar-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: 12px;
            padding-top: 10px;
            border-top: 1px solid #f5e8f0;
        }

        .vaccine-calendar-footer button {
            border: none;
            background: transparent;
            color: #730364;
            font-family: inherit;
            font-size: 10px;
            font-weight: 600;
            cursor: pointer;
        }

        @media (max-width: 360px) {
            .vaccine-calendar {
                right: -35px;
            }

            .vaccine-select-trigger,
            .vaccine-date-trigger {
                font-size: 10px;
                padding-left: 9px;
                padding-right: 9px;
            }
        }

        /* MÀN HÌNH NHỎ */
        @media (max-width: 360px) {
            .vaccine-onboarding-modal {
                padding: 21px 15px;
            }

            .vaccine-onboarding-row {
                gap: 7px;
            }

            .vaccine-onboarding-field select,
            .vaccine-onboarding-field input {
                font-size: 10px;
                padding: 0 5px;
            }

            .vaccine-onboarding-actions {
                gap: 8px;
            }

            .vaccine-onboarding-btn {
                padding: 11px 6px;
                font-size: 11px;
            }
        }
    `;

    document.head.appendChild(style);
}

// Tạo popup
function createVaccineOnboardingPopup(app, child, onSaved) {
    injectVaccineOnboardingStyle();

    document.querySelector("#vaccine-onboarding-overlay")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "vaccine-onboarding-overlay";
    overlay.className = "vaccine-onboarding-overlay";

    overlay.innerHTML = `
        <div class="vaccine-onboarding-modal">
            <div class="vaccine-onboarding-content"></div>
        </div>
    `;

    document.body.appendChild(overlay);

    const modal = overlay.querySelector(".vaccine-onboarding-modal");
    const content = overlay.querySelector(".vaccine-onboarding-content");

    let options = [];

    const today = new Date();

    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0"),
    ].join("-");

    const birthDate = child?.date_of_birth
        ? String(child.date_of_birth).slice(0, 10)
        : "";
    // ========================================
    // MENU NỔI BÊN NGOÀI KHUNG POPUP
    // ========================================

    let activeFloatingPanel = null;

    function closeFloatingPanel() {
        if (!activeFloatingPanel) return;

        const { wrapper, trigger } = activeFloatingPanel;

        wrapper?.classList.remove("is-open");
        trigger?.setAttribute("aria-expanded", "false");

        const panel = activeFloatingPanel.panel;

        if (panel) {
            panel.style.top = "";
            panel.style.left = "";
            panel.style.width = "";
        }

        activeFloatingPanel = null;
    }

    function positionFloatingPanel() {
        if (!activeFloatingPanel) return;

        const { trigger, panel, type } = activeFloatingPanel;

        if (!trigger || !panel || !trigger.isConnected) {
            closeFloatingPanel();
            return;
        }

        const rect = trigger.getBoundingClientRect();
        const margin = 10;
        const gap = 7;

        const width = type === "calendar"
            ? Math.min(270, window.innerWidth - margin * 2)
            : Math.min(
                420,
                Math.max(rect.width, 320),
                window.innerWidth - margin * 2
            );

        panel.style.width = `${width}px`;

        const panelHeight = Math.min(
            panel.scrollHeight,
            type === "calendar"
                ? window.innerHeight - margin * 2
                : 210
        );

        let left = type === "calendar"
            ? rect.right - width
            : rect.left;

        left = Math.max(
            margin,
            Math.min(left, window.innerWidth - width - margin)
        );

        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;

        let top;

        if (spaceBelow >= panelHeight + gap + margin) {
            top = rect.bottom + gap;
        } else if (spaceAbove >= panelHeight + gap + margin) {
            top = rect.top - panelHeight - gap;
        } else if (spaceBelow >= spaceAbove) {
            top = rect.bottom + gap;
        } else {
            top = Math.max(margin, rect.top - panelHeight - gap);
        }

        top = Math.max(
            margin,
            Math.min(top, window.innerHeight - panelHeight - margin)
        );

        panel.style.left = `${left}px`;
        panel.style.top = `${top}px`;
    }

    function openFloatingPanel(trigger, wrapper, panel, type) {
        closeFloatingPanel();

        wrapper.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");

        activeFloatingPanel = {
            trigger,
            wrapper,
            panel,
            type,
        };

        positionFloatingPanel();
    }

    // Khi popup hoặc trang cuộn, menu vẫn bám theo nút được chọn
    window.addEventListener("scroll", positionFloatingPanel, true);
    window.addEventListener("resize", positionFloatingPanel);

    function showQuestion() {
        content.innerHTML = `
            <div class="vaccine-onboarding-icon">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#730364">
                    <path d="M3.9,11.18q-0.28-0.3-0.28-0.71T3.9,9.75l2.8-2.8L5.63,5.88l-0.3,0.3q-0.3,0.3-0.71,0.3T3.9,6.18Q3.63,5.9 3.63,5.47T3.9,4.77l2-2q0.3-0.3 0.71-0.3t0.71,0.3Q7.6,3.05 7.6,3.47T7.33,4.17l-0.3,0.3L8.1,5.55l2.8-2.8q0.3-0.3 0.71-0.3t0.71,0.3t0.3,0.71t-0.3,0.71L11.65,4.82l7.38,7.38q0.57,0.57 0.57,1.41t-0.57,1.41l-0.7,0.72l4.73,4.7H20.2l-3.3-3.3l-0.7,0.73q-0.57,0.57-1.41,0.57t-1.41-0.57L6,10.5L5.33,11.18q-0.3,0.28-0.71,0.28T3.9,11.18ZM7.4,9.1l7.38,7.38l2.83-2.85L16.1,12.1l-1.4,1.4q-0.3,0.27-0.71,0.29T13.3,13.52Q13,13.23 13,12.81t0.3-0.71l1.4-1.4L13.2,9.2l-1.4,1.4q-0.3,0.28-0.71,0.28T10.38,10.6Q10.1,10.3 10.1,9.89t0.27-0.71l1.4-1.4L10.25,6.25L7.4,9.1Zm0,0l2.85-2.85L7.4,9.1Z"/>
                </svg>
            </div>

            <h2 class="vaccine-onboarding-title">
                Khai báo lịch sử tiêm
            </h2>

            <p class="vaccine-onboarding-description">
                Bé đã từng tiêm vắc xin trước đây chưa?
            </p>

            <div class="vaccine-onboarding-actions">
                <button
                    class="vaccine-onboarding-btn vaccine-onboarding-secondary"
                    data-choice="no"
                >
                    Chưa tiêm lần nào
                </button>

                <button
                    class="vaccine-onboarding-btn vaccine-onboarding-primary"
                    data-choice="yes"
                >
                    Đã tiêm trước đó
                </button>
            </div>

            <div class="vaccine-onboarding-note">
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="1 1 18 18"
                    height="18px"
                    width="18px"
                    fill="#730364"
                    aria-hidden="true"
                >
                    <path d="M10.53,13.79q0.22-0.21 0.22-0.53t-0.21-0.54T10,12.5T9.47,12.71T9.25,13.25t0.21,0.54T10,14t0.54-0.21ZM9.25,11h1.5V6H9.25v5Zm0.76,7Q8.35,18 6.9,17.38T4.34,15.66T2.63,13.11T2,9.99T2.63,6.89T4.34,4.34T6.89,2.63T10.01,2t3.11,0.63t2.54,1.72t1.72,2.55T18,9.99T17.38,13.1t-1.72,2.55t-2.55,1.72T10.01,18ZM10,16.5q2.71,0 4.6-1.9T16.5,10T14.6,5.4T10,3.5T5.4,5.4T3.5,10t1.9,4.6T10,16.5ZM10,10Z"/>
                </svg>

                <span>
                    Thông tin này giúp App xây dựng lịch tiêm phù hợp cho bé.
                </span>
            </div>
        `;
    }

    function showError(message) {
        let error = content.querySelector(".vaccine-onboarding-error");

        if (!error) {
            error = document.createElement("p");
            error.className = "vaccine-onboarding-error";
            content.appendChild(error);
        }

        error.hidden = false;
        error.textContent = message;
    }

    function renderVaccineOptions() {
        return options.map((item) => `
            <option value="${item.regimen_dose_id}|${item.vaccine_id}">
                ${escapeHTML(item.display_name)}
            </option>
        `).join("");
    }

    function addRecordRow() {
        const rows = content.querySelector("#vaccine-onboarding-records");
        if (!rows) return;

        const row = document.createElement("div");
        row.className = "vaccine-onboarding-row";

        const vaccineOptionsHTML = options.map((item) => {
            const value = `${item.regimen_dose_id}|${item.vaccine_id}`;

            return `
                <button
                    type="button"
                    class="vaccine-select-option"
                    data-value="${escapeHTML(value)}"
                >
                    ${escapeHTML(item.display_name)}
                </button>
            `;
        }).join("");

        row.innerHTML = `
            <div class="vaccine-onboarding-field vaccine-name-field">
                <label>Tên mũi tiêm</label>

                <div class="vaccine-custom-select">
                    <input
                        type="hidden"
                        class="vaccine-record-select"
                        value=""
                    >

                    <button
                        type="button"
                        class="vaccine-select-trigger"
                        data-action="toggle-vaccine-select"
                        aria-expanded="false"
                    >
                        <span>Chọn mũi tiêm</span>

                        <svg viewBox="0 0 24 24" fill="none"
                            stroke="#730364" stroke-width="2"
                            stroke-linecap="round" stroke-linejoin="round">
                            <path d="m6 9 6 6 6-6"/>
                        </svg>
                    </button>

                    <div class="vaccine-select-menu">
                        ${vaccineOptionsHTML}
                    </div>
                </div>
            </div>

            <div class="vaccine-onboarding-field vaccine-date-field">
                <label>Ngày tiêm</label>

                <div class="vaccine-custom-date">
                    <input
                        type="hidden"
                        class="vaccine-record-date"
                        value=""
                    >

                    <button
                        type="button"
                        class="vaccine-date-trigger"
                        data-action="toggle-vaccine-calendar"
                        aria-expanded="false"
                    >
                        <span>Chọn ngày</span>

                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="1 1 18 18" height="18px" width="18px" fill="#730364"><path d="M4.5,18q-0.62,0-1.06-0.45T3,16.5V5.5Q3,4.9 3.44,4.45T4.5,4H6V2H7.5V4h5V2H14V4h1.5q0.62,0 1.06,0.45T17,5.5v11q0,0.6-0.44,1.05T15.5,18H4.5Zm0-1.5h11V9H4.5v7.5Zm0-9h11v-2H4.5v2Zm0,0v-2v2Z"/></svg>
                    </button>

                    <div class="vaccine-calendar"></div>
                </div>
            </div>

            <button
                type="button"
                class="vaccine-onboarding-remove"
                aria-label="Xóa mũi tiêm"
                data-action="remove"
            >×</button>
        `;

        rows.appendChild(row);
    }

    // ================================
    // RENDER LỊCH CHỌN NGÀY
    // ================================

    function renderCustomCalendar(dateWrapper, monthDate) {
        const calendar = dateWrapper.querySelector(".vaccine-calendar");
        const dateInput = dateWrapper.querySelector(".vaccine-record-date");

        if (!calendar || !dateInput) return;

        const year = monthDate.getFullYear();
        const month = monthDate.getMonth();

        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);

        // Chuyển Chủ nhật từ 0 thành 6 để tuần bắt đầu từ thứ Hai
        const startOffset = (firstDay.getDay() + 6) % 7;

        const selectedDate = dateInput.value;
        const todayDate = new Date(`${todayString}T00:00:00`);

        const minDate = birthDate
            ? new Date(`${birthDate}T00:00:00`)
            : null;

        const monthLabel = monthDate.toLocaleDateString("vi-VN", {
            month: "long",
            year: "numeric",
        });

        let daysHTML = "";

        for (let i = 0; i < startOffset; i++) {
            daysHTML += `<span class="vaccine-calendar-empty"></span>`;
        }

        for (let day = 1; day <= lastDay.getDate(); day++) {
            const date = new Date(year, month, day);

            const dateString = [
                year,
                String(month + 1).padStart(2, "0"),
                String(day).padStart(2, "0"),
            ].join("-");

            const isSelected = dateString === selectedDate;
            const isToday = dateString === todayString;

            const isDisabled =
                dateString > todayString ||
                (minDate && date < minDate);

            daysHTML += `
                <button
                    type="button"
                    class="vaccine-calendar-day
                        ${isSelected ? "is-selected" : ""}
                        ${isToday ? "is-today" : ""}"
                    data-action="choose-vaccine-date"
                    data-date="${dateString}"
                    ${isDisabled ? "disabled" : ""}
                >
                    ${day}
                </button>
            `;
        }

        const previousMonth = new Date(year, month - 1, 1);
        const nextMonth = new Date(year, month + 1, 1);

        const minMonth = minDate
            ? new Date(minDate.getFullYear(), minDate.getMonth(), 1)
            : null;

        const maxMonth = new Date(
            todayDate.getFullYear(),
            todayDate.getMonth(),
            1
        );

        calendar.innerHTML = `
            <div class="vaccine-calendar-header">
                <button
                    type="button"
                    class="vaccine-calendar-nav"
                    data-action="calendar-prev"
                    ${minMonth && previousMonth < minMonth ? "disabled" : ""}
                >‹</button>

                <span class="vaccine-calendar-month">
                    ${escapeHTML(monthLabel)}
                </span>

                <button
                    type="button"
                    class="vaccine-calendar-nav"
                    data-action="calendar-next"
                    ${nextMonth > maxMonth ? "disabled" : ""}
                >›</button>
            </div>

            <div class="vaccine-calendar-grid">
                ${["T2", "T3", "T4", "T5", "T6", "T7", "CN"]
                .map(day => `
                        <span class="vaccine-calendar-weekday">${day}</span>
                    `).join("")}

                ${daysHTML}
            </div>

            <div class="vaccine-calendar-footer">
                <button type="button" data-action="calendar-today">
                    Hôm nay
                </button>

                <button type="button" data-action="calendar-close">
                    Đóng
                </button>
            </div>
        `;

        dateWrapper.dataset.year = String(year);
        dateWrapper.dataset.month = String(month);
    }

    // ================================
    // TỰ ĐỘNG THÊM HÀNG TIẾP THEO
    // ================================

    function autoAddNextRecordRow() {
        const rows = content.querySelector("#vaccine-onboarding-records");
        if (!rows) return;

        const allRows = [
            ...rows.querySelectorAll(".vaccine-onboarding-row"),
        ];

        if (!allRows.length) {
            addRecordRow();
            return;
        }

        const lastRow = allRows[allRows.length - 1];

        const vaccineSelect = lastRow.querySelector(
            ".vaccine-record-select"
        );

        const dateInput = lastRow.querySelector(
            ".vaccine-record-date"
        );

        // Chỉ tạo hàng mới khi cả tên mũi tiêm và ngày tiêm đã được điền
        if (vaccineSelect?.value && dateInput?.value) {
            addRecordRow();
        }
    }

    // ================================
    // ĐÓNG CÁC DROPDOWN / LỊCH ĐANG MỞ
    // ================================

    function closeAllPickers(exceptElement = null) {
        content.querySelectorAll(
            ".vaccine-custom-select.is-open, .vaccine-custom-date.is-open"
        ).forEach((element) => {
            if (element === exceptElement) return;

            element.classList.remove("is-open");

            const trigger = element.querySelector(
                ".vaccine-select-trigger, .vaccine-date-trigger"
            );

            if (trigger) {
                trigger.setAttribute("aria-expanded", "false");
                trigger.classList.remove("is-active");
            }
        });
    }

    // ================================
    // HIỂN THỊ FORM LỊCH SỬ TIÊM
    // ================================

    async function showHistoryForm() {
        content.innerHTML = `
            <h2 class="vaccine-onboarding-title">
                Lịch sử tiêm của bé
            </h2>

            <p class="vaccine-onboarding-description">
                Bố mẹ hãy chọn các mũi bé đã tiêm và ngày tiêm thực tế.
            </p>

            <div id="vaccine-onboarding-records"></div>

            <p class="vaccine-onboarding-error" hidden></p>

            <div class="vaccine-onboarding-actions">
                <button
                    type="button"
                    class="vaccine-onboarding-btn vaccine-onboarding-back"
                    data-action="back"
                >
                    Quay lại
                </button>

                <button
                    type="button"
                    class="vaccine-onboarding-btn vaccine-onboarding-primary"
                    data-action="review"
                >
                    Tiếp tục
                </button>
            </div>

            <div class="vaccine-onboarding-note">
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="1 1 18 18"
                    width="18px"
                    height="18px"
                    fill="#730364"
                    aria-hidden="true"
                >
                    <path d="M10.53,13.79q0.22-0.21 0.22-0.53t-0.21-0.54T10,12.5T9.47,12.71T9.25,13.25t0.21,0.54T10,14t0.54-0.21ZM9.25,11h1.5V6H9.25v5Zm0.76,7Q8.35,18 6.9,17.38T4.34,15.66T2.63,13.11T2,9.99T2.63,6.89T4.34,4.34T6.89,2.63T10.01,2t3.11,0.63t2.54,1.72t1.72,2.55T18,9.99T17.38,13.1t-1.72,2.55t-2.55,1.72T10.01,18ZM10,16.5q2.71,0 4.6-1.9T16.5,10T14.6,5.4T10,3.5T5.4,5.4T3.5,10t1.9,4.6T10,16.5ZM10,10Z"/>
                </svg>

                <span>
                    Chỉ nhập những mũi bé đã thực sự được tiêm.
                    Ngày dự kiến các mũi tiếp theo sẽ do App tự tính.
                </span>
            </div>
        `;

        try {
            const result = await fetchAPI("/vaccines/history-options");
            options = result?.options || [];

            if (!options.length) {
                showError("Hiện chưa có danh sách mũi tiêm để khai báo.");
                return;
            }

            addRecordRow();

        } catch (error) {
            showError(error.message);
        }
    }

    // ================================
    // MÀN HÌNH XÁC NHẬN
    // ================================

    function showConfirmation(payload, previousScreen) {
        content.innerHTML = `
            <div class="vaccine-onboarding-icon">!</div>

            <h2 class="vaccine-onboarding-title">
                Bố mẹ xác nhận thông tin?
            </h2>

            <p class="vaccine-onboarding-description">
                Vui lòng kiểm tra kỹ trước khi lưu khai báo lịch sử tiêm.
            </p>

            <div class="vaccine-confirm-warning">
                <strong>Lưu ý:</strong> Sau khi khai báo, thông tin lịch sử
                tiêm sẽ không thể tự ý thay đổi. Bố mẹ hãy chắc chắn
                rằng thông tin đã chính xác.
            </div>

            <p class="vaccine-onboarding-error" hidden></p>

            <div class="vaccine-onboarding-actions">
                <button
                    class="vaccine-onboarding-btn vaccine-onboarding-secondary"
                    data-action="return-form"
                >
                    Kiểm tra lại
                </button>

                <button
                    class="vaccine-onboarding-btn vaccine-onboarding-primary"
                    data-action="confirm-save"
                >
                    Xác nhận lưu
                </button>

            </div>
        `;

        content.dataset.payload = JSON.stringify(payload);
        content.dataset.previousScreen = previousScreen;
    }

    // ================================
    // KIỂM TRA LỊCH SỬ TIÊM
    // ================================

    function reviewHistory() {
        const allRows = [
            ...content.querySelectorAll(".vaccine-onboarding-row"),
        ];

        const records = [];

        for (const row of allRows) {
            const selected = row.querySelector(
                ".vaccine-record-select"
            ).value;

            const administeredDate = row.querySelector(
                ".vaccine-record-date"
            ).value;

            // Bỏ qua hàng cuối hoàn toàn trống
            if (!selected && !administeredDate) {
                continue;
            }

            // Nếu chỉ điền một trong hai trường thì báo lỗi
            if (!selected || !administeredDate) {
                showError(
                    "Vui lòng chọn đầy đủ tên mũi tiêm và ngày đã tiêm."
                );
                return;
            }

            if (administeredDate > todayString) {
                showError("Ngày tiêm không được nằm trong tương lai.");
                return;
            }

            if (birthDate && administeredDate < birthDate) {
                showError("Ngày tiêm không được trước ngày sinh của bé.");
                return;
            }

            const [regimenDoseId, vaccineId] = selected.split("|");

            records.push({
                regimen_dose_id: Number(regimenDoseId),
                vaccine_id: Number(vaccineId),
                administered_date: administeredDate,
            });
        }

        if (!records.length) {
            showError("Vui lòng nhập ít nhất một mũi tiêm.");
            return;
        }

        const uniqueDoseIds = new Set(
            records.map((item) => item.regimen_dose_id)
        );

        if (uniqueDoseIds.size !== records.length) {
            showError("Bố mẹ không thể chọn trùng một mũi tiêm.");
            return;
        }

        showConfirmation({
            has_previous_vaccinations: true,
            records,
        }, "history");
    }

    // ================================
    // LƯU KHAI BÁO
    // ================================

    async function saveOnboarding(payload) {
        const saveButton = content.querySelector(
            '[data-action="confirm-save"]'
        );

        if (saveButton) {
            saveButton.disabled = true;
            saveButton.textContent = "Đang lưu...";
        }

        modal.classList.add("vaccine-onboarding-loading");

        try {
            await postVaccineAPI("/vaccines/onboarding", payload);

            // Chỉ đóng popup sau khi backend xác nhận lưu thành công
            overlay.remove();

            if (typeof onSaved === "function") {
                try {
                    await onSaved();
                } catch (refreshError) {
                    console.error(
                        "Đã lưu khai báo nhưng không tải lại được lịch tiêm:",
                        refreshError
                    );
                }
            }

        } catch (error) {
            modal.classList.remove("vaccine-onboarding-loading");

            if (saveButton) {
                saveButton.disabled = false;
                saveButton.textContent = "Tôi chắc chắn, xác nhận lưu";
            }

            showError(error.message);
        }
    }

    // ================================
    // KHÔI PHỤC FORM SAU KHI QUAY LẠI
    // ================================

    async function restoreHistoryForm(payload) {
        await showHistoryForm();

        const records = payload.records || [];

        // Thêm đủ số hàng để chứa các bản ghi đã lưu tạm
        for (let index = 1; index < records.length; index++) {
            addRecordRow();
        }

        const updatedRows = [
            ...content.querySelectorAll(".vaccine-onboarding-row"),
        ];

        records.forEach((record, index) => {
            const row = updatedRows[index];
            if (!row) return;

            const selectedValue =
                `${record.regimen_dose_id}|${record.vaccine_id}`;

            const selectInput = row.querySelector(
                ".vaccine-record-select"
            );

            const dateInput = row.querySelector(
                ".vaccine-record-date"
            );

            const selectTrigger = row.querySelector(
                ".vaccine-select-trigger span"
            );

            const dateTrigger = row.querySelector(
                ".vaccine-date-trigger span"
            );

            selectInput.value = selectedValue;
            dateInput.value = record.administered_date;

            // Khôi phục tên mũi tiêm trên dropdown
            const selectedOption = options.find((item) =>
                String(item.regimen_dose_id) ===
                String(record.regimen_dose_id) &&
                String(item.vaccine_id) ===
                String(record.vaccine_id)
            );

            if (selectTrigger) {
                selectTrigger.textContent =
                    selectedOption?.display_name || "Chọn mũi tiêm";
            }

            // Khôi phục ngày trên nút lịch
            if (dateTrigger) {
                dateTrigger.textContent = formatDate(
                    record.administered_date
                );
            }
        });

        // Đảm bảo luôn có một hàng trống ở cuối
        const rows = [
            ...content.querySelectorAll(".vaccine-onboarding-row"),
        ];

        const lastRow = rows[rows.length - 1];

        if (
            lastRow &&
            (
                lastRow.querySelector(".vaccine-record-select").value ||
                lastRow.querySelector(".vaccine-record-date").value
            )
        ) {
            addRecordRow();
        }
    }

    // ================================
    // SỰ KIỆN CHANGE
    // PHẢI ĐẶT NGOÀI CLICK LISTENER
    // ================================

    content.addEventListener("change", (event) => {
        const target = event.target;

        if (
            !target.matches(
                ".vaccine-record-select, .vaccine-record-date"
            )
        ) {
            return;
        }

        const row = target.closest(".vaccine-onboarding-row");

        const rows = [
            ...content.querySelectorAll(".vaccine-onboarding-row"),
        ];

        // Chỉ xử lý khi thay đổi trong hàng cuối cùng
        if (!row || row !== rows[rows.length - 1]) {
            return;
        }

        autoAddNextRecordRow();

        // Xóa thông báo lỗi cũ khi bố mẹ tiếp tục nhập
        const error = content.querySelector(
            ".vaccine-onboarding-error"
        );

        if (error) {
            error.hidden = true;
            error.textContent = "";
        }
    });

    // ================================
    // SỰ KIỆN CLICK TRONG POPUP
    // ================================

    // ========================================
    // TỰ ĐỘNG THÊM HÀNG KHI ĐIỀN ĐỦ
    // ========================================

    content.addEventListener("change", (event) => {
        const target = event.target;

        if (
            !target.matches(
                ".vaccine-record-select, .vaccine-record-date"
            )
        ) {
            return;
        }

        const row = target.closest(".vaccine-onboarding-row");

        const rows = [
            ...content.querySelectorAll(".vaccine-onboarding-row"),
        ];

        if (!row || row !== rows[rows.length - 1]) return;

        autoAddNextRecordRow();

        const error = content.querySelector(
            ".vaccine-onboarding-error"
        );

        if (error) {
            error.hidden = true;
            error.textContent = "";
        }
    });

    // ========================================
    // BẮT SỰ KIỆN CLICK
    // ========================================

    content.addEventListener("click", async (event) => {
        const button = event.target.closest("button");

        // Click bên ngoài menu đang mở thì đóng menu
        if (
            activeFloatingPanel &&
            !activeFloatingPanel.panel.contains(event.target) &&
            !activeFloatingPanel.trigger.contains(event.target)
        ) {
            closeFloatingPanel();
        }

        if (!button) return;

        const choice = button.dataset.choice;
        const action = button.dataset.action;

        // ====================================
        // CHỌN CÓ LỊCH SỬ TIÊM
        // ====================================

        if (choice === "yes") {
            closeFloatingPanel();
            await showHistoryForm();
            return;
        }

        if (choice === "no") {
            closeFloatingPanel();

            showConfirmation({
                has_previous_vaccinations: false,
                records: [],
            }, "question");

            return;
        }

        // ====================================
        // MỞ / ĐÓNG DROPDOWN
        // ====================================

        if (action === "toggle-vaccine-select") {
            const wrapper = button.closest(".vaccine-custom-select");
            const menu = wrapper?.querySelector(".vaccine-select-menu");

            if (!wrapper || !menu) return;

            if (
                activeFloatingPanel?.wrapper === wrapper
            ) {
                closeFloatingPanel();
                return;
            }

            openFloatingPanel(
                button,
                wrapper,
                menu,
                "select"
            );

            return;
        }

        // ====================================
        // CHỌN MŨI TIÊM
        // ====================================

        if (button.classList.contains("vaccine-select-option")) {
            const wrapper = button.closest(".vaccine-custom-select");

            if (!wrapper) return;

            const hiddenInput = wrapper.querySelector(
                ".vaccine-record-select"
            );

            const trigger = wrapper.querySelector(
                ".vaccine-select-trigger"
            );

            if (!hiddenInput || !trigger) return;

            hiddenInput.value = button.dataset.value || "";

            trigger.querySelector("span").textContent =
                button.textContent.trim();

            wrapper.querySelectorAll(".vaccine-select-option")
                .forEach((option) => {
                    option.classList.toggle(
                        "is-selected",
                        option.dataset.value === hiddenInput.value
                    );
                });

            closeFloatingPanel();

            hiddenInput.dispatchEvent(
                new Event("change", { bubbles: true })
            );

            return;
        }

        // ====================================
        // MỞ LỊCH CHỌN NGÀY
        // ====================================

        if (action === "toggle-vaccine-calendar") {
            const wrapper = button.closest(".vaccine-custom-date");
            const calendar = wrapper?.querySelector(".vaccine-calendar");

            if (!wrapper || !calendar) return;

            if (
                activeFloatingPanel?.wrapper === wrapper
            ) {
                closeFloatingPanel();
                return;
            }

            const currentValue = wrapper.querySelector(
                ".vaccine-record-date"
            )?.value;

            const initialDate = currentValue
                ? new Date(`${currentValue}T00:00:00`)
                : new Date();

            renderCustomCalendar(wrapper, initialDate);

            openFloatingPanel(
                button,
                wrapper,
                calendar,
                "calendar"
            );

            return;
        }

        // ====================================
        // CHỌN NGÀY TRÊN LỊCH
        // ====================================

        if (action === "choose-vaccine-date") {
            const wrapper = button.closest(".vaccine-custom-date");

            if (!wrapper) return;

            const dateInput = wrapper.querySelector(
                ".vaccine-record-date"
            );

            const trigger = wrapper.querySelector(
                ".vaccine-date-trigger"
            );

            if (!dateInput || !trigger) return;

            dateInput.value = button.dataset.date || "";

            trigger.querySelector("span").textContent =
                formatDate(dateInput.value);

            closeFloatingPanel();

            dateInput.dispatchEvent(
                new Event("change", { bubbles: true })
            );

            return;
        }

        // ====================================
        // CHUYỂN THÁNG TRÊN LỊCH
        // ====================================

        if (
            action === "calendar-prev" ||
            action === "calendar-next"
        ) {
            const wrapper = button.closest(".vaccine-custom-date");

            if (!wrapper) return;

            const year = Number(wrapper.dataset.year);
            const month = Number(wrapper.dataset.month);

            const direction = action === "calendar-prev" ? -1 : 1;

            const nextMonth = new Date(
                year,
                month + direction,
                1
            );

            renderCustomCalendar(wrapper, nextMonth);

            const calendar = wrapper.querySelector(
                ".vaccine-calendar"
            );

            if (activeFloatingPanel) {
                activeFloatingPanel.panel = calendar;
                positionFloatingPanel();
            }

            return;
        }

        // ====================================
        // CHỌN HÔM NAY
        // ====================================

        if (action === "calendar-today") {
            const wrapper = button.closest(".vaccine-custom-date");

            if (!wrapper) return;

            const dateInput = wrapper.querySelector(
                ".vaccine-record-date"
            );

            const trigger = wrapper.querySelector(
                ".vaccine-date-trigger"
            );

            if (!dateInput || !trigger) return;

            dateInput.value = todayString;

            trigger.querySelector("span").textContent =
                formatDate(todayString);

            closeFloatingPanel();

            dateInput.dispatchEvent(
                new Event("change", { bubbles: true })
            );

            return;
        }

        // ====================================
        // ĐÓNG LỊCH
        // ====================================

        if (action === "calendar-close") {
            closeFloatingPanel();
            return;
        }

        // ====================================
        // QUAY LẠI
        // ====================================

        if (action === "back") {
            closeFloatingPanel();
            showQuestion();
            return;
        }

        // ====================================
        // XÓA DÒNG
        // ====================================

        if (action === "remove") {
            closeFloatingPanel();

            button.closest(".vaccine-onboarding-row")?.remove();

            const rows = content.querySelector(
                "#vaccine-onboarding-records"
            );

            if (
                rows &&
                !rows.querySelector(".vaccine-onboarding-row")
            ) {
                addRecordRow();
            }

            autoAddNextRecordRow();
            return;
        }

        // ====================================
        // KIỂM TRA THÔNG TIN
        // ====================================

        if (action === "review") {
            closeFloatingPanel();
            reviewHistory();
            return;
        }

        // ====================================
        // QUAY LẠI FORM VÀ KHÔI PHỤC DỮ LIỆU
        // ====================================

        if (action === "return-form") {
            closeFloatingPanel();

            const payload = JSON.parse(
                content.dataset.payload || "{}"
            );

            if (content.dataset.previousScreen === "history") {
                await showHistoryForm();

                payload.records?.forEach((record, index) => {
                    if (index > 0) {
                        addRecordRow();
                    }
                });

                const updatedRows = [
                    ...content.querySelectorAll(".vaccine-onboarding-row"),
                ];

                payload.records?.forEach((record, index) => {
                    const row = updatedRows[index];

                    if (!row) return;

                    const select = row.querySelector(
                        ".vaccine-record-select"
                    );

                    const date = row.querySelector(
                        ".vaccine-record-date"
                    );

                    const selectTrigger = row.querySelector(
                        ".vaccine-select-trigger span"
                    );

                    const dateTrigger = row.querySelector(
                        ".vaccine-date-trigger span"
                    );

                    const selectedValue =
                        `${record.regimen_dose_id}|${record.vaccine_id}`;

                    select.value = selectedValue;
                    date.value = record.administered_date;

                    const selectedOption = options.find((item) =>
                        `${item.regimen_dose_id}|${item.vaccine_id}` === selectedValue
                    );

                    if (selectedOption && selectTrigger) {
                        selectTrigger.textContent =
                            selectedOption.display_name;
                    }

                    if (dateTrigger) {
                        dateTrigger.textContent =
                            formatDate(record.administered_date);
                    }
                });

                const rows = [
                    ...content.querySelectorAll(".vaccine-onboarding-row"),
                ];

                const lastRow = rows[rows.length - 1];

                if (
                    lastRow &&
                    (
                        lastRow.querySelector(".vaccine-record-select").value ||
                        lastRow.querySelector(".vaccine-record-date").value
                    )
                ) {
                    addRecordRow();
                }

            } else {
                showQuestion();
            }

            return;
        }

        // ====================================
        // XÁC NHẬN LƯU
        // ====================================

        if (action === "confirm-save") {
            closeFloatingPanel();

            const payload = JSON.parse(
                content.dataset.payload || "{}"
            );

            await saveOnboarding(payload);
        }
    });

    showQuestion();
}

// ================================
// HIỂN THỊ THÔNG TIN BÉ
// ================================

function renderChildInfo(childData, app) {
    const nameElement = app.querySelector(
        ".TRANG-TIM-CHNG .thng-tin-b .n-i-dung"
    );

    const statusElement = app.querySelector(
        ".TRANG-TIM-CHNG .thng-tin-b .n-i-dung-2"
    );

    const child = childData?.child || childData;

    if (nameElement) {
        nameElement.textContent = child?.full_name || "Bé yêu";
    }

    if (statusElement) {
        const dateOfBirth = child?.date_of_birth
            ? formatDate(child.date_of_birth)
            : "Chưa cập nhật ngày sinh";

        const gender = child?.gender === "male"
            ? "Nam"
            : child?.gender === "female"
                ? "Nữ"
                : child?.gender || "Chưa cập nhật giới tính";

        statusElement.textContent = `${dateOfBirth} • ${gender}`;
    }
}

// ================================
// HIỂN THỊ MŨI TIÊM SẮP TỚI
// ================================

function renderUpcoming(data, app) {
    const upcoming = data?.summary?.upcoming ?? null;

    const titleElement = app.querySelector(".hero-card .p");
    const dateElement = app.querySelector(".hero-card time");
    const daysElement = app.querySelector(".hero-card .text-wrapper-3");
    const pillElement = app.querySelector(".hero-card .pill-coming");

    if (!upcoming) {
        if (titleElement) {
            titleElement.textContent = "Chưa có mũi tiêm sắp tới";
        }

        if (dateElement) {
            dateElement.textContent = "Chưa xác định";
            dateElement.removeAttribute("datetime");
        }

        if (daysElement) {
            daysElement.textContent = "Không có lịch sắp tới";
        }

        if (pillElement) {
            pillElement.setAttribute(
                "aria-label",
                "Không có lịch sắp tới"
            );
        }

        return;
    }

    const vaccineNames = (upcoming.vaccines || [])
        .map((vaccine) => vaccine.vaccine_name)
        .filter(Boolean);

    if (titleElement) {
        titleElement.textContent =
            vaccineNames.join(" + ") ||
            upcoming.regimen_name ||
            "Mũi tiêm sắp tới";
    }

    if (dateElement) {
        dateElement.textContent = formatDate(upcoming.scheduled_date);
        dateElement.dateTime = upcoming.scheduled_date || "";
    }

    let remainingText = "";

    if (upcoming.days_remaining === 0) {
        remainingText = "Hôm nay";
    } else if (upcoming.days_remaining === 1) {
        remainingText = "Còn 1 ngày";
    } else {
        remainingText = `Còn ${upcoming.days_remaining} ngày`;
    }

    if (daysElement) {
        daysElement.textContent = remainingText;
    }

    if (pillElement) {
        pillElement.setAttribute("aria-label", remainingText);
    }
}

// ================================
// TẠO THẺ LỊCH TIÊM
// ================================


function createScheduleCard(schedule, template) {
    const card = template.cloneNode(true);

    const titleElement = card.querySelector(".text-wrapper-7");
    const descriptionElement = card.querySelector(".text-wrapper-8");

    const oldBadge = card.querySelector(
        ".pill-done, .pill-due, .pill-pending, .pill-upcoming, .pill-waiting, .div-wrapper"
    );

    const detailButton = card.querySelector(".chevron-right");

    const vaccineNames = (schedule.vaccines || [])
        .map((vaccine) => vaccine.vaccine_name)
        .filter(Boolean);

    const title = vaccineNames.length
        ? vaccineNames.join(" + ")
        : schedule.regimen_name || "Mũi tiêm";

    const description = (schedule.vaccines || [])
        .map((vaccine) => vaccine.disease_prevented)
        .filter(Boolean)
        .join("; ");

    if (titleElement) {
        titleElement.textContent = title;
    }

    if (descriptionElement) {
        descriptionElement.textContent =
            description || schedule.age_note || "Thông tin đang cập nhật";
    }

    const statusInfo = getStatusInfo(
        schedule.is_postponed
            ? "postponed"
            : schedule.display_status || schedule.status
    );

    if (oldBadge) {
        const newBadge = document.createElement("div");
        newBadge.className = statusInfo.className;

        const badgeText = document.createElement("div");
        badgeText.className = statusInfo.textClass;
        badgeText.textContent = statusInfo.text;

        newBadge.appendChild(badgeText);
        oldBadge.replaceWith(newBadge);
    }

    card.dataset.scheduleId = schedule.schedule_id ?? "";
    card.dataset.regimenDoseId = schedule.regimen_dose_id ?? "";
    card.dataset.status = schedule.status ?? "";

    if (detailButton) {
        detailButton.setAttribute(
            "aria-label",
            `Cập nhật trạng thái ${title}`
        );

        detailButton.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();

            openUpdateVaccineStatusPopup(schedule);
        });
    }

    return card;
}


// ================================
// CẬP NHẬT CHIỀU CAO KHUNG
// ================================

function updateVaccineBoardHeight(app) {
    const container = app.querySelector(".TRANG-TIM-CHNG");
    const scheduleSection = container?.querySelector(".schedule-section");

    if (!container || !scheduleSection) return;

    const sectionBottom =
        scheduleSection.offsetTop + scheduleSection.offsetHeight;

    // Chừa khoảng trống phía dưới để không bị bottom nav che
    const bottomSpacing = 100;

    const requiredHeight = Math.ceil(sectionBottom + bottomSpacing);

    container.style.height = "auto";
    container.style.minHeight = `${Math.max(1039, requiredHeight)}px`;
}

function scheduleHeightUpdate(app) {
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            updateVaccineBoardHeight(app);
        });
    });
}

// ================================
// HIỂN THỊ DANH SÁCH LỊCH TIÊM
// ================================


function renderScheduleList(data, app) {
    const scheduleList = app.querySelector(".schedule-list");

    if (!scheduleList) return;

    // Lấy HTML mẫu trước khi xóa danh sách
    if (!scheduleCardTemplateHTML) {
        const existingTemplate = scheduleList.querySelector(".div-2");

        if (existingTemplate) {
            scheduleCardTemplateHTML = existingTemplate.outerHTML;
        }
    }

    const schedules = Array.isArray(data?.schedules)
        ? data.schedules
        : [];

    app.__vaccineSchedules = schedules;

    console.log("===== KIỂM TRA DANH SÁCH TIÊM =====");
    console.log("Tổng số mũi API trả về:", schedules.length);

    scheduleList.innerHTML = "";

    if (!data) {
        scheduleList.innerHTML = `
            <p class="schedule-empty">
                Chưa tải được dữ liệu lịch tiêm. Vui lòng thử tải lại trang.
            </p>
        `;
    } else if (schedules.length === 0) {
        scheduleList.innerHTML = `
            <p class="schedule-empty">
                Chưa có dữ liệu lịch tiêm chủng.
            </p>
        `;
    } else if (!scheduleCardTemplateHTML) {
        scheduleList.innerHTML = `
            <p class="schedule-empty">
                Không tìm thấy mẫu hiển thị lịch tiêm (.div-2).
            </p>
        `;
    } else {
        const wrapper = document.createElement("div");
        wrapper.innerHTML = scheduleCardTemplateHTML;

        const template = wrapper.firstElementChild;

        schedules.forEach((schedule) => {
            const card = createScheduleCard(schedule, template);
            scheduleList.appendChild(card);
        });
    }

    // GẮN SỰ KIỆN CHO MŨI TÊN PHÍA TRÊN
    const heroArrow = app.querySelector(
        ".hero-actions .vector-wrapper"
    );

    if (heroArrow && !heroArrow.dataset.popupBound) {
        heroArrow.dataset.popupBound = "true";

        heroArrow.addEventListener("click", () => {
            const currentSchedules = app.__vaccineSchedules || [];

            const targetSchedule =
                currentSchedules.find(item =>
                    item.is_upcoming &&
                    !item.is_postponed &&
                    (item.display_status || item.status) !== "completed"
                ) ||
                currentSchedules.find(item =>
                    !item.is_postponed &&
                    (item.display_status || item.status) !== "completed"
                );

            if (!targetSchedule) {
                console.log("Không có mũi tiêm phù hợp để cập nhật.");
                return;
            }

            openUpdateVaccineStatusPopup(targetSchedule);
        });
    }

    scheduleHeightUpdate(app);
}

// ================================
// HIỂN THỊ LỖI
// ================================

function renderLoadError(error, app) {
    console.error("Lỗi tải dữ liệu:", error);

    const scheduleList = app.querySelector(".schedule-list");

    if (scheduleList) {
        scheduleList.innerHTML = `
            <p class="schedule-empty">
                ${escapeHTML(error.message)}
            </p>
        `;
    }

    scheduleHeightUpdate(app);
}

// ================================
// TRANG SỔ TIÊM CHỦNG
// ================================

export async function renderVaccineBoard() {
    const app = document.querySelector("#app");

    if (!app) return;

    const parser = new DOMParser();
    const html = parser.parseFromString(vaccineBoardHTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    // Tạo popup cập nhật trạng thái tiêm
    createUpdateVaccineStatusPopup();

    // Lưu lại mẫu thẻ lịch tiêm từ HTML ban đầu
    scheduleCardTemplateHTML = null;

    const initialScheduleList = app.querySelector(".schedule-list");
    const initialTemplate = initialScheduleList?.querySelector(".div-2");

    if (initialTemplate) {
        scheduleCardTemplateHTML = initialTemplate.outerHTML;
    }

    // ================================
    // CÁC NÚT TRUY CẬP NHANH
    // ================================

    const actionButtons = app.querySelectorAll(".quick-actions .action");

    actionButtons[0]?.addEventListener("click", async () => {
        const { renderSchedule } = await import("../schedule/schedule.js");
        renderSchedule();
        window.location.hash = "#schedule";
    });

    actionButtons[1]?.addEventListener("click", async () => {
        const { renderVaccineInf } = await import("../vaccine-inf/vaccine-inf.js");
        renderVaccineInf();
        window.location.hash = "#vaccine-inf";
    });

    actionButtons[2]?.addEventListener("click", async () => {
        const { renderVaccineBook } = await import("../vaccine-book/vaccine-book.js");
        renderVaccineBook();
    });

    actionButtons[3]?.addEventListener("click", async () => {
        const { renderClinic } = await import("../clinic/clinic.js");
        renderClinic();
        window.location.hash = "#clinic";
    });

    // ================================
    // BOTTOM NAVIGATION
    // ================================

    renderBottomNav(document.body, "vaccination", async (tabId) => {
        switch (tabId) {
            case "ai": {
                const { renderAIAssistant } = await import(
                    "../../ai-assistant/ai-assistant.js"
                );

                renderAIAssistant();
                window.location.hash = "#ai";
                break;
            }

            case "growth": {
                const { renderGrowth } = await import(
                    "../../growth/growth-board/growth.js"
                );

                renderGrowth();
                window.location.hash = "#growth";
                break;
            }

            case "profile": {
                const { renderProfile } = await import(
                    "../../profile/profile.js"
                );

                renderProfile();
                window.location.hash = "#profile";
                break;
            }

            case "home": {
                const { renderHome } = await import(
                    "../../home/home.js"
                );
                renderHome();
                window.location.hash = "#home";
                break;
            }
        }
    });

    window.location.hash = "#vaccination";

    // ================================
    // TẢI THÔNG TIN BÉ VÀ LỊCH TIÊM ĐỘC LẬP
    // ================================

    // 1. TẢI THÔNG TIN BÉ
    try {
        const childData = await getChildInfo();
        renderChildInfo(childData, app);

    } catch (error) {
        console.error("Lỗi tải thông tin bé:", error);
    }

    // 2. TẢI LỊCH TIÊM
    try {
        const scheduleData = await getVaccineSchedule();

        console.log("===== KIỂM TRA API TIÊM CHỦNG =====");
        console.log("SCHEDULE DATA:", scheduleData);
        console.log(
            "ONBOARDING:",
            scheduleData?.onboarding_completed
        );
        console.log(
            "SCHEDULES:",
            scheduleData?.schedules
        );

        if (!scheduleData) {
            renderScheduleList(null, app);
            scheduleHeightUpdate(app);
            return;
        }

        renderUpcoming(scheduleData, app);
        renderScheduleList(scheduleData, app);

        // Chỉ mở popup khi backend xác nhận bé chưa khai báo
        if (scheduleData.onboarding_completed === false) {
            createVaccineOnboardingPopup(
                app,
                scheduleData.child || null,
                async () => {
                    // Tải lại lịch tiêm sau khi khai báo thành công
                    const updatedData = await getVaccineSchedule();

                    if (!updatedData) {
                        throw new Error(
                            "Đã lưu khai báo nhưng API lịch tiêm trả về null."
                        );
                    }

                    renderUpcoming(updatedData, app);
                    renderScheduleList(updatedData, app);
                    scheduleHeightUpdate(app);
                }
            );
        }

        scheduleHeightUpdate(app);

    } catch (error) {
        renderLoadError(error, app);
    }
}



function createUpdateVaccineStatusPopup() {
    const app = document.querySelector("#app");

    if (!app) return;
    if (app.querySelector("#update-vaccine-status-popup")) return;

    const popupHTML = `
        <div id="update-vaccine-status-popup" style="
            position:fixed;
            inset:0;
            z-index:99999;
            display:none;
            align-items:center;
            justify-content:center;
            padding:16px;
            background:rgba(40,15,38,.35);
            backdrop-filter:blur(3px);
            font-family:Montserrat,sans-serif;
        ">
            <div style="
                width:100%;
                max-width:390px;
                max-height:90vh;
                overflow-y:auto;
                box-sizing:border-box;
                padding:16px;
                background:#fff;
                border-radius:50px;
                box-shadow:0 12px 40px rgba(115,3,100,.13);
                color:#730364;
            ">

                <!-- THẺ THÔNG TIN VACCINE -->
                <div style="
                    background:#fff0fa;
                    border:1px solid #f9d9f0;
                    border-radius:30px;
                    padding:13px;
                    margin-bottom:11px;
                ">
                    <div style="
                        display:flex;
                        align-items:center;
                        gap:9px;
                        margin-bottom:10px;
                    ">
                        <div style="
                            width:42px;
                            height:42px;
                            min-width:42px;
                            display:flex;
                            align-items:center;
                            justify-content:center;
                            border-radius:15px;
                            background:#f8c8e9;
                        ">
                            <svg xmlns="http://www.w3.org/2000/svg"
                                viewBox="1 1 18 18"
                                height="23px"
                                width="23px"
                                fill="#730364">
                                <path d="M3.71,9.31Q3.48,9.08 3.49,8.79T3.73,8.27L5.94,6.06L5.13,5.25L4.77,5.6Q4.55,5.83 4.24,5.83T3.71,5.6T3.48,5.07T3.71,4.54L5.48,2.77Q5.7,2.54 6.01,2.54T6.54,2.77T6.77,3.3T6.54,3.83L6.19,4.19L7,5L9.21,2.77Q9.43,2.54 9.74,2.54t0.53,0.22T10.5,3.28T10.27,3.81l-0.5,0.5l5.79,5.79Q16,10.54 16,11.16t-0.44,1.07L14.9,12.9l3.65,3.62H16.4l-2.56-2.56L13.19,14.6q-0.43,0.44-1.06.44T11.06,14.6L5.27,8.81l-0.5,0.5Q4.55,9.54 4.24,9.54T3.71,9.31ZM6.33,7.75l5.79,5.79l2.38-2.38L13.29,9.94l-1.17,1.15q-0.23.23-.52.23t-.52-.23q-.23-.22-.23-.53t.23-.53l1.15-1.15L11,7.65L9.85,8.79Q9.63,9.02 9.32,9.02T8.79,8.79Q8.56,8.58 8.56,8.27T8.79,7.73L9.94,6.58L8.71,5.38L6.33,7.75Zm0,0L8.71,5.38L6.33,7.75Z"/>
                            </svg>
                        </div>

                        <div style="min-width:0;flex:1;">
                            <div id="popup-vaccine-name" style="
                                font-size:15px;
                                font-weight:700;
                                line-height:1.45;
                                color:#730364;
                                margin-bottom:4px;
                            ">Tên vaccine</div>

                            <span id="popup-vaccine-status" style="
                                display:inline-block;
                                padding:4px 10px;
                                border-radius:20px;
                                background:#f8d5ed;
                                color:#730364;
                                font-size:12px;
                                font-weight:700;
                            ">Sắp tới</span>
                        </div>
                    </div>

                    <div style="
                        display:flex;
                        justify-content:space-between;
                        gap:8px;
                        margin-bottom:8px;
                        font-size:12px;
                    ">
                        <span style="color:#b58aaf;">Ngày dự kiến</span>
                        <span id="popup-vaccine-date" style="
                            color:#730364;
                            font-weight:700;
                        ">Chưa có</span>
                    </div>

                    <div style="
                        font-size:14px;
                        font-weight:700;
                        margin-bottom:5px;
                        color:#730364;
                    ">Thông tin cơ bản tham khảo</div>

                    <div id="popup-vaccine-disease" style="
                        font-size:12px;
                        line-height:1.6;
                        color:#a16b98;
                    ">Thông tin phòng bệnh đang được cập nhật.</div>
                </div>

                <!-- LƯU Ý -->
                <div style="
                    display:flex;
                    align-items:center;
                    gap:7px;
                    padding:9px 11px;
                    margin-bottom:13px;
                    border-radius:14px;
                    background:#fff4fa;
                    color:#a77b9f;
                    font-size:9px;
                    line-height:1.5;
                ">
                    <svg width="13" height="13" viewBox="0 0 24 24"
                        fill="none" stroke="#730364"
                        stroke-width="1.8" stroke-linecap="round"
                        stroke-linejoin="round" style="flex-shrink:0;">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M12 11v5"/>
                        <path d="M12 8h.01"/>
                    </svg>
                    Thông tin tham khảo, cần xác nhận với cơ sở y tế
                </div>

                <!-- CHỌN TRẠNG THÁI -->
                <div style="
                    font-size:14px;
                    font-weight:600;
                    color:#730364;
                    margin-bottom:9px;
                ">Cập nhật trạng thái</div>

                <div style="
                    display:flex;
                    align-items:center;
                    gap:8px;
                    margin-bottom:15px;
                ">
                    <label class="vaccine-status-option">
                        <input type="radio"
                            name="vaccine-new-status"
                            value="completed">
                        Đã tiêm
                    </label>

                    <label class="vaccine-status-option">
                        <input type="radio"
                            name="vaccine-new-status"
                            value="postponed">
                        Hoãn tiêm
                    </label>
                </div>

                <!-- NGÀY TIÊM THỰC TẾ -->
                <div id="actual-date-wrapper" style="
                    display:none;
                    margin-bottom:13px;
                ">
                    <label style="
                        display:block;
                        font-size:12px;
                        font-weight:600;
                        color:#730364;
                        margin-bottom:7px;
                    ">Ngày tiêm thực tế</label>

                    <div style="
                        position:relative;
                        height:45px;
                        border:1px solid #f0d9eb;
                        border-radius:50px;
                        background:#fff;
                        overflow:hidden;
                    ">
                        <input type="date"
                            id="actual-vaccine-date"
                            style="
                                width:100%;
                                height:100%;
                                box-sizing:border-box;
                                padding:0 10px;
                                border:0;
                                outline:none;
                                background:transparent;
                                color:#730364;
                                font-family:inherit;
                                font-size:14px;
                            ">
                    </div>
                </div>

                <!-- NGÀY DỜI HẸN -->
                <div id="postponed-date-wrapper" style="
                    display:none;
                    margin-bottom:13px;
                ">
                    <label style="
                        display:block;
                        font-size:12px;
                        font-weight:600;
                        color:#730364;
                        margin-bottom:7px;
                    ">Ngày dời hẹn</label>

                    <div style="
                        position:relative;
                        height:45px;
                        border:1px solid #f0d9eb;
                        border-radius:50px;
                        background:#fff;
                        overflow:hidden;
                    ">
                        <input type="date"
                            id="postponed-vaccine-date"
                            style="
                                width:100%;
                                height:100%;
                                box-sizing:border-box;
                                padding:0 10px;
                                border:0;
                                outline:none;
                                background:transparent;
                                color:#730364;
                                font-family:inherit;
                                font-size:14px;
                            ">
                    </div>
                </div>

                <p id="vaccine-popup-error" style="
                    display:none;
                    color:#d32f2f;
                    font-size:10px;
                    margin:0 0 10px;
                "></p>

                <!-- NÚT CẬP NHẬT -->
                <button type="button" id="save-vaccine-status" style="
                    width:100%;
                    height:50px;
                    border:0;
                    border-radius:50px;
                    background:#730364;
                    color:#fff;
                    font-family:inherit;
                    font-size:15px;
                    font-weight:700;
                    cursor:pointer;
                    box-shadow:0 4px 10px rgba(115,3,100,.16);
                ">Cập nhật trạng thái</button>

            </div>
        </div>
    `;

    app.insertAdjacentHTML("beforeend", popupHTML);

    // CSS TRẠNG THÁI ĐƯỢC CHỌN
    if (!document.querySelector("#update-vaccine-status-style")) {
        const statusStyle = document.createElement("style");
        statusStyle.id = "update-vaccine-status-style";

        statusStyle.textContent = `
            #update-vaccine-status-popup {
                opacity: 0;
                visibility: hidden;
                transition:
                    opacity .28s ease,
                    visibility .28s ease;
            }

            #update-vaccine-status-popup.show {
                opacity: 1;
                visibility: visible;
            }

            #update-vaccine-status-popup > div {
                opacity: 0;
                transform: translateY(14px) scale(.96);
                transition:
                    opacity .28s ease,
                    transform .32s cubic-bezier(.2,.8,.2,1);
                will-change: transform, opacity;
            }

            #update-vaccine-status-popup.show > div {
                opacity: 1;
                transform: translateY(0) scale(1);
            }

            #update-vaccine-status-popup .vaccine-status-option {
                display: inline-flex;
                height: 40px;
                align-items: center;
                justify-content: center;
                padding: 7px 13px;
                border: 1px solid #f0d9eb;
                border-radius: 50px;
                background: #fff;
                color: #730364;
                font-family: Montserrat, sans-serif;
                font-size: 15px;
                font-weight: 500;
                cursor: pointer;
                transition:
                    background .2s ease,
                    color .2s ease,
                    border-color .2s ease,
                    transform .2s ease;
            }

            #update-vaccine-status-popup .vaccine-status-option input {
                display: none;
            }

            #update-vaccine-status-popup .vaccine-status-option.active {
                background: #730364;
                border-color: #730364;
                color: #fff;
            }

            #update-vaccine-status-popup .vaccine-status-option:active {
                transform: scale(.96);
            }

            #update-vaccine-status-popup #save-vaccine-status {
                transition:
                    transform .2s ease,
                    box-shadow .2s ease,
                    opacity .2s ease;
            }

            #update-vaccine-status-popup #save-vaccine-status:not(:disabled):active {
                transform: scale(.98);
                box-shadow: 0 2px 6px rgba(115,3,100,.12);
            }

            #update-vaccine-status-popup #save-vaccine-status:disabled {
                cursor: not-allowed;
            }

            @media (prefers-reduced-motion: reduce) {
                #update-vaccine-status-popup,
                #update-vaccine-status-popup > div,
                #update-vaccine-status-popup .vaccine-status-option,
                #update-vaccine-status-popup #save-vaccine-status {
                    transition: none !important;
                }
            }
        `;

        document.head.appendChild(statusStyle);
    }

    const popup = app.querySelector("#update-vaccine-status-popup");


    const openPopup = () => {
        popup.style.display = "flex";

        requestAnimationFrame(() => {
            popup.classList.add("show");
        });
    };

    const closePopup = () => {
        if (popup.dataset.saving === "true") return;

        popup.classList.remove("show");

        setTimeout(() => {
            if (!popup.classList.contains("show")) {
                popup.style.display = "none";
                app.__selectedVaccineSchedule = null;
            }
        }, 320);
    };


    popup.addEventListener("click", (event) => {
        if (event.target === popup) {
            closePopup();
        }
    });

    // CHỌN TRẠNG THÁI
    popup.querySelectorAll('input[name="vaccine-new-status"]')
        .forEach((input) => {
            input.addEventListener("change", () => {
                popup.querySelectorAll(".vaccine-status-option")
                    .forEach((label) => {
                        label.classList.remove("active");
                    });

                input.closest(".vaccine-status-option")
                    ?.classList.add("active");

                popup.querySelector("#actual-date-wrapper").style.display =
                    input.value === "completed" ? "block" : "none";

                popup.querySelector("#postponed-date-wrapper").style.display =
                    input.value === "postponed" ? "block" : "none";

                popup.querySelector("#vaccine-popup-error").style.display =
                    "none";
            });
        });

    // LƯU TRẠNG THÁI LÊN BACKEND
    popup.querySelector("#save-vaccine-status")
        .addEventListener("click", async () => {
            const schedule = app.__selectedVaccineSchedule;

            if (!schedule) return;

            const selectedStatus = popup.querySelector(
                'input[name="vaccine-new-status"]:checked'
            );

            const error = popup.querySelector("#vaccine-popup-error");
            const saveButton = popup.querySelector("#save-vaccine-status");

            const showError = (message) => {
                error.textContent = message;
                error.style.display = "block";
            };

            error.style.display = "none";

            if (!selectedStatus) {
                showError("Vui lòng chọn trạng thái mũi tiêm.");
                return;
            }

            const today = new Date();
            const todayString = [
                today.getFullYear(),
                String(today.getMonth() + 1).padStart(2, "0"),
                String(today.getDate()).padStart(2, "0")
            ].join("-");

            const payload = {
                status: selectedStatus.value
            };

            if (selectedStatus.value === "completed") {
                const actualDate = popup.querySelector(
                    "#actual-vaccine-date"
                ).value;

                if (!actualDate) {
                    showError("Vui lòng chọn ngày tiêm thực tế.");
                    return;
                }

                if (actualDate > todayString) {
                    showError("Ngày tiêm thực tế không thể ở tương lai.");
                    return;
                }

                payload.administered_date = actualDate;

            } else {
                const postponedDate = popup.querySelector(
                    "#postponed-vaccine-date"
                ).value;

                if (!postponedDate) {
                    showError("Vui lòng chọn ngày dời hẹn.");
                    return;
                }

                if (postponedDate < todayString) {
                    showError("Ngày dời hẹn không thể nằm trong quá khứ.");
                    return;
                }

                payload.postponed_date = postponedDate;
            }

            const token = localStorage.getItem("access_token");

            if (!token) {
                showError(
                    "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
                );
                return;
            }

            saveButton.disabled = true;
            saveButton.textContent = "Đang cập nhật...";
            saveButton.style.opacity = "0.7";
            popup.dataset.saving = "true";

            let savedSuccessfully = false;

            try {
                const response = await fetch(
                    `${API_BASE_URL}/vaccines/schedules/${schedule.schedule_id}/status`,
                    {
                        method: "PATCH",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify(payload)
                    }
                );

                const result = await response.json().catch(() => ({}));

                if (!response.ok) {
                    const detail = Array.isArray(result.detail)
                        ? result.detail.map(item => item.msg).join(", ")
                        : result.detail;

                    throw new Error(
                        detail || "Không thể cập nhật trạng thái mũi tiêm."
                    );
                }

                savedSuccessfully = true;

                window.dispatchEvent(new Event("vaccine-schedule-updated"));

                // BACKEND ĐÃ LƯU THÀNH CÔNG
                popup.classList.remove("show");

                setTimeout(() => {
                    if (!popup.classList.contains("show")) {
                        popup.style.display = "none";
                    }
                }, 320);

                app.__selectedVaccineSchedule = null;

                // TẢI LẠI LỊCH TIÊM MỚI TỪ BACKEND
                try {
                    const updatedData = await getVaccineSchedule();

                    if (!updatedData) {
                        throw new Error(
                            "API lịch tiêm không trả về dữ liệu hợp lệ."
                        );
                    }

                    renderUpcoming(updatedData, app);
                    renderScheduleList(updatedData, app);

                } catch (reloadError) {
                    console.error(
                        "Đã lưu trạng thái nhưng không tải lại được lịch tiêm:",
                        reloadError
                    );

                    // Không báo lưu thất bại vì PATCH đã thành công.
                    // Dữ liệu đã được lưu trong backend.
                }

            } catch (err) {
                console.error("LỖI CẬP NHẬT TRẠNG THÁI TIÊM:", err);

                showError(
                    err.message || "Có lỗi xảy ra khi cập nhật trạng thái."
                );

            } finally {
                popup.dataset.saving = "false";

                saveButton.disabled = false;
                saveButton.textContent = "Cập nhật trạng thái";
                saveButton.style.opacity = "1";

                // Chỉ giữ popup mở nếu PATCH thất bại.
                if (!savedSuccessfully) {
                    popup.style.display = "flex";
                }
            }
        });
}


function openUpdateVaccineStatusPopup(schedule) {
    const app = document.querySelector("#app");

    if (!app || !schedule) return;

    const popup = app.querySelector("#update-vaccine-status-popup");

    if (!popup) {
        console.error("Không tìm thấy popup cập nhật trạng thái tiêm.");
        return;
    }

    app.__selectedVaccineSchedule = schedule;

    const vaccineNames = (schedule.vaccines || [])
        .map(vaccine => vaccine.vaccine_name)
        .filter(Boolean);

    const diseaseNames = (schedule.vaccines || [])
        .map(vaccine => vaccine.disease_prevented)
        .filter(Boolean);

    const formatDate = (value) => {
        if (!value) return "Chưa có";

        const date = new Date(`${value}T00:00:00`);

        if (Number.isNaN(date.getTime())) return value;

        return date.toLocaleDateString("vi-VN");
    };

    const today = new Date();

    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");

    // THÔNG TIN VACCINE
    popup.querySelector("#popup-vaccine-name").textContent =
        vaccineNames.join(" + ") ||
        schedule.regimen_name ||
        "Mũi tiêm";

    const statusInfo = getStatusInfo(
        schedule.is_postponed
            ? "postponed"
            : schedule.display_status || schedule.status
    );

    popup.querySelector("#popup-vaccine-status").textContent =
        statusInfo.text;

    popup.querySelector("#popup-vaccine-date").textContent =
        formatDate(schedule.scheduled_date);

    popup.querySelector("#popup-vaccine-disease").textContent =
        diseaseNames.join("; ") || "Đang cập nhật";

    // RESET TRẠNG THÁI ĐÃ CHỌN
    popup.querySelectorAll('input[name="vaccine-new-status"]')
        .forEach(input => {
            input.checked = false;
        });

    popup.querySelectorAll(".vaccine-status-option")
        .forEach(label => {
            label.classList.remove("active");
        });

    // ẨN CÁC Ô NGÀY
    popup.querySelector("#actual-date-wrapper").style.display = "none";
    popup.querySelector("#postponed-date-wrapper").style.display = "none";

    // NGÀY TIÊM THỰC TẾ: KHÔNG CHỌN NGÀY TƯƠNG LAI
    const actualDateInput = popup.querySelector("#actual-vaccine-date");

    actualDateInput.value = todayString;
    actualDateInput.max = todayString;

    // NGÀY HOÃN: KHÔNG CHỌN NGÀY QUÁ KHỨ
    const postponedDateInput = popup.querySelector(
        "#postponed-vaccine-date"
    );

    postponedDateInput.value =
        schedule.postponed_date && schedule.postponed_date >= todayString
            ? schedule.postponed_date
            : todayString;

    postponedDateInput.min = todayString;

    // XÓA LỖI CŨ
    const error = popup.querySelector("#vaccine-popup-error");

    error.textContent = "";
    error.style.display = "none";

    // RESET NÚT CẬP NHẬT
    const saveButton = popup.querySelector("#save-vaccine-status");

    saveButton.disabled = false;
    saveButton.textContent = "Cập nhật trạng thái";
    saveButton.style.opacity = "1";

    popup.dataset.saving = "false";

    popup.style.display = "flex";

    requestAnimationFrame(() => {
        popup.classList.add("show");
    });
}

// Mở popup cập nhật trạng thái từ Home
export function openHomeVaccineStatusPopup(schedule) {
    if (!schedule?.schedule_id) {
        console.error("[VACCINE] Không tìm thấy schedule_id:", schedule);
        return;
    }

    createUpdateVaccineStatusPopup();
    openUpdateVaccineStatusPopup(schedule);
}