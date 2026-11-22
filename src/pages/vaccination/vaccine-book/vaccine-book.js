
import vaccineBookHTML from "./vaccine-book.html?raw";
import "./vaccine-book.css";

const API_BASE_URL = "http://127.0.0.1:8000";

// ================================
// HÀM TIỆN ÍCH
// ================================

function getAuthHeaders() {
    const token = localStorage.getItem("access_token");

    return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
    };
}

function formatDate(dateString) {
    if (!dateString) return "Chưa cập nhật";

    const [year, month, day] = String(dateString)
        .slice(0, 10)
        .split("-");

    return `${day}/${month}/${year}`;
}

function calculateAge(dateOfBirth, referenceDate = new Date()) {
    if (!dateOfBirth) return "";

    const [year, month, day] = String(dateOfBirth)
        .slice(0, 10)
        .split("-")
        .map(Number);

    let years = referenceDate.getFullYear() - year;
    let months = referenceDate.getMonth() + 1 - month;
    let days = referenceDate.getDate() - day;

    if (days < 0) {
        months--;

        const previousMonth = new Date(
            referenceDate.getFullYear(),
            referenceDate.getMonth(),
            0
        );

        days += previousMonth.getDate();
    }

    if (months < 0) {
        years--;
        months += 12;
    }

    if (years > 0) {
        return `${years} tuổi ${months} tháng ${days} ngày`;
    }

    return `${months} tháng ${days} ngày`;
}

// ================================
// HIỂN THỊ THÔNG TIN BÉ
// ================================

function renderChildProfile(child, app) {
    const nameElement = app.querySelector(".t-n-b");
    const birthdayElement = app.querySelector(".thng-tin-b .n-i-dung");
    const noteElement = app.querySelector(".thng-tin-b .text-wrapper");

    if (nameElement) {
        nameElement.textContent = child.full_name || "Bé";
    }

    if (birthdayElement) {
        const birthday = formatDate(child.date_of_birth);
        const age = calculateAge(child.date_of_birth);

        birthdayElement.textContent =
            `Sinh ${birthday}${age ? ` · ${age}` : ""}`;
    }

    if (noteElement) {
        noteElement.textContent = "Thông tin từ hồ sơ của bé";
    }
}

// ================================
// HIỂN THỊ TỔNG QUAN
// ================================

function renderSummary(schedules, app) {
    const completedCount = schedules.filter(
        (item) => item.completed_record
    ).length;

    const postponedCount = schedules.filter(
        (item) =>
            !item.completed_record &&
            item.status === "blocked"
    ).length;

    const remainingCount = Math.max(
        0,
        schedules.length - completedCount - postponedCount
    );

    const summaryItems = app.querySelectorAll(
        ".tng-quan-d-liu-mu .s-m-i"
    );

    if (summaryItems[0]) {
        summaryItems[0].textContent = String(completedCount).padStart(2, "0");
    }

    if (summaryItems[1]) {
        summaryItems[1].textContent = String(remainingCount).padStart(2, "0");
    }

    if (summaryItems[2]) {
        summaryItems[2].textContent = String(postponedCount).padStart(2, "0");
    }
}

// ================================
// TẠO THẺ LỊCH SỬ TIÊM
// ================================

function createVaccineRecordCard(schedule, template) {
    const card = template.cloneNode(true);

    const button = card.querySelector(".thng-tin-bn-ghi");
    const titleElement = card.querySelector(".p");
    const dateElement = card.querySelector(".n-i-dung-3");
    const clinicElement = card.querySelector(".c-s");
    const statusElement = card.querySelector(".text-wrapper-2");

    const record = schedule.completed_record;

    const vaccineNames = (schedule.vaccines || [])
        .map((vaccine) => vaccine.vaccine_name)
        .filter(Boolean);

    const regimenName =
        schedule.regimen_name ||
        vaccineNames.join(" + ") ||
        "Mũi tiêm";

    const doseNumber = schedule.dose_number;

    const title = doseNumber
        ? `${regimenName} · Mũi ${doseNumber}`
        : regimenName;

    if (titleElement) {
        titleElement.textContent = title;
    }

    if (dateElement) {
        dateElement.textContent =
            `Ngày tiêm thực tế: ${formatDate(record.administered_date)}`;
    }

    if (clinicElement) {
        clinicElement.textContent =
            record.clinic_name || "Chưa cập nhật cơ sở tiêm";
    }

    if (statusElement) {
        statusElement.textContent = "Đã tiêm";
    }

    if (button) {
        button.setAttribute(
            "aria-label",
            `Xem chi tiết ${title}`
        );
    }

    card.dataset.recordId = record.record_id ?? "";
    card.dataset.scheduleId = schedule.schedule_id ?? "";
    card.dataset.regimenDoseId = schedule.regimen_dose_id ?? "";

    return card;
}

// ================================
// HIỂN THỊ LỊCH SỬ TIÊM CHỦNG
// ================================

function renderVaccineHistory(schedules, app) {
    const historyList = app.querySelector(".cc-bn-ghi-minh-ha");

    if (!historyList) return;

    const template = historyList.querySelector(".th-thng-tin");

    if (!template) {
        console.error("Không tìm thấy mẫu thẻ lịch sử tiêm chủng.");
        return;
    }

    // Lưu mẫu trước khi xóa dữ liệu minh họa
    const templateHTML = template.outerHTML;

    historyList.innerHTML = "";

    const completedSchedules = schedules
        .filter((schedule) => schedule.completed_record)
        .sort((a, b) => {
            const dateA = a.completed_record.administered_date || "";
            const dateB = b.completed_record.administered_date || "";

            return dateB.localeCompare(dateA);
        });

    if (completedSchedules.length === 0) {
        historyList.innerHTML = `
            <p class="schedule-empty">
                Bé chưa có lịch sử tiêm chủng.
            </p>
        `;
        return;
    }

    const wrapper = document.createElement("div");
    wrapper.innerHTML = templateHTML;

    const cardTemplate = wrapper.firstElementChild;

    completedSchedules.forEach((schedule) => {
        const card = createVaccineRecordCard(
            schedule,
            cardTemplate
        );

        historyList.appendChild(card);
    });
}

// ================================
// LẤY DỮ LIỆU BACKEND
// ================================

async function loadVaccineBook(app) {
    const historyList = app.querySelector(".cc-bn-ghi-minh-ha");

    try {
        const token = localStorage.getItem("access_token");

        if (!token) {
            throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        }

        const response = await fetch(
            `${API_BASE_URL}/vaccines/schedule`,
            {
                method: "GET",
                headers: getAuthHeaders(),
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Không thể tải sổ tiêm chủng."
            );
        }

        const child = data.child;

        const schedules = Array.isArray(data.schedules)
            ? data.schedules
            : [];

        if (child) {
            renderChildProfile(child, app);
        }

        renderSummary(schedules, app);
        renderVaccineHistory(schedules, app);

    } catch (error) {
        console.error("Lỗi tải sổ tiêm chủng:", error);

        if (historyList) {
            historyList.innerHTML = `
                <p class="schedule-empty">
                    ${error.message || "Không thể tải lịch sử tiêm chủng."}
                </p>
            `;
        }
    }
}

// ================================
// HIỂN THỊ TRANG SỔ TIÊM CHỦNG
// ================================

export function renderVaccineBook() {
    const app = document.querySelector("#app");

    if (!app) return;

    const parser = new DOMParser();
    const html = parser.parseFromString(
        vaccineBookHTML,
        "text/html"
    );

    app.innerHTML = html.body.innerHTML;

    // NÚT BACK VỀ VACCINE-BOARD
    const backButton = app.querySelector(".quay-li");

    backButton?.addEventListener("click", async () => {
        const { renderVaccineBoard } = await import(
            "../vaccine-board/vaccine-board.js"
        );

        renderVaccineBoard();

        window.location.hash = "#vaccine-board";
    });

    window.location.hash = "#vaccine-book";

    // TẢI DỮ LIỆU
    loadVaccineBook(app);
}
