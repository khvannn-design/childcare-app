
import scheduleHTML from "./schedule.html?raw";
import "./schedule.css";
import { renderVaccineBoard } from "../vaccine-board/vaccine-board.js";

const API_BASE_URL = "http://127.0.0.1:8000";

// =====================================================
// ICON MŨI TIÊM - GIỮ NGUYÊN SVG CỦA FIGMA
// =====================================================

function getVaccineIcon() {
    return `
        <svg xmlns="http://www.w3.org/2000/svg"
            viewBox="1 1 18 18"
            height="18px"
            width="18px"
            fill="#730364">
            <path d="M3.71,9.31Q3.48,9.08 3.49,8.79T3.73,8.27L5.94,6.06L5.13,5.25L4.77,5.6Q4.55,5.83 4.24,5.83T3.71,5.6T3.48,5.07T3.71,4.54L5.48,2.77Q5.7,2.54 6.01,2.54T6.54,2.77T6.77,3.3T6.54,3.83L6.19,4.19L7,5L9.21,2.77Q9.43,2.54 9.74,2.54t0.53.22T10.5,3.28T10.27,3.81l-0.5,0.5l5.79,5.79Q16,10.54 16,11.16t-0.44,1.07L14.9,12.9l3.65,3.62H16.4l-2.56-2.56L13.19,14.6q-0.43.44-1.06.44T11.06,14.6L5.27,8.81l-0.5,0.5Q4.55,9.54 4.24,9.54T3.71,9.31ZM6.33,7.75l5.79,5.79l2.38-2.38L13.29,9.94l-1.17,1.15q-0.23.23-0.52.23t-0.52-0.23q-0.23-0.22-0.23-0.53t0.23-0.53l1.15-1.15L11,7.65L9.85,8.79Q9.63,9.02 9.32,9.02T8.79,8.79Q8.56,8.58 8.56,8.27T8.79,7.73L9.94,6.58L8.71,5.38L6.33,7.75Zm0,0L8.71,5.38L6.33,7.75Z"/>
        </svg>
    `;
}

// =====================================================
// HÀM HỖ TRỢ
// =====================================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return entities[char];
    });
}

function parseDate(dateString) {
    if (!dateString) return null;

    const parts = String(dateString).slice(0, 10).split("-");

    if (parts.length !== 3) return null;

    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const day = Number(parts[2]);

    if (!year || !month || !day) return null;

    return new Date(year, month - 1, day);
}

function toDateString(date) {
    if (!date) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDate(dateString) {
    const date = parseDate(dateString);

    if (!date) return "";

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();

    return `${day}/${month}/${year}`;
}

function formatAge(dateOfBirth, todayString) {
    const birth = parseDate(dateOfBirth);
    const today = parseDate(todayString) || new Date();

    if (!birth) return "";

    let months =
        (today.getFullYear() - birth.getFullYear()) * 12 +
        today.getMonth() - birth.getMonth();

    if (today.getDate() < birth.getDate()) {
        months--;
    }

    if (months < 0) return "";

    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;

    const days = Math.max(
        0,
        Math.floor((today - new Date(
            birth.getFullYear(),
            birth.getMonth() + months,
            birth.getDate()
        )) / 86400000)
    );

    const parts = [];

    if (years > 0) parts.push(`${years} tuổi`);
    if (remainingMonths > 0) parts.push(`${remainingMonths} tháng`);

    if (years === 0 && remainingMonths === 0) {
        parts.push(`${days} ngày`);
    }

    return parts.join(" ");
}

function getVaccineStatus(vaccine) {
    const status = vaccine.display_status || vaccine.status;

    const statusMap = {
        completed: "completed",
        upcoming: "upcoming",
        not_due: "not_due",
        planned: "not_due",
        waiting_dependency: "waiting_dependency",
        due: "upcoming",
        overdue: "upcoming",
    };

    return statusMap[status] || "not_due";
}

// =====================================================
// TRẠNG THÁI - DÙNG ĐÚNG CLASS CSS GỐC
// =====================================================

function getStatusInfo(status) {
    const statusMap = {
        completed: {
            className: "pill-done",
            textClass: "text-wrapper-2",
            text: "Đã tiêm",
        },

        upcoming: {
            className: "pill-done-2",
            textClass: "text-wrapper-4",
            text: "Sắp tới",
        },

        not_due: {
            className: "pill-done-3",
            textClass: "text-wrapper-5",
            text: "Chưa đến hạn",
        },

        waiting_dependency: {
            className: "pill-done-4",
            textClass: "text-wrapper-6",
            text: "Chờ mũi trước",
        },
    };

    return statusMap[status] || statusMap.not_due;
}

// =====================================================
// HIỂN THỊ NGÀY CỦA MŨI TIÊM
// =====================================================

function getScheduleDateInfo(vaccine) {
    const status = getVaccineStatus(vaccine);

    if (status === "waiting_dependency") {
        return "Dự kiến: Hoàn thành mũi trước";
    }

    if (status === "completed") {
        const actualDate = vaccine.completed_record?.administered_date;

        return actualDate
            ? `Ngày tiêm: ${formatDate(actualDate)}`
            : "Đã hoàn thành";
    }

    if (vaccine.scheduled_date) {
        return `Dự kiến: ${formatDate(vaccine.scheduled_date)}`;
    }

    return "Chưa có ngày dự kiến";
}

// =====================================================
// CHUẨN HÓA DỮ LIỆU API
// =====================================================

function normalizeSchedules(schedules) {
    const result = [];

    (schedules || []).forEach(schedule => {
        const vaccines = Array.isArray(schedule.vaccines)
            ? schedule.vaccines
            : [schedule];

        vaccines.forEach(vaccine => {
            result.push({
                ...schedule,
                ...vaccine,

                regimen_name:
                    vaccine.regimen_name || schedule.regimen_name,

                regimen_code:
                    vaccine.regimen_code || schedule.regimen_code,

                age_note:
                    vaccine.age_note || schedule.age_note,

                target_group:
                    vaccine.target_group || schedule.target_group,

                dose_number:
                    vaccine.dose_number ?? schedule.dose_number,

                regimen_dose_id:
                    vaccine.regimen_dose_id ?? schedule.regimen_dose_id,
            });
        });
    });

    return result;
}

// =====================================================
// TÊN MŨI TIÊM
// =====================================================

function getVaccineTitle(vaccine) {
    const name = vaccine.vaccine_name || vaccine.regimen_name || "Mũi tiêm";

    if (vaccine.dose_number == null) {
        return name;
    }

    const doseText = vaccine.is_booster
        ? "mũi nhắc"
        : `mũi ${vaccine.dose_number}`;

    return `${name} · ${doseText}`;
}

// =====================================================
// TẠO MỘT THẺ MŨI TIÊM
// GIỮ CẤU TRÚC CLASS HTML GỐC
// =====================================================

function createVaccineCard(vaccine) {
    const status = getVaccineStatus(vaccine);
    const statusInfo = getStatusInfo(status);

    const title = getVaccineTitle(vaccine);
    const dateInfo = getScheduleDateInfo(vaccine);

    return `
        <article
            class="mi-tim-minh-ha"
            data-status="${escapeHTML(status)}"
            data-vaccine-id="${escapeHTML(vaccine.vaccine_id || "")}"
        >
            <div class="frame" aria-hidden="true">
                <span class="shield">
                    ${getVaccineIcon()}
                </span>
            </div>

            <div class="frame-2">
                <h3 class="s-sinh-lao-BCG">
                    ${escapeHTML(title)}
                </h3>

                <p class="ph-ng-b-nh-lao">
                    ${escapeHTML(dateInfo)}
                </p>
            </div>

            <span class="${statusInfo.className}">
                <span class="${statusInfo.textClass}">
                    ${escapeHTML(statusInfo.text)}
                </span>
            </span>

            <button
                class="chevron-right"
                type="button"
                aria-label="Xem ${escapeHTML(title)}"
            >
                <svg xmlns="http://www.w3.org/2000/svg"
                    viewBox="1 1 18 18"
                    height="18px"
                    width="18px"
                    fill="#730364">
                    <path d="M10.88,10L6.94,6.06L8,5l5,5L8,15L6.94,13.94L10.88,10Z"/>
                </svg>
            </button>
        </article>
    `;
}

// =====================================================
// NHÓM TUỔI
// =====================================================

const AGE_GROUPS = [
    { id: "newborn", title: "Sơ sinh" },
    { id: "early", title: "6 tuần–6 tháng" },
    { id: "middle", title: "9–12 tháng" },
    { id: "late", title: "18–36 tháng" },
];

function normalizeText(value) {
    return String(value ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/\s+/g, " ")
        .trim();
}

// =====================================================
// LẤY NHÓM TUỔI TỪ TARGET_GROUP
// MỖI MŨI CHỈ THUỘC MỘT NHÓM
// =====================================================

function getAgeGroups(targetGroup) {
    const text = normalizeText(targetGroup);

    if (!text) return [];

    // Sơ sinh
    if (text.includes("so sinh")) {
        return ["newborn"];
    }

    // Dưới 9 tuổi
    if (text.includes("duoi 9 tuoi")) {
        return ["early"];
    }

    const weekMatches = [...text.matchAll(/(\d+)\s*tuan/g)];
    const monthMatches = [...text.matchAll(/(\d+)\s*thang/g)];
    const yearMatches = [...text.matchAll(/(\d+)\s*tuoi/g)];

    const agesInMonths = [];

    weekMatches.forEach(match => {
        agesInMonths.push(Number(match[1]) / 4.345);
    });

    monthMatches.forEach(match => {
        agesInMonths.push(Number(match[1]));
    });

    yearMatches.forEach(match => {
        agesInMonths.push(Number(match[1]) * 12);
    });

    if (agesInMonths.length === 0) return [];

    // Chỉ lấy tuổi nhỏ nhất trong khoảng min-max
    const minAge = Math.min(...agesInMonths);

    if (minAge < 9) {
        return ["early"];
    }

    if (minAge <= 12) {
        return ["middle"];
    }

    if (minAge <= 36) {
        return ["late"];
    }

    return [];
}

// =====================================================
// NGOẠI LỆ 4 MŨI TIÊM ĐÃ XÁC ĐỊNH NHÓM TUỔI
// =====================================================

function getSpecialAgeGroup(vaccine) {
    const name = normalizeText(
        vaccine.vaccine_name || vaccine.regimen_name || ""
    );

    const doseNumber = Number(vaccine.dose_number);

    if (
        name.includes("viem nao nhat ban") &&
        doseNumber === 2
    ) {
        return "middle";
    }

    if (
        name.includes("viem gan a") &&
        doseNumber === 2
    ) {
        return "late";
    }

    if (
        name.includes("thuy dau") &&
        doseNumber === 2
    ) {
        return "late";
    }

    if (
        name.includes("viem nao nhat ban") &&
        doseNumber === 3
    ) {
        return "late";
    }

    return null;
}

// =====================================================
// XÁC ĐỊNH NHÓM TUỔI CỦA MỖI MŨI
// =====================================================

function getVaccineAgeGroup(vaccine, catalog) {
    // Ưu tiên 4 trường hợp đã xác định cụ thể
    const specialGroup = getSpecialAgeGroup(vaccine);

    if (specialGroup) {
        return specialGroup;
    }

    const targetGroup =
        vaccine.target_group ||
        catalog?.target_group ||
        "";

    return getAgeGroups(targetGroup)[0] || null;
}

// =====================================================
// NHÓM MŨI TIÊM THEO MỐC TUỔI
// =====================================================

function createScheduleList(schedules, catalogVaccines = []) {
    const timeline = document.querySelector(".timeline-lch-tim");

    if (!timeline) return;

    const catalogById = new Map();
    const catalogByCode = new Map();

    catalogVaccines.forEach(vaccine => {
        if (vaccine.vaccine_id != null) {
            catalogById.set(String(vaccine.vaccine_id), vaccine);
        }

        if (vaccine.vaccine_code) {
            catalogByCode.set(vaccine.vaccine_code, vaccine);
        }
    });

    // Mỗi mũi chỉ được phân vào một nhóm tuổi
    const preparedSchedules = schedules.map(vaccine => {
        const catalog =
            (vaccine.vaccine_id != null
                ? catalogById.get(String(vaccine.vaccine_id))
                : null) ||
            (vaccine.vaccine_code
                ? catalogByCode.get(vaccine.vaccine_code)
                : null);

        return {
            ...vaccine,
            ageGroup: getVaccineAgeGroup(vaccine, catalog),
        };
    });

    function getSortDate(item) {
        const status = getVaccineStatus(item);

        if (status === "completed") {
            return (
                item.completed_record?.administered_date ||
                "9999-12-31"
            );
        }

        if (status === "waiting_dependency") {
            return "9999-12-31";
        }

        return item.scheduled_date || "9999-12-31";
    }

    let html = "";

    AGE_GROUPS.forEach(group => {
        const groupItems = preparedSchedules
            .filter(vaccine => vaccine.ageGroup === group.id)
            .sort((a, b) =>
                getSortDate(a).localeCompare(getSortDate(b))
            );

        if (!groupItems.length) return;

        html += `
            <section class="mc-lch-tim">
                <h2 class="th-ng-tu-i-trong-d">
                    ${escapeHTML(group.title)}
                </h2>

                ${groupItems.map(createVaccineCard).join("")}
            </section>
        `;
    });

    // Không tạo nhóm "Chưa xác định nhóm tuổi".
    // Các mũi chưa có nhóm vẫn được giữ trong dữ liệu API,
    // không bị xóa khỏi schedules.
    timeline.innerHTML = html;
}

// =====================================================
// BỘ LỌC TRẠNG THÁI
// =====================================================

function setupFilters(schedules, catalogVaccines = []) {
    const filterButtons = [
        ...document.querySelectorAll(".cc-trng-thi button")
    ];

    if (!filterButtons.length) return;

    function getFilterFromButton(button) {
        const explicitFilter = button.dataset.status;

        if (explicitFilter) {
            return explicitFilter;
        }

        const text = normalizeText(button.textContent);

        if (text.includes("tat ca")) return "all";
        if (text.includes("cho mui truoc")) return "waiting_dependency";
        if (text.includes("chua den han")) return "not_due";
        if (text.includes("sap toi")) return "upcoming";
        if (text.includes("da tiem")) return "completed";

        return null;
    }

    function matchesFilter(vaccine, filter) {
        const status = getVaccineStatus(vaccine);

        if (filter === "all") return true;

        return status === filter;
    }

    function applyFilter(filter) {
        filterButtons.forEach(button => {
            const active = getFilterFromButton(button) === filter;

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });

        const visibleItems = schedules.filter(item =>
            matchesFilter(item, filter)
        );

        createScheduleList(visibleItems, catalogVaccines);
    }

    filterButtons.forEach(button => {
        button.addEventListener("click", () => {
            const filter = getFilterFromButton(button);

            if (filter) {
                applyFilter(filter);
            }
        });
    });

    applyFilter("all");
}

// =====================================================
// LỊCH THÁNG
// =====================================================

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function getCalendarDate(vaccine) {
    if (getVaccineStatus(vaccine) === "completed") {
        return vaccine.completed_record?.administered_date || null;
    }

    if (getVaccineStatus(vaccine) === "waiting_dependency") {
        return null;
    }

    return vaccine.scheduled_date || null;
}

function getCalendarStatus(vaccine) {
    const status = getVaccineStatus(vaccine);

    if (status === "completed") return "done";

    if (["upcoming", "due", "overdue"].includes(status)) {
        return "upcoming";
    }

    return "not-due";
}

function getWeekdayText(date) {
    const weekdays = [
        "Chủ Nhật",
        "Thứ Hai",
        "Thứ Ba",
        "Thứ Tư",
        "Thứ Năm",
        "Thứ Sáu",
        "Thứ Bảy",
    ];

    return weekdays[date.getDay()];
}

function createCalendarHTML(schedules, initialDate) {
    return `
        <section class="lch-thng-minh-ha">

            <div class="lt-header">
                <h2 class="lt-title">Lịch tháng</h2>

                <div class="lt-month-navigation">

                    <button
                        type="button"
                        class="lt-prev-month"
                        aria-label="Tháng trước"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg"
                            viewBox="1 1 18 18"
                            height="18px"
                            width="18px"
                            fill="#730364">
                            <path d="M12,15L7,10l5-5l1.06,1.06L9.13,10l3.94,3.94L12,15Z"/>
                        </svg>
                    </button>

                    <p class="lt-month-label"></p>

                    <button
                        type="button"
                        class="lt-next-month"
                        aria-label="Tháng sau"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg"
                            viewBox="1 1 18 18"
                            height="18px"
                            width="18px"
                            fill="#730364">
                            <path d="M10.88,10L6.94,6.06L8,5l5,5L8,15L6.94,13.94L10.88,10Z"/>
                        </svg>
                    </button>

                </div>
            </div>

            <div class="lt-weekdays">
                ${WEEKDAYS.map(day => `
                    <div class="lt-weekday">${day}</div>
                `).join("")}
            </div>

            <div class="lt-days"></div>

            <div class="lt-legend">

                <div class="lt-legend-item">
                    <span class="lt-legend-dot lt-upcoming"></span>
                    <span>Sắp tới hạn</span>
                </div>

                <div class="lt-legend-item">
                    <span class="lt-legend-dot lt-done"></span>
                    <span>Đã tiêm</span>
                </div>

            </div>

            <div class="lt-selected-date">
                <div class="lt-date-heading">
                    <span class="lt-date"></span>
                    <span class="lt-status"></span>
                </div>

                <p class="lt-description"></p>
            </div>

        </section>
    `;
}

function setupCalendar(calendarView, schedules, initialDate) {
    let currentMonth = new Date(
        initialDate.getFullYear(),
        initialDate.getMonth(),
        1
    );

    let selectedDate = toDateString(initialDate);

    const monthLabel = calendarView.querySelector(".lt-month-label");
    const daysContainer = calendarView.querySelector(".lt-days");
    const dateLabel = calendarView.querySelector(".lt-date");
    const statusLabel = calendarView.querySelector(".lt-status");
    const description = calendarView.querySelector(".lt-description");

    function getItemsOnDate(dateString) {
        return schedules.filter(item =>
            getCalendarDate(item) === dateString
        );
    }

    function getDayStatus(items) {
        const statuses = items.map(item => {
            const status = getVaccineStatus(item);

            if (
                status === "completed" &&
                item.completed_record?.administered_date
            ) {
                return "done";
            }

            if (status === "upcoming") {
                return "upcoming";
            }

            return null;
        }).filter(Boolean);

        if (statuses.includes("done")) {
            return "lt-done";
        }

        if (statuses.includes("upcoming")) {
            return "lt-upcoming";
        }

        return "";
    }

    function updateSelectedDate() {
        const date = parseDate(selectedDate);

        if (!date) return;

        const items = getItemsOnDate(selectedDate).filter(item => {
            const status = getVaccineStatus(item);

            return status === "upcoming" || status === "completed";
        });

        dateLabel.textContent =
            `${formatDate(selectedDate)} · ${getWeekdayText(date)}`;

        if (!items.length) {
            statusLabel.textContent = "Không có mũi tiêm";
            description.textContent =
                "Không có mũi tiêm sắp tới hạn hoặc đã tiêm trong ngày này.";
            return;
        }

        statusLabel.textContent = items
            .map(item => getStatusInfo(getVaccineStatus(item)).text)
            .filter((value, index, array) => array.indexOf(value) === index)
            .join(" · ");

        description.textContent = items
            .map(item => {
                return `${getVaccineTitle(item)} (${getStatusInfo(getVaccineStatus(item)).text})`;
            })
            .join("; ");
    }

    function renderDays() {
        const year = currentMonth.getFullYear();
        const month = currentMonth.getMonth();

        monthLabel.textContent =
            `Tháng ${String(month + 1).padStart(2, "0")}/${year}`;

        const firstDay = new Date(year, month, 1);
        const totalDays = new Date(year, month + 1, 0).getDate();

        const startOffset = (firstDay.getDay() + 6) % 7;

        const cells = [];

        for (let i = 0; i < startOffset; i++) {
            cells.push(`<span aria-hidden="true"></span>`);
        }

        for (let day = 1; day <= totalDays; day++) {
            const date = new Date(year, month, day);
            const dateString = toDateString(date);
            const items = getItemsOnDate(dateString);

            const selectedClass =
                dateString === selectedDate ? "lt-selected" : "";

            const statusClass = getDayStatus(items);

            cells.push(`
                <button
                    type="button"
                    class="lt-day ${statusClass} ${selectedClass}"
                    data-date="${dateString}"
                    aria-label="${formatDate(dateString)}"
                >
                    <span>${day}</span>
                </button>
            `);
        }

        daysContainer.innerHTML = cells.join("");

        updateSelectedDate();
    }

    calendarView.addEventListener("click", event => {
        const dayButton = event.target.closest(".lt-day[data-date]");

        if (dayButton) {
            selectedDate = dayButton.dataset.date;
            renderDays();
            return;
        }

        if (event.target.closest(".lt-prev-month")) {
            currentMonth.setMonth(currentMonth.getMonth() - 1);
            renderDays();
            return;
        }

        if (event.target.closest(".lt-next-month")) {
            currentMonth.setMonth(currentMonth.getMonth() + 1);
            renderDays();
        }
    });

    renderDays();
}

// =====================================================
// CẬP NHẬT THÔNG TIN BÉ
// =====================================================

function updateChildProfile(child, today) {
    if (!child) return;

    const nameElement = document.querySelector("#profile-name");
    const birthElement = document.querySelector(".n-i-dung");
    const noteElement = document.querySelector(".thng-tin-b .text-wrapper");

    if (nameElement) {
        nameElement.textContent = child.full_name || "Bé";
    }

    if (birthElement) {
        const birthDate = formatDate(child.date_of_birth);
        const age = formatAge(child.date_of_birth, today);

        birthElement.textContent =
            `Sinh ${birthDate}${age ? ` · ${age}` : ""}`;
    }

    if (noteElement) {
        noteElement.textContent = "";
    }
}

// =====================================================
// GỌI API
// =====================================================

async function fetchVaccineSchedule() {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error("Không tìm thấy access_token.");
    }

    const response = await fetch(`${API_BASE_URL}/vaccines/schedule`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
    });

    if (!response.ok) {
        const errorText = await response.text();

        throw new Error(
            `Không tải được lịch tiêm (${response.status}): ${errorText}`
        );
    }

    return response.json();
}

// =====================================================
// LẤY DANH MỤC VẮC XIN ĐỂ PHÂN NHÓM TUỔI
// =====================================================

async function getVaccineCatalog() {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error("Không tìm thấy access_token.");
    }

    const response = await fetch(`${API_BASE_URL}/vaccines/catalog`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
        },
    });

    if (!response.ok) {
        throw new Error("Không tải được danh mục vắc xin.");
    }

    const data = await response.json();

    return data.vaccines || [];
}

// =====================================================
// CHUYỂN TAB DANH SÁCH / LỊCH THÁNG
// =====================================================

function setupViewTabs(component, schedules, today) {
    const listView = component.querySelector(".timeline-lch-tim");
    const listButton = component.querySelector(".ch");
    const calendarButton = component.querySelector(".nh-n-ch-wrapper");

    if (!listView || !listButton || !calendarButton) return;

    const calendarContainer = document.createElement("div");

    calendarContainer.innerHTML = createCalendarHTML(
        schedules,
        today
    ).trim();

    const calendarView = calendarContainer.firstElementChild;

    if (!calendarView) return;

    component.appendChild(calendarView);

    const firstFutureDate = schedules
        .map(getCalendarDate)
        .filter(date => date && date >= toDateString(today))
        .sort()[0];

    const initialDate = parseDate(firstFutureDate) || today;

    setupCalendar(calendarView, schedules, initialDate);

    function switchView(view) {
        const showList = view === "list";

        listView.style.display = showList ? "flex" : "none";
        calendarView.style.display = showList ? "none" : "flex";

        listButton.setAttribute("aria-selected", String(showList));
        calendarButton.setAttribute("aria-selected", String(!showList));

        listButton.setAttribute("tabindex", showList ? "0" : "-1");
        calendarButton.setAttribute("tabindex", showList ? "-1" : "0");

        const activeView = showList ? listView : calendarView;

        activeView.style.animation = "none";
        void activeView.offsetWidth;
        activeView.style.animation = "";
    }

    listButton.addEventListener("click", () => {
        switchView("list");
    });

    calendarButton.addEventListener("click", () => {
        switchView("calendar");
    });

    switchView("list");
}

// =====================================================
// HIỂN THỊ TRANG LỊCH TIÊM
// =====================================================

export async function renderSchedule() {
    const app = document.querySelector("#app");

    if (!app) return;

    const parser = new DOMParser();
    const html = parser.parseFromString(scheduleHTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    window.location.hash = "#schedule";

    const backButton = app.querySelector(".quay-li");

    backButton?.addEventListener("click", () => {
        renderVaccineBoard();
    });

    const component = app.querySelector(".component");

    if (!component) {
        console.error("Không tìm thấy khu vực lịch tiêm.");
        return;
    }

    try {
        const data = await fetchVaccineSchedule();

        const today = parseDate(data.today) || new Date();

        updateChildProfile(data.child, data.today);

        const schedules = normalizeSchedules(data.schedules);

        let catalogVaccines = [];

        try {
            catalogVaccines = await getVaccineCatalog();
        } catch (catalogError) {
            console.error(
                "Không tải được danh mục vắc xin:",
                catalogError
            );
        }

        createScheduleList(schedules, catalogVaccines);

        setupFilters(schedules, catalogVaccines);

        setupViewTabs(component, schedules, today);

    } catch (error) {
        console.error("Lỗi tải lịch tiêm:", error);
    }
}
