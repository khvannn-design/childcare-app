
import homeHTML from "./home.html?raw";
import "./home.css";
import { renderBottomNav } from "../../components/bottom-nav/bottom-nav.js";

const API_BASE_URL = "http://127.0.0.1:8000";

// =====================================================
// API
// =====================================================


async function apiRequest(endpoint, options = {}) {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error("Không tìm thấy access_token.");
    }

    const method = options.method || "GET";

    const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method,
        headers,
        ...(options.body ? { body: JSON.stringify(options.body) } : {}),
        cache: "no-store"
    });

    const text = await response.text();
    let result;

    try {
        result = text ? JSON.parse(text) : null;
    } catch {
        if (response.ok) return null;
        throw new Error(`API ${endpoint} trả về dữ liệu không hợp lệ.`);
    }

    if (!response.ok) {
        throw new Error(
            result?.detail ||
            result?.message ||
            `HTTP ${response.status}`
        );
    }

    return result;
}


// =====================================================
// HÀM HỖ TRỢ
// =====================================================

function getResponseItems(response) {
    if (Array.isArray(response)) return response;
    if (Array.isArray(response?.data)) return response.data;
    if (Array.isArray(response?.data?.items)) return response.data.items;
    if (Array.isArray(response?.items)) return response.items;
    return [];
}

function parseDate(value) {
    if (!value) return null;

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value;
    }

    const str = String(value).slice(0, 10);
    const parts = str.split("-");

    if (parts.length === 3) {
        const date = new Date(
            Number(parts[0]),
            Number(parts[1]) - 1,
            Number(parts[2])
        );

        return Number.isNaN(date.getTime()) ? null : date;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}

function localDateString(date) {
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function formatNumber(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) return "--";

    return number.toLocaleString("vi-VN", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
    });
}

function formatDate(value) {
    const date = parseDate(value);
    return date ? date.toLocaleDateString("vi-VN") : "--";
}

function setText(selector, value, root = document) {
    const element = root.querySelector(selector);
    if (element) element.textContent = value;
}

// =====================================================
// XÁC ĐỊNH ĐỘ TUỔI BÉ
// =====================================================

let homeChildAgeMonths = null;

function calculateAgeInMonths(dateOfBirth) {
    const dob = parseDate(dateOfBirth);

    if (!dob) return null;

    const today = new Date();

    if (dob > today) return null;

    let months =
        (today.getFullYear() - dob.getFullYear()) * 12 +
        (today.getMonth() - dob.getMonth());

    if (today.getDate() < dob.getDate()) {
        months--;
    }

    return Math.max(0, months);
}

function isBabyUnderSixMonths() {
    return homeChildAgeMonths !== null &&
        homeChildAgeMonths < 6;
}

// =====================================================
// 1. LỊCH TIÊM
// =====================================================

let homeUpcomingVaccineSchedule = null;

async function loadHomeVaccines() {
    try {
        const response = await apiRequest("/vaccines/schedule");

        renderUpcomingVaccine(response);

        // Lấy ngày sinh để xác định tuổi bé
        homeChildAgeMonths = calculateAgeInMonths(
            response?.child?.date_of_birth
        );

        console.log(
            "[HOME] Tuổi bé (tháng):",
            homeChildAgeMonths
        );

        renderNutritionByAge();

        console.log(
            "[HOME] onboarding_completed:",
            response?.onboarding_completed
        );

        if (
            response?.onboarding_completed === false &&
            !document.querySelector("#vaccine-onboarding-overlay")
        ) {
            const { createVaccineOnboardingPopup } = await import(
                "../vaccination/vaccine-board/vaccine-board.js"
            );

            createVaccineOnboardingPopup(
                document.querySelector("#app"),
                response.child || null,
                async () => {
                    await loadHomeVaccines();

                    if (!isBabyUnderSixMonths()) {
                        await loadHomeMeals();
                    }
                }
            );
        }

    } catch (error) {
        console.error(
            "[HOME] Lỗi tải lịch tiêm hoặc xác định tuổi:",
            error
        );
    }
}

function renderUpcomingVaccine(data) {
    const upcoming = data?.summary?.upcoming;

    // Lưu lịch tiêm đang hiển thị để mở popup cập nhật
    homeUpcomingVaccineSchedule = upcoming || null;

    const title = document.querySelector(
        ".ni-dung-lch-nhc .p"
    );

    const date = document.querySelector(
        ".ni-dung-lch-nhc .text-wrapper-2"
    );

    const remaining = document.querySelector(
        ".ni-dung-lch-nhc .text-wrapper-3"
    );

    if (!title || !date || !remaining) return;

    if (!upcoming) {
        title.textContent = "Chưa có lịch tiêm sắp tới";
        date.textContent = "Bố mẹ hãy kiểm tra lịch tiêm của bé";
        remaining.textContent = "";
        return;
    }

    const names = (upcoming.vaccines || [])
        .map(item => item.vaccine_name)
        .filter(Boolean);

    title.textContent =
        names.join(" + ") ||
        upcoming.regimen_name ||
        "Mũi tiêm sắp tới";

    date.textContent = upcoming.scheduled_date
        ? `Ngày dự kiến · ${formatDate(upcoming.scheduled_date)}`
        : "Chưa xác định ngày tiêm";

    const days = Number(upcoming.days_remaining);

    if (!Number.isFinite(days)) {
        remaining.textContent = "";
    } else if (days < 0) {
        remaining.textContent = "Đã quá lịch";
    } else if (days === 0) {
        remaining.textContent = "Hôm nay";
    } else {
        remaining.textContent = `Còn ${days} ngày`;
    }
}

// Mở popup cập nhật trạng thái tiêm từ Home
function setupHomeVaccinePopup() {
    const vaccineCard = document.querySelector(
        ".lch-tim-chng-sp-ti"
    );

    if (!vaccineCard) return;

    vaccineCard.style.cursor = "pointer";

    vaccineCard.onclick = async () => {
        if (!homeUpcomingVaccineSchedule?.schedule_id) {
            console.warn(
                "[HOME] Không tìm thấy schedule_id của lịch tiêm:",
                homeUpcomingVaccineSchedule
            );
            return;
        }

        try {
            const { openHomeVaccineStatusPopup } = await import(
                "../vaccination/vaccine-board/vaccine-board.js"
            );

            openHomeVaccineStatusPopup(
                homeUpcomingVaccineSchedule
            );
        } catch (error) {
            console.error(
                "[HOME] Không thể mở popup cập nhật tiêm chủng:",
                error
            );
        }
    };
}

// Lắng nghe sự kiện cập nhật lịch tiêm thành công
if (!window.__homeVaccineUpdateListener) {
    window.__homeVaccineUpdateListener = () => {
        loadHomeVaccines();
    };

    window.addEventListener(
        "vaccine-schedule-updated",
        window.__homeVaccineUpdateListener
    );
}

// =====================================================
// 2. TĂNG TRƯỞNG
// =====================================================

async function loadHomeGrowth() {
    try {
        const response = await apiRequest("/growth/me");
        const measurements = getResponseItems(response);

        console.log("[HOME] Dữ liệu tăng trưởng:", measurements);

        renderHomeGrowth(measurements);
    } catch (error) {
        console.error("[HOME] Lỗi tải tăng trưởng:", error);
    }
}

function sortGrowthMeasurements(items) {
    return [...items].sort((a, b) => {
        const dateA = parseDate(a.measure_date)?.getTime() || 0;
        const dateB = parseDate(b.measure_date)?.getTime() || 0;

        if (dateA !== dateB) return dateB - dateA;

        return Number(b.measure_id || 0) -
            Number(a.measure_id || 0);
    });
}

function renderHomeGrowth(items) {
    const measurements = sortGrowthMeasurements(items);
    const latest = measurements[0];
    const previous = measurements[1];

    const weightValue = document.querySelector(
        ".cn-nng .text-wrapper-6"
    );

    const weightChange = document.querySelector(
        ".cn-nng .text-wrapper-8"
    );

    const heightValue = document.querySelector(
        ".chiu-cao .text-wrapper-6"
    );

    const heightChange = document.querySelector(
        ".chiu-cao .text-wrapper-10"
    );

    if (!latest) {
        if (weightValue) weightValue.textContent = "--";
        if (heightValue) heightValue.textContent = "--";

        if (weightChange) weightChange.textContent = "Chưa có dữ liệu";
        if (heightChange) heightChange.textContent = "Chưa có dữ liệu";

        setText(".text-wrapper-25", "Bé chưa có dữ liệu đo tăng trưởng.");

        const figure = document.querySelector(
            "figure.xu-hng-cn-nng-v-chiu"
        );

        if (figure) renderGrowthChart([], figure);
        return;
    }

    if (weightValue) {
        weightValue.textContent =
            latest.weight !== null && latest.weight !== undefined
                ? formatNumber(latest.weight)
                : "--";
    }

    if (heightValue) {
        heightValue.textContent =
            latest.height !== null && latest.height !== undefined
                ? formatNumber(latest.height)
                : "--";
    }

    renderGrowthChange(
        weightChange,
        latest.weight,
        previous?.weight,
        "kg"
    );

    renderGrowthChange(
        heightChange,
        latest.height,
        previous?.height,
        "cm"
    );

    renderGrowthAssessment(latest, previous);

    const figure = document.querySelector(
        "figure.xu-hng-cn-nng-v-chiu"
    );

    if (figure) {
        renderGrowthChart(measurements, figure);
    }
}

function renderGrowthChange(element, currentValue, previousValue, unit) {
    if (!element) return;

    if (
        currentValue === null ||
        currentValue === undefined ||
        previousValue === null ||
        previousValue === undefined
    ) {
        element.textContent = "Chưa có lần đo trước";
        return;
    }

    const current = Number(currentValue);
    const previous = Number(previousValue);

    if (!Number.isFinite(current) || !Number.isFinite(previous)) {
        element.textContent = "Chưa có lần đo trước";
        return;
    }

    const difference = current - previous;

    if (Math.abs(difference) < 0.05) {
        element.textContent = "Không thay đổi";
    } else if (difference > 0) {
        element.textContent = `↑ ${formatNumber(difference)} ${unit}`;
    } else {
        element.textContent = `↓ ${formatNumber(Math.abs(difference))} ${unit}`;
    }
}

// =====================================================
// 3. NHẬN XÉT TĂNG TRƯỞNG
// =====================================================

function normalizeGrowthStatus(status) {
    const value = String(status || "").trim().toLowerCase();

    const map = {
        "suy dinh dưỡng": "Suy dinh dưỡng",
        "nhẹ cân": "Nhẹ cân",
        "bình thường": "Bình thường",
        "thừa cân": "Thừa cân",
        "béo phì": "Béo phì",
        "malnutrition": "Suy dinh dưỡng",
        "underweight": "Nhẹ cân",
        "normal": "Bình thường",
        "overweight": "Thừa cân",
        "obese": "Béo phì"
    };

    return map[value] || status || "Chưa có đánh giá";
}

function renderGrowthAssessment(latest, previous) {
    const element = document.querySelector(".text-wrapper-25");
    if (!element) return;

    const status = normalizeGrowthStatus(latest.growth_status);
    const previousStatus = previous
        ? normalizeGrowthStatus(previous.growth_status)
        : null;

    let message = "";

    switch (status) {
        case "Bình thường":
            message = "Bé đang phát triển ổn định, tình trạng thể trạng nằm trong mức bình thường theo độ tuổi.";
            break;

        case "Nhẹ cân":
            message = "Bé hiện đang ở mức NHẸ CÂN. Bố mẹ nên chú ý chế độ dinh dưỡng và theo dõi sự phát triển của bé thường xuyên.";
            break;

        case "Suy dinh dưỡng":
            message = "Kết quả đánh giá ghi nhận bé đang có dấu hiệu SUY DINH DƯỠNG. Bố mẹ nên trao đổi với nhân viên y tế để được tư vấn phù hợp.";
            break;

        case "Thừa cân":
            message = "Bé hiện đang ở mức THỪA CÂN. Bố mẹ nên chú ý chế độ ăn uống, vận động và theo dõi tình trạng phát triển của bé.";
            break;

        case "Béo phì":
            message = "Kết quả đánh giá ghi nhận bé đang ở mức BÉO PHÌ. Bố mẹ nên đưa bé đến cơ sở y tế để được tư vấn cụ thể.";
            break;

        default:
            message = `Tình trạng phát triển hiện tại của bé: ${status}.`;
    }

    if (previous) {
        if (status !== previousStatus) {
            message += ` So với lần đánh giá trước, tình trạng của bé đã thay đổi từ "${previousStatus}" sang "${status}".`;
        } else {
            message += " Tình trạng đánh giá chưa thay đổi so với lần ghi nhận trước.";
        }
    } else {
        message += " Đây là lần đánh giá đầu tiên được ghi nhận trên hệ thống.";
    }

    element.textContent = message;
}

// =====================================================
// 4. BIỂU ĐỒ HAI ĐƯỜNG - HAI TRỤC TUNG
// =====================================================

function renderGrowthChart(measurements, figure) {
    if (!figure) return;

    const legend = figure.querySelector(".ch-thch-biu");

    [...figure.children].forEach(child => {
        if (child !== legend) child.remove();
    });

    if (!measurements.length) {
        const empty = document.createElement("p");
        empty.textContent = "Chưa có dữ liệu tăng trưởng";
        empty.style.textAlign = "center";
        figure.insertBefore(empty, legend || null);
        return;
    }

    const data = [...measurements].sort((a, b) => {
        const dateA = parseDate(a.measure_date)?.getTime() || 0;
        const dateB = parseDate(b.measure_date)?.getTime() || 0;
        return dateA - dateB;
    });

    const width = 360;
    const height = 210;
    const left = 43;
    const right = 43;
    const top = 18;
    const bottom = 32;

    const chartWidth = width - left - right;
    const chartHeight = height - top - bottom;

    const WEIGHT_COLOR = "#730364";
    const HEIGHT_COLOR = "#EC83B6";
    const GRID_COLOR = "#F6D5EB";
    const TEXT_COLOR = "#888888";

    const weightValues = data
        .map(item => Number(item.weight))
        .filter(value => Number.isFinite(value) && value > 0);

    const heightValues = data
        .map(item => Number(item.height))
        .filter(value => Number.isFinite(value) && value > 0);

    function getRange(values) {
        if (!values.length) return { min: 0, max: 1 };

        const min = Math.min(...values);
        const max = Math.max(...values);
        const padding = Math.max((max - min) * 0.2, 1);

        return {
            min: Math.max(0, Math.floor(min - padding)),
            max: Math.ceil(max + padding)
        };
    }

    const weightRange = getRange(weightValues);
    const heightRange = getRange(heightValues);

    function x(index) {
        return data.length === 1
            ? left + chartWidth / 2
            : left + index / (data.length - 1) * chartWidth;
    }

    function y(value, range) {
        return top + chartHeight -
            ((value - range.min) / (range.max - range.min)) * chartHeight;
    }

    function createSVG(tag, attributes = {}) {
        const node = document.createElementNS(
            "http://www.w3.org/2000/svg",
            tag
        );

        Object.entries(attributes).forEach(([key, value]) => {
            node.setAttribute(key, value);
        });

        return node;
    }

    function addText(svg, xPos, yPos, value, options = {}) {
        const node = createSVG("text", {
            x: xPos,
            y: yPos,
            fill: options.color || TEXT_COLOR,
            "font-size": options.size || 9,
            "text-anchor": options.anchor || "middle",
            "font-family": "Arial, sans-serif"
        });

        node.textContent = value;
        svg.appendChild(node);
    }

    const svg = createSVG("svg", {
        viewBox: `0 0 ${width} ${height}`,
        width: "100%",
        height: height,
        preserveAspectRatio: "none",
        class: "home-growth-svg",
        role: "img",
        "aria-label": "Biểu đồ cân nặng và chiều cao"
    });

    for (let i = 0; i <= 4; i++) {
        const yy = top + i / 4 * chartHeight;

        svg.appendChild(createSVG("line", {
            x1: left,
            y1: yy,
            x2: width - right,
            y2: yy,
            stroke: GRID_COLOR,
            "stroke-width": 1,
            "stroke-dasharray": "3 3"
        }));
    }

    // Trục trái - cân nặng
    svg.appendChild(createSVG("line", {
        x1: left,
        y1: top,
        x2: left,
        y2: top + chartHeight,
        stroke: WEIGHT_COLOR,
        "stroke-width": 1.5
    }));

    for (let i = 0; i <= 4; i++) {
        const value = weightRange.max -
            i / 4 * (weightRange.max - weightRange.min);

        const yy = top + i / 4 * chartHeight;

        addText(
            svg,
            left - 7,
            yy + 3,
            value.toFixed(1),
            { color: WEIGHT_COLOR, anchor: "end" }
        );
    }

    // Trục phải - chiều cao
    svg.appendChild(createSVG("line", {
        x1: width - right,
        y1: top,
        x2: width - right,
        y2: top + chartHeight,
        stroke: HEIGHT_COLOR,
        "stroke-width": 1.5
    }));

    for (let i = 0; i <= 4; i++) {
        const value = heightRange.max -
            i / 4 * (heightRange.max - heightRange.min);

        const yy = top + i / 4 * chartHeight;

        addText(
            svg,
            width - right + 7,
            yy + 3,
            value.toFixed(1),
            { color: HEIGHT_COLOR, anchor: "start" }
        );
    }

    // Trục ngang
    svg.appendChild(createSVG("line", {
        x1: left,
        y1: top + chartHeight,
        x2: width - right,
        y2: top + chartHeight,
        stroke: "#D8D2DC",
        "stroke-width": 1
    }));

    function drawSeries(key, range, color) {
        const points = data
            .map((item, index) => {
                const value = Number(item[key]);

                if (!Number.isFinite(value) || value <= 0) {
                    return null;
                }

                return {
                    x: x(index),
                    y: y(value, range)
                };
            })
            .filter(Boolean);

        if (!points.length) return;

        if (points.length > 1) {
            const pathData = points
                .map((point, index) =>
                    `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`
                )
                .join(" ");

            svg.appendChild(createSVG("path", {
                d: pathData,
                fill: "none",
                stroke: color,
                "stroke-width": 2.5,
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            }));
        }

        points.forEach(point => {
            svg.appendChild(createSVG("circle", {
                cx: point.x,
                cy: point.y,
                r: 3.5,
                fill: color,
                stroke: "#FFFFFF",
                "stroke-width": 1.5
            }));
        });
    }

    drawSeries("weight", weightRange, WEIGHT_COLOR);
    drawSeries("height", heightRange, HEIGHT_COLOR);

    const indexes = data.length <= 4
        ? data.map((_, index) => index)
        : [0, Math.floor((data.length - 1) / 2), data.length - 1];

    indexes.forEach(index => {
        const date = parseDate(data[index].measure_date);
        if (!date) return;

        addText(
            svg,
            x(index),
            height - 8,
            `${date.getDate()}/${date.getMonth() + 1}`
        );
    });

    figure.insertBefore(svg, legend || null);
}

// =====================================================
// DINH DƯỠNG THEO ĐỘ TUỔI
// =====================================================

function renderNutritionByAge() {
    const notebook = document.querySelector(".notebook-paper");

    if (!notebook) return;

    let infantContent = notebook.querySelector(
        ".infant-feeding-content"
    );

    if (!infantContent) {
        infantContent = document.createElement("div");

        infantContent.className = "infant-feeding-content";

        infantContent.innerHTML = `
            <div class="infant-nutrition">

                <!-- TIÊU ĐỀ -->
                <div class="meal-header">
                    <span class="vector-wrapper" aria-hidden="true">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" width="20px" height="20px"
                            fill="#FFFFFF">
                            <path
                                d="M6.25,18V9.9Q5.27,9.65 4.64,8.85T4,7V2H5.5V7H6.25V2h1.5V7H8.5V2H10V7q0,1.06-0.64,1.85T7.75,9.9V18H6.25Zm8.25,0V11H12V6q0-1.66 1.17-2.83T16,2V18H14.5Z" />
                        </svg>
                    </span>

                    <h1 class="text-wrapper-26" id="menu-title">
                        Thực đơn hôm nay
                    </h1>
                </div>

                <!-- THỎ DINH DƯỠNG -->
                <div class="meal-mascot-2">
                    <img
                        src="/src/assets/images/thỏ dinh dưỡng.png"
                        alt="Thỏ dinh dưỡng"
                        class="meal-mascot-2-image"
                    >
                </div>

                <!-- GIỚI THIỆU DINH DƯỠNG -->
                <section
                    class="gii-thiu-dinh-dng"
                    aria-labelledby="introduction-title"
                >
                    <article class="li-gii-thiu">

                        <img
                            class="generated"
                            src="/src/assets/images/bình sữa.png"
                            alt="Bình sữa minh họa nguồn dinh dưỡng cho bé"
                        >

                        <h2 class="ti-u-gi-i-thi-u" id="introduction-title">
                            Sữa mẹ là nguồn dinh dưỡng chính
                        </h2>

                        <p class="m-t-giai-o-n-b-s-a">
                            Giai đoạn bú sữa hoàn toàn, chưa cần thực đơn ăn dặm
                        </p>

                    </article>
                </section>

                <!-- KHUYẾN NGHỊ DINH DƯỠNG -->
                <section
                    class="khuyn-ngh-dinh-dng"
                    aria-labelledby="recommendation-title"
                >
                    <div class="biu-tng-tri-tim-chm" aria-hidden="true">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            width="24"
                            height="24"
                            fill="#FFFFFF"
                        >
                            <path d="M12,21l-1.45-1.3q-2.53-2.27-4.18-3.92q-1.65-1.65-2.63-2.96Q2.78,11.5 2.39,10.4T2,8.15Q2,5.8 3.58,4.22T7.5,2.65q1.3,0 2.48,0.55T12,4.75q0.85-1 2.03-1.55T16.5,2.65q2.35,0 3.93,1.57T22,8.15q0,1.15-0.39,2.25t-1.36,2.41q-0.97,1.31-2.63,2.96q-1.65,1.65-4.17,3.92L12,21Zm0-2.7q2.4-2.15 3.95-3.69t2.45-2.67t1.25-2.03Q20,9.02 20,8.15q0-1.5-1-2.5t-2.5-1q-1.17,0-2.17,0.66q-1,0.66-1.38,1.69h-1.9Q10.68,5.97 9.68,5.31T7.5,4.65q-1.5,0-2.5,1T4,8.15Q4,9.02 4.35,9.91T5.6,11.94t2.45,2.67T12,18.3Zm0-6.83Z"/>
                        </svg>
                    </div>

                    <div class="div">
                        <h2 class="m-c-khuy-n-ngh" id="recommendation-title">
                            0–6 tháng
                        </h2>

                        <p class="p">
                            Khuyến nghị nuôi con bằng sữa mẹ hoàn toàn trong 6 tháng đầu
                        </p>
                    </div>
                </section>

                <!-- HƯỚNG DẪN CHĂM SÓC -->
                <section
                    class="hng-dn-chm-sc"
                    aria-labelledby="care-guidance-title"
                >
                    <h2 class="sr-only" id="care-guidance-title">
                        Hướng dẫn chăm sóc
                    </h2>

                    <!-- BÚ THEO NHU CẦU -->
                    <article class="div-2">

                        <div class="biu-tng-b-theo-nhu" aria-hidden="true">
                            <div class="vector-wrapper">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#730364"><path d="M8,7Q7.58,7 7.29,6.71Q7,6.43 7,6T7.29,5.29T8,5h3V3q0-0.43 0.29-0.71T12,2t0.71,0.29T13,3V5h3q0.43,0 0.71,0.29T17,6T16.71,6.71T16,7H8ZM9,22q-0.82,0-1.41-0.59T7,20V11Q7,9.75 7.88,8.88T10,8h4q1.25,0 2.13,0.88T17,11v9q0,0.82-0.59,1.41T15,22H9Zm0-2h6V11q0-0.43-0.29-0.71T14,10H10q-0.42,0-0.71,0.29T9,11v1h2q0.43,0 0.71,0.29T12,13t-0.29,0.71T11,14H9v2h2q0.43,0 0.71,0.29T12,17t-0.29,0.71T11,18H9v2Zm0,0V11q0-0.43 0-0.71T9,10t0,0.29T9,11v1v2v2v2v2Z"/></svg>
                            </div>
                        </div>

                        <div class="div">
                            <h3 class="ti-u-2">
                                Bú theo nhu cầu
                            </h3>

                            <p class="p">
                                Cho bé bú khi có dấu hiệu đói, cả ngày và đêm. Đồng thời, kiểm soát thời gian và tình trạng bú của bé.
                            </p>
                        </div>

                    </article>

                    <div class="ng-phn-cch" aria-hidden="true"></div>

                    <!-- LƯU Ý -->
                    <article class="div-2">

                        <div class="biu-tng-theo-di-c-b" aria-hidden="true">
                            <div class="vector-wrapper">
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#9A0000"><path d="M1,21L12,2L23,21H1Zm3.45-2h15.1L12,6L4.45,19Zm8.26-1.29Q13,17.43 13,17t-0.29-0.71T12,16t-0.71,0.29T11,17t0.29,0.71T12,18t0.71-0.29ZM11,15h2V10H11v5Zm1-2.5Z"/></svg>
                            </div>
                        </div>

                        <div class="div">
                            <h3 class="ti-u-3">
                                Lưu ý
                            </h3>

                            <p class="m-t-2">
                                Không tự ý cho bé ăn dặm, uống nước lọc hoặc các loại nước khác
                                trước 6 tháng tuổi, trừ trường hợp có chỉ định chuyên môn
                            </p>
                        </div>

                    </article>
                </section>

            </div>
        `;

        notebook.appendChild(infantContent);
    }

    const mascot = notebook.querySelector(".meal-mascot");
    const mealContent = notebook.querySelector(".meal-content");

    if (isBabyUnderSixMonths()) {
        infantContent.style.display = "flex";

        if (mascot) mascot.style.display = "none";
        if (mealContent) mealContent.style.display = "none";

        console.log("[HOME] Hiển thị chế độ dinh dưỡng dưới 6 tháng.");

    } else {
        infantContent.style.display = "none";

        if (mascot) mascot.style.display = "";
        if (mealContent) mealContent.style.display = "";

        console.log("[HOME] Hiển thị thực đơn ăn dặm từ 6 tháng.");
    }
}

// =====================================================
// 5. THỰC ĐƠN TUẦN
// =====================================================

let homeMealItems = [];
let selectedMealDate = new Date();

const MEAL_CONFIG = [
    {
        key: "breakfast",
        type: "Bữa sáng",
        card: ".mealcard-breakfast",
        name: ".ch-o-y-n-m-ch-chu-i",
        image: ".image-removebg"
    },
    {
        key: "lunch",
        type: "Bữa trưa",
        card: ".mealcard-breakfast-2",
        name: ".ch-o-y-n-m-ch-chu-i-2",
        image: ".image-removebg-2"
    },
    {
        key: "afternoon",
        type: "Bữa chiều",
        card: ".mealcard-breakfast-3",
        name: ".ch-o-y-n-m-ch-chu-i-3",
        image: ".image-removebg-3"
    },
    {
        key: "dinner",
        type: "Bữa tối",
        card: ".mealcard-breakfast-4",
        name: ".ch-o-y-n-m-ch-chu-i-4",
        image: ".image-removebg-4"
    }
];

function getMealWeekday(date) {
    const day = date.getDay();
    return day === 0 ? 7 : day;
}

function normalizeMealType(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function getMealTypeKey(value) {
    const type = normalizeMealType(value);

    if (
        type.includes("sang") ||
        type.includes("breakfast")
    ) {
        return "breakfast";
    }

    if (
        type.includes("trua") ||
        type.includes("lunch")
    ) {
        return "lunch";
    }

    if (
        type.includes("chieu") ||
        type.includes("afternoon") ||
        type.includes("snack")
    ) {
        return "afternoon";
    }

    if (
        type.includes("toi") ||
        type.includes("dinner")
    ) {
        return "dinner";
    }

    return "";
}

function getMealsForSelectedDate() {
    const selectedDateString = localDateString(selectedMealDate);
    const selectedWeekday = getMealWeekday(selectedMealDate);

    const exactDateMeals = homeMealItems.filter(meal => {
        if (!meal.meal_date) return false;

        const date = parseDate(meal.meal_date);

        return date &&
            localDateString(date) === selectedDateString;
    });

    if (exactDateMeals.length > 0) {
        return exactDateMeals;
    }

    return homeMealItems.filter(meal =>
        Number(meal.day_of_week) === selectedWeekday
    );
}

function restoreMealImage(imageElement) {
    if (!imageElement) return;

    if (!imageElement.dataset.originalSrc) {
        imageElement.dataset.originalSrc =
            imageElement.getAttribute("src") || "";
    }

    if (imageElement.dataset.originalSrc) {
        imageElement.onerror = null;
        imageElement.src = imageElement.dataset.originalSrc;
    }
}

function updateMealImage(imageElement, imageUrl) {
    if (!imageElement) return;

    const url = String(imageUrl || "").trim();

    if (!url) return;

    const normalizedPath = url
        .replace(/\\/g, "/")
        .replace(/^public\//i, "");

    const imageSrc = /^https?:\/\//i.test(normalizedPath)
        ? normalizedPath
        : `/${normalizedPath.replace(/^\/+/, "")}`;

    imageElement.onerror = null;
    imageElement.src = imageSrc;
}

// =====================================================
// MỞ CHI TIẾT MÓN ĂN
// =====================================================

async function openHomeDishDetail(meal) {
    if (!meal) return;

    try {
        sessionStorage.setItem(
            "selected_meal_detail",
            JSON.stringify(meal)
        );

        sessionStorage.setItem("dish_previous_page", "home");
        window.location.hash = "#dish";

        const { renderMealDetail } = await import(
            "../growth/dish/dish.js"
        );

        renderMealDetail();

    } catch (error) {
        console.error(
            "[HOME] Không thể mở chi tiết món ăn:",
            error
        );
    }
}

function renderMealsForDate() {
    const dateElement = document.querySelector(
        ".date-navigation .th"
    );

    if (dateElement) {
        dateElement.textContent =
            selectedMealDate.toLocaleDateString("vi-VN", {
                weekday: "long",
                day: "2-digit",
                month: "2-digit",
                year: "numeric"
            });

        if (dateElement.tagName.toLowerCase() === "time") {
            dateElement.setAttribute(
                "datetime",
                localDateString(selectedMealDate)
            );
        }
    }

    const meals = getMealsForSelectedDate();

    console.log("[HOME] Thực đơn ngày đang xem:", meals);

    MEAL_CONFIG.forEach(config => {
        const card = document.querySelector(config.card);
        const nameElement = document.querySelector(config.name);
        const imageElement = document.querySelector(config.image);

        if (!card) return;

        const meal = meals.find(item =>
            getMealTypeKey(item.meal_type) === config.key
        );

        // Cho phép bấm thẻ món ăn để xem chi tiết
        card.style.cursor = meal ? "pointer" : "default";

        card.onclick = meal
            ? () => openHomeDishDetail(meal)
            : null;

        if (!meal) {
            if (nameElement) {
                nameElement.textContent = "Chưa có thực đơn";
            }

            restoreMealImage(imageElement);

            const servingElement = card.querySelector(
                "[data-meal-serving]"
            );

            if (servingElement) {
                servingElement.textContent = "";
            }

            return;
        }

        if (nameElement) {
            nameElement.textContent =
                meal.dish_name || "Món ăn của bé";
        }

        updateMealImage(
            imageElement,
            meal.dish_image
        );

        const servingElement = card.querySelector(
            "[data-meal-serving]"
        );

        if (servingElement) {
            servingElement.textContent =
                meal.serving_size || "";
        }
    });

    animateMealChange();
}

async function loadHomeMeals() {
    try {
        const response = await apiRequest(
            "/meals/weekly/current"
        );

        homeMealItems = getResponseItems(response);

        console.log(
            "[HOME] Dữ liệu thực đơn:",
            homeMealItems
        );

        renderMealsForDate();
    } catch (error) {
        console.error(
            "[HOME] Lỗi tải thực đơn:",
            error
        );
    }
}

// Điều hướng ngày trước / ngày sau trong phạm vi 1 tuần
function setupMealNavigation() {
    const navigation = document.querySelector(".date-navigation");
    if (!navigation) return;

    const previous = navigation.querySelector(".previous-day");
    const next = navigation.querySelector(".next-day");

    if (!previous || !next) return;

    const startOfWeek = new Date(selectedMealDate);
    const weekday = getMealWeekday(startOfWeek);

    startOfWeek.setDate(
        startOfWeek.getDate() - weekday + 1
    );
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    previous.onclick = () => {
        const newDate = new Date(selectedMealDate);
        newDate.setDate(newDate.getDate() - 1);

        if (newDate < startOfWeek) return;

        selectedMealDate = newDate;
        renderMealsForDate();
    };

    next.onclick = () => {
        const newDate = new Date(selectedMealDate);
        newDate.setDate(newDate.getDate() + 1);

        if (newDate > endOfWeek) return;

        selectedMealDate = newDate;
        renderMealsForDate();
    };
}

// =====================================================
// 6. ĐIỀU HƯỚNG
// =====================================================

function setupHomeNavigation() {
    renderBottomNav(document.body, "home", async tabId => {
        switch (tabId) {
            case "home":
                renderHome();
                break;

            case "ai": {
                const { renderAIAssistant } = await import(
                    "../ai-assistant/ai-assistant.js"
                );
                renderAIAssistant();
                break;
            }

            case "vaccination": {
                const { renderVaccineBoard } = await import(
                    "../vaccination/vaccine-board/vaccine-board.js"
                );
                renderVaccineBoard();
                break;
            }

            case "growth": {
                const { renderGrowth } = await import(
                    "../growth/growth-board/growth.js"
                );
                renderGrowth();
                break;
            }

            case "profile": {
                const { renderProfile } = await import(
                    "../profile/profile.js"
                );
                renderProfile();
                break;
            }
        }
    });
}

// =====================================================
// 7. THÔNG BÁO HOME
// =====================================================

let homeNotifications = [];
let homeNotificationLoading = false;

// Lấy danh sách thông báo từ Backend
async function loadHomeNotifications() {
    if (homeNotificationLoading) return;

    homeNotificationLoading = true;

    const list = document.querySelector("#notification-list");

    try {
        const response = await apiRequest("/notifications?limit=50");

        homeNotifications = Array.isArray(response?.notifications)
            ? response.notifications
            : [];

        renderHomeNotifications(response);

    } catch (error) {
        console.error("[HOME] Lỗi tải thông báo:", error);

        if (list) {
            list.replaceChildren();

            const message = document.createElement("p");
            message.textContent = "Không thể tải thông báo. Ba mẹ vui lòng thử lại.";
            message.style.textAlign = "center";
            message.style.padding = "16px";

            list.appendChild(message);
        }
    } finally {
        homeNotificationLoading = false;
    }
}

// Hiển thị số thông báo chưa đọc
function renderNotificationCount(count) {
    const badge = document.querySelector("#notification-count");

    if (!badge) return;

    const unreadCount = Math.max(0, Number(count) || 0);

    badge.textContent = unreadCount > 99
        ? "99+"
        : String(unreadCount);

    badge.hidden = unreadCount === 0;
    badge.style.display = unreadCount > 0 ? "" : "none";
}

// Định dạng thời gian thông báo
function formatNotificationDate(value) {
    if (!value) return "";

    let dateString = value;

    // SQLite có thể trả datetime UTC nhưng không kèm ký hiệu Z
    if (
        typeof dateString === "string" &&
        !dateString.endsWith("Z") &&
        !/[+-]\d{2}:\d{2}$/.test(dateString)
    ) {
        dateString += "Z";
    }

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return "";

    return new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(date);
}

// Nội dung theo loại thông báo
function getNotificationTypeInfo(type) {
    switch (type) {
        case "vaccine":
            return {
                label: "TIÊM CHỦNG",
                color: "#730364"
            };

        case "growth":
            return {
                label: "TĂNG TRƯỞNG",
                color: "#730364"
            };

        case "meal":
            return {
                label: "DINH DƯỠNG",
                color: "#730364"
            };

        default:
            return {
                label: "THÔNG BÁO",
                color: "#730364"
            };
    }
}

// Chuyển đến module tương ứng
async function openNotificationTarget(notification) {
    const target = String(notification?.target || "").toLowerCase();

    try {
        if (
            target === "vaccination" ||
            target.includes("vaccine")
        ) {
            const { renderVaccineBoard } = await import(
                "../vaccination/vaccine-board/vaccine-board.js"
            );

            renderVaccineBoard();
            return;
        }

        if (
            target === "growth" ||
            target.includes("growth")
        ) {
            const { renderGrowth } = await import(
                "../growth/growth-board/growth.js"
            );

            renderGrowth();
            return;
        }

        if (
            target === "nutrition" ||
            target.includes("meal")
        ) {
            const { renderGrowth } = await import(
                "../growth/growth-board/growth.js"
            );

            renderGrowth();
            return;
        }

        console.warn(
            "[HOME] Chưa xác định được trang đích:",
            notification?.target
        );

    } catch (error) {
        console.error(
            "[HOME] Không thể mở trang từ thông báo:",
            error
        );
    }
}

// Đánh dấu một thông báo đã đọc
async function markHomeNotificationRead(notification) {
    if (!notification || notification.is_read) return true;

    try {
        await apiRequest(
            `/notifications/${notification.notification_id}/read`,
            { method: "PATCH" }
        );

        notification.is_read = true;

        return true;

    } catch (error) {
        console.error(
            "[HOME] Không thể đánh dấu thông báo đã đọc:",
            error
        );

        return false;
    }
}

// Đánh dấu tất cả thông báo đã đọc
async function markAllHomeNotificationsRead() {
    const button = document.querySelector("#notification-read-all");

    if (button) button.disabled = true;

    try {
        await apiRequest(
            "/notifications/read-all",
            { method: "PATCH" }
        );

        await loadHomeNotifications();

    } catch (error) {
        console.error(
            "[HOME] Không thể đánh dấu tất cả đã đọc:",
            error
        );

        alert("Không thể cập nhật trạng thái thông báo. Vui lòng thử lại.");

    } finally {
        if (button) button.disabled = false;
    }
}

// Hiển thị danh sách thông báo
function renderHomeNotifications(response) {
    const list = document.querySelector("#notification-list");

    if (!list) {
        console.warn("[HOME] Không tìm thấy #notification-list");
        return;
    }

    renderNotificationCount(response?.unread_count);

    list.replaceChildren();

    if (!homeNotifications.length) {
        const empty = document.createElement("div");

        empty.className = "notification-empty";
        empty.textContent = "Ba mẹ chưa có thông báo nào.";

        empty.style.textAlign = "center";
        empty.style.padding = "24px 12px";
        empty.style.color = "#730364";

        list.appendChild(empty);
        return;
    }

    homeNotifications.forEach(notification => {
        const info = getNotificationTypeInfo(
            notification.notification_type
        );

        const item = document.createElement("button");

        item.type = "button";
        item.className = "home-notification-item";

        item.style.width = "100%";
        item.style.display = "flex";
        item.style.alignItems = "flex-start";
        item.style.gap = "12px";
        item.style.padding = "13px";
        item.style.border = "none";
        item.style.borderBottom = "1px solid #F2E5EF";
        item.style.background = notification.is_read
            ? "#FFFFFF"
            : "#FFF5FB";
        item.style.textAlign = "left";
        item.style.cursor = "pointer";
        item.style.font = "inherit";

        const icon = document.createElement("span");

        icon.textContent = info.icon;
        icon.style.fontSize = "23px";
        icon.style.flexShrink = "0";

        const content = document.createElement("div");

        content.style.flex = "1";
        content.style.minWidth = "0";

        const heading = document.createElement("div");

        heading.style.display = "flex";
        heading.style.alignItems = "center";
        heading.style.justifyContent = "space-between";
        heading.style.gap = "8px";

        const title = document.createElement("strong");

        title.textContent = notification.title || "Thông báo";
        title.style.color = "#730364";
        title.style.fontSize = "13px";

        heading.appendChild(title);

        if (!notification.is_read) {
            const unreadDot = document.createElement("span");

            unreadDot.style.width = "8px";
            unreadDot.style.height = "8px";
            unreadDot.style.borderRadius = "50%";
            unreadDot.style.background = "#E83E9B";
            unreadDot.style.flexShrink = "0";

            heading.appendChild(unreadDot);
        }

        const type = document.createElement("div");

        type.textContent = info.label;
        type.style.color = info.color;
        type.style.fontSize = "10px";
        type.style.fontWeight = "700";
        type.style.marginTop = "5px";

        const message = document.createElement("p");

        message.textContent = notification.message || "";
        message.style.color = "#730364";
        message.style.fontSize = "12px";
        message.style.lineHeight = "1.5";
        message.style.margin = "5px 0";

        const time = document.createElement("small");

        time.textContent = formatNotificationDate(
            notification.created_at
        );

        time.style.color = "#730364";
        time.style.fontSize = "10px";

        content.appendChild(heading);
        content.appendChild(type);
        content.appendChild(message);
        content.appendChild(time);

        item.appendChild(icon);
        item.appendChild(content);

        item.addEventListener("click", async () => {
            const marked = await markHomeNotificationRead(notification);

            if (!marked) return;

            renderHomeNotifications({
                unread_count: homeNotifications.filter(
                    item => !item.is_read
                ).length,
                notifications: homeNotifications
            });

            await openNotificationTarget(notification);
        });

        list.appendChild(item);
    });

}

// Gắn sự kiện popup thông báo
function setupHomeNotifications() {
    const notificationButton = document.querySelector(".thng-bo");
    const popup = document.querySelector("#home-notification-popup");
    const closeButton = document.querySelector("#notification-close");
    const readAllButton = document.querySelector("#notification-read-all");

    if (!notificationButton || !popup || !closeButton) {
        console.warn("[HOME] Thiếu thành phần popup thông báo.");
        return;
    }

    if (notificationButton.dataset.notificationBound === "true") {
        return;
    }

    notificationButton.dataset.notificationBound = "true";

    function openPopup() {
        popup.hidden = false;

        notificationButton.setAttribute("aria-expanded", "true");

        loadHomeNotifications();
    }

    function closePopup() {
        popup.hidden = true;

        notificationButton.setAttribute("aria-expanded", "false");
    }

    notificationButton.setAttribute("aria-expanded", "false");

    notificationButton.addEventListener("click", event => {
        event.stopPropagation();

        if (popup.hidden) {
            openPopup();
        } else {
            closePopup();
        }
    });

    closeButton.addEventListener("click", event => {
        event.stopPropagation();
        closePopup();
    });

    if (readAllButton) {
        readAllButton.addEventListener("click", event => {
            event.stopPropagation();
            markAllHomeNotificationsRead();
        });
    }

    popup.addEventListener("click", event => {
        event.stopPropagation();
    });

    document.addEventListener("click", event => {
        if (
            !popup.hidden &&
            !popup.contains(event.target) &&
            !notificationButton.contains(event.target)
        ) {
            closePopup();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !popup.hidden) {
            closePopup();
        }
    });

    // Tải số thông báo chưa đọc ngay khi vào Home
    loadHomeNotifications();
}


export function renderHome() {
    const app = document.querySelector("#app");

    if (!app) {
        console.error("Không tìm thấy #app");
        return;
    }

    app.innerHTML = homeHTML;

    selectedMealDate = new Date();
    homeChildAgeMonths = null;

    setupHomeNavigation();
    setupMealNavigation();
    setupHomeVaccinePopup();
    setupHomeGrowthPopup();
    setupHomeNotifications();

    window.location.hash = "#home";

    // Hiện trang ngay, tải dữ liệu song song
    loadHomeGrowth();
    loadHomeVaccines().then(() => {
        if (!isBabyUnderSixMonths()) {
            loadHomeMeals();
        }
    });
}


// =====================================================
// 8. HIỆU ỨNG CHUYỂN THỰC ĐƠN
// =====================================================

function animateMealChange() {
    const mealCards = [
        { selector: ".mealcard-breakfast", direction: "meal-from-left" },
        { selector: ".mealcard-breakfast-2", direction: "meal-from-right" },
        { selector: ".mealcard-breakfast-3", direction: "meal-from-left" },
        { selector: ".mealcard-breakfast-4", direction: "meal-from-right" }
    ];

    mealCards.forEach(item => {
        const card = document.querySelector(item.selector);
        if (!card) return;

        card.classList.remove("meal-from-left", "meal-from-right");

        void card.offsetWidth;

        card.classList.add(item.direction);
    });
}

function setupHomeGrowthPopup() {
    const weightCard = document.querySelector(".cn-nng");
    const heightCard = document.querySelector(".chiu-cao");

    [weightCard, heightCard].forEach(card => {
        if (!card || card.dataset.growthPopupBound === "true") return;

        card.dataset.growthPopupBound = "true";
        card.style.cursor = "pointer";

        card.addEventListener("click", async () => {
            try {
                const { openGrowthMeasurementPopup } = await import(
                    "../growth/growth-board/growth.js"
                );

                openGrowthMeasurementPopup();
            } catch (error) {
                console.error("Không thể mở popup cập nhật chỉ số:", error);
            }
        });
    });
}