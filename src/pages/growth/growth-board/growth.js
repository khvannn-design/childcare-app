
import growthHTML from "./growth.html?raw";
import "./growth.css";

import { renderBottomNav } from "../../../components/bottom-nav/bottom-nav.js";

const API_BASE_URL = "http://127.0.0.1:8000";

// ========================================
// GỌI API
// ========================================

async function apiRequest(endpoint, options = {}) {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: options.method || "GET",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        ...(options.body ? {
            body: JSON.stringify(options.body)
        } : {})
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.detail || `Lỗi API: ${response.status}`);
    }

    return data;
}

// ========================================
// ĐỊNH DẠNG
// ========================================

function formatNumber(value) {
    if (value === null || value === undefined || value === "") {
        return "--";
    }

    return Number(value).toLocaleString("vi-VN", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
    });
}

function formatDate(value) {
    if (!value) return "--/--/----";

    const parts = String(value).split("T")[0].split("-");

    if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    return value;
}

function sortMeasurements(measurements) {
    return [...measurements].sort((a, b) => {
        const dateA = new Date(a.measure_date).getTime();
        const dateB = new Date(b.measure_date).getTime();

        if (dateA !== dateB) return dateB - dateA;

        return (b.measure_id || 0) - (a.measure_id || 0);
    });
}

// ========================================
// THÔNG TIN BÉ
// ========================================

function renderChildInfo(child) {
    const nameElement = document.querySelector(
        ".PAGE-TNG-TRNG .thng-tin-b .n-i-dung"
    );

    const statusElement = document.querySelector(
        ".PAGE-TNG-TRNG .thng-tin-b .text-wrapper"
    );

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





function renderInfantNutrition() {
    const weeklyMealSection = document.querySelector(
        ".PAGE-TNG-TRNG #weekly-meal-section"
    );

    if (!weeklyMealSection) {
        console.error("Không tìm thấy #weekly-meal-section");
        return;
    }

    let infantContent = document.querySelector(
        ".PAGE-TNG-TRNG .infant-feeding-content"
    );

    if (!infantContent) {
        infantContent = document.createElement("div");
        infantContent.className = "infant-feeding-content";

        weeklyMealSection.parentNode.insertBefore(
            infantContent,
            weeklyMealSection
        );
    }

    infantContent.innerHTML = `
        <main class="s-dinh-dng">

            <!-- TIÊU ĐỀ VÀ ĐỘ TUỔI -->
            <header class="tiu-v-tui">
                <h1 class="ti-u">Dinh dưỡng của bé</h1>

                <div class="nhn-tui" aria-label="Độ tuổi: 0 đến 5 tháng">
                    <span class="s-p-n">0–5 tháng</span>
                </div>
            </header>

            <!-- HÌNH MINH HỌA BÉ DƯỚI 6 THÁNG -->
            <div class="minh-hoa-tre-duoi-6-thang">
                <img
                    src="/src/assets/images/trẻ dưới 6 tháng.png"
                    alt="Minh họa trẻ dưới 6 tháng tuổi"
                >
            </div>

            <!-- GIỚI THIỆU DINH DƯỠNG -->
            <section
                class="gii-thiu-dinh-dng"
                aria-labelledby="gioi-thieu-title"
            >
                <img
                    class="minh-ha-bnh-sa"
                    src="/src/assets/images/bình sữa.png"
                    alt="Minh họa bình sữa"
                >

                <div class="li-gii-thiu">
                    <h2
                        class="ti-u-gi-i-thi-u"
                        id="gioi-thieu-title"
                    >
                        Sữa mẹ là nguồn dinh dưỡng chính
                    </h2>

                    <p class="m-t-giai-o-n-b-s-a">
                        Giai đoạn bú sữa hoàn toàn, chưa cần thực đơn ăn dặm.
                    </p>
                </div>
            </section>


            <!-- LƯU Ý DINH DƯỠNG -->
            <aside
                class="lu-dinh-dng"
                aria-labelledby="lu-y-title"
            >
                <div class="biu-tng-lu" aria-hidden="true">
                    <div class="vector-wrapper">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#875215"><path d="M1,21L12,2L23,21H1Zm3.45-2h15.1L12,6L4.45,19Zm8.26-1.29Q13,17.43 13,17t-0.29-0.71T12,16t-0.71,0.29T11,17t0.29,0.71T12,18t0.71-0.29ZM11,15h2V10H11v5Zm1-2.5Z"/></svg>
                    </div>
                </div>

                <div class="ni-dung-lu">
                    <h2 class="ti-u-2" id="lu-y-title">
                        Lưu ý dinh dưỡng
                    </h2>

                    <p class="p">
                        Không tự ý cho bé ăn dặm, uống nước lọc hoặc các loại
                        nước khác trước 6 tháng tuổi, trừ trường hợp có chỉ
                        định chuyên môn.
                    </p>
                </div>
            </aside>

            <!-- CỘT MỐC ĂN DẶM -->
            <section
                class="ct-mc-n-dm"
                aria-labelledby="cot-moc-title"
            >
                <div class="biu-tng-cy-non" aria-hidden="true">
                    <div class="vector-wrapper">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="24px" width="24px" fill="#FFFFFF"><path d="M5.4,19.6Q4.28,18.48 3.64,17Q3,15.53 3,13.95q0-1.57 0.6-3.11T5.55,7.95q0.88-0.88 2.16-1.5t3.05-0.99t4.03-0.44T19.85,5.2q0.2,2.65 0.13,4.88t-0.41,4.01q-0.34,1.79-0.95,3.13T17.1,19.45q-1.33,1.32-2.81,1.94T11.25,22q-1.63,0-3.17-0.64T5.4,19.6Zm2.8-0.4q0.72,0.43 1.49,0.61T11.25,20q1.15,0 2.28-0.46t2.15-1.49q0.45-0.45 0.91-1.26t0.8-2.13q0.34-1.31 0.51-3.18q0.17-1.86 0.05-4.44Q16.73,7 15.19,7.01T12.13,7.25Q10.6,7.47 9.23,7.97Q7.85,8.48 6.98,9.35q-1.13,1.13-1.55,2.22T5,13.7q0,1.47 0.56,2.59t0.99,1.56q1.05-2 2.78-3.84T13.35,11q-1.8,1.57-3.14,3.56T8.2,19.2Zm0,0Zm0,0Z"/></svg>
                    </div>
                </div>

                <div class="ni-dung-ct-mc">
                    <h2 class="ti-u-3" id="cot-moc-title">
                        Cột mốc ăn dặm
                    </h2>

                    <p class="m-t-2">
                        <span class="span">Khi bé tròn 6 tháng, hệ thống sẽ chuyển sang thực đơn ăn dặm phù
                            hợp với độ tuổi.
                        </span>
                    </p>
                </div>
            </section>

        </main>
    `;

    infantContent.style.display = "none";
}




// ========================================
// CHỈ SỐ HIỆN TẠI
// ========================================

function renderCurrentMeasurements(measurements) {
    const cards = document.querySelectorAll(
        ".PAGE-TNG-TRNG .div-2 .th-ch-s"
    );

    if (cards.length < 2) return;

    const weightCard = cards[0];
    const heightCard = cards[1];

    const latest = measurements[0];
    const previous = measurements[1];

    const weightValue = weightCard.querySelector(".gi-tr");
    const heightValue = heightCard.querySelector(".gi-tr");

    if (!latest) {
        if (weightValue) weightValue.textContent = "-- kg";
        if (heightValue) heightValue.textContent = "-- cm";

        weightCard.querySelector(".p").textContent = "Chưa có dữ liệu đo";
        heightCard.querySelector(".p").textContent = "Chưa có dữ liệu đo";

        const weightGroup = weightCard.querySelector(".group");
        const heightGroup = heightCard.querySelector(".group-2");

        if (weightGroup) weightGroup.style.display = "none";
        if (heightGroup) heightGroup.style.display = "none";

        return;
    }

    if (weightValue) {
        weightValue.textContent = `${formatNumber(latest.weight)} kg`;
    }

    if (heightValue) {
        heightValue.textContent = `${formatNumber(latest.height)} cm`;
    }

    if (!previous) {
        weightCard.querySelector(".p").textContent = "Chưa có lần đo trước";
        heightCard.querySelector(".p").textContent = "Chưa có lần đo trước";

        const weightGroup = weightCard.querySelector(".group");
        const heightGroup = heightCard.querySelector(".group-2");

        if (weightGroup) weightGroup.style.display = "none";
        if (heightGroup) heightGroup.style.display = "none";

        return;
    }

    if (
        latest.weight !== null &&
        latest.weight !== undefined &&
        previous.weight !== null &&
        previous.weight !== undefined
    ) {
        const weightDifference =
            Number(latest.weight) - Number(previous.weight);

        renderDifference(weightCard, ".group", weightDifference, "kg");
    } else {
        const group = weightCard.querySelector(".group");

        if (group) group.style.display = "none";

        weightCard.querySelector(".p").textContent = "Chưa có dữ liệu đo trước";
    }

    if (
        latest.height !== null &&
        latest.height !== undefined &&
        previous.height !== null &&
        previous.height !== undefined
    ) {
        const heightDifference =
            Number(latest.height) - Number(previous.height);

        renderDifference(heightCard, ".group-2", heightDifference, "cm");
    } else {
        const group = heightCard.querySelector(".group-2");

        if (group) group.style.display = "none";

        heightCard.querySelector(".p").textContent = "Chưa có dữ liệu đo trước";
    }
}

// ========================================
// HIỂN THỊ CHÊNH LỆCH
// ========================================

function renderDifference(card, groupSelector, difference, unit) {
    const group = card.querySelector(groupSelector);

    if (!group || !Number.isFinite(difference)) {
        if (group) group.style.display = "none";
        return;
    }

    const text = group.querySelector(".text-wrapper-2");
    const icon = group.querySelector(".img");

    let roundedDifference = Number(difference.toFixed(1));

    if (Object.is(roundedDifference, -0)) {
        roundedDifference = 0;
    }

    const isIncrease = roundedDifference > 0;
    const isDecrease = roundedDifference < 0;
    const isEqual = roundedDifference === 0;

    let displayValue = "";
    let direction = "";

    if (isIncrease) {
        displayValue = `↑ ${formatNumber(roundedDifference)} ${unit}`;
        direction = "Tăng";
        group.style.color = "#16A34A";
    } else if (isDecrease) {
        displayValue = `↓ ${formatNumber(Math.abs(roundedDifference))} ${unit}`;
        direction = "Giảm";
        group.style.color = "#DC2626";
    } else {
        displayValue = `→ 0,0 ${unit}`;
        direction = "Không thay đổi";
        group.style.color = "#888888";
    }

    if (text) {
        const arrow = displayValue.charAt(0);
        const value = displayValue.slice(1);

        text.innerHTML = `
            <span style="font-size: 20px; font-weight: 700;">${arrow}</span>
            <span style="font-size: 15px; font-weight: 600;">${value}</span>
        `;

        text.style.color = group.style.color;
        text.style.whiteSpace = "nowrap";
        text.style.transform = "translate(-15px , -8px)";
    }

    if (icon) {
        icon.style.transform = "";

        if (isDecrease) {
            icon.style.transform = "rotate(180deg)";
        } else if (isEqual) {
            icon.style.transform = "rotate(90deg)";
        }

        if (isIncrease) {
            icon.style.filter =
                "brightness(0) saturate(100%) invert(44%) sepia(86%) saturate(500%) hue-rotate(91deg) brightness(95%)";
        } else if (isDecrease) {
            icon.style.filter =
                "brightness(0) saturate(100%) invert(27%) sepia(91%) saturate(1800%) hue-rotate(335deg) brightness(95%)";
        } else {
            icon.style.filter =
                "brightness(0) saturate(100%) invert(55%)";
        }
    }

    group.setAttribute("aria-label", `${direction} ${displayValue}`);
    group.style.display = "flex";

    card.querySelector(".p").textContent = "So với lần đo trước";
}

// ========================================
// LỊCH SỬ ĐO
// ========================================

function renderMeasurementHistory(measurements) {
    const section = document.querySelector(
        ".PAGE-TNG-TRNG .lch-s-o-gn-y"
    );

    if (!section) return;

    const toggleButton = section.querySelector(".text-wrapper-3");
    const template = section.querySelector(".dng-lch-s-o");

    if (!template) return;

    section.querySelectorAll(".growth-history-row").forEach(row => {
        row.remove();
    });

    section.querySelector(".growth-empty")?.remove();

    template.style.display = "none";

    if (!measurements.length) {
        const empty = document.createElement("p");

        empty.className = "growth-empty";
        empty.textContent = "Chưa có lịch sử đo của bé.";

        empty.style.cssText = `
            padding: 20px 0;
            text-align: center;
            color: #999;
            font-size: 13px;
        `;

        template.insertAdjacentElement("afterend", empty);

        if (toggleButton) {
            toggleButton.style.display = "none";
        }

        return;
    }

    const rows = measurements.map(item => {
        const row = template.cloneNode(true);

        row.classList.add("growth-history-row");
        row.style.display = "";

        const dateElement = row.querySelector(".n-i-dung-2");
        const valueElement = row.querySelector(".n-i-dung-3");
        const detailButton = row.querySelector(".chevron-right");

        if (dateElement) {
            dateElement.textContent = formatDate(item.measure_date);
        }

        if (valueElement) {
            valueElement.textContent =
                `${formatNumber(item.weight)} kg     ·     ${formatNumber(item.height)} cm`;
        }

        if (detailButton) {
            detailButton.setAttribute(
                "aria-label",
                `Xem chi tiết ngày ${formatDate(item.measure_date)}`
            );
        }

        if (item.note) {
            row.title = `Ghi chú: ${item.note}`;
            row.dataset.note = item.note;
        }

        return row;
    });

    rows.forEach(row => {
        template.insertAdjacentElement("afterend", row);
    });

    let expanded = false;

    function updateVisibleRows() {
        rows.forEach((row, index) => {
            row.style.display = expanded || index < 2 ? "" : "none";
        });

        if (toggleButton) {
            toggleButton.textContent = expanded ? "Thu gọn" : "Xem tất cả";
            toggleButton.style.display = rows.length > 2 ? "" : "none";
        }
    }

    if (toggleButton) {
        toggleButton.onclick = () => {
            expanded = !expanded;
            updateVisibleRows();
        };
    }

    updateVisibleRows();
}

// ========================================
// NGÀY HIỆN TẠI
// ========================================

function getLocalDate() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// ========================================
// POPUP CẬP NHẬT THÀNH CÔNG
// ========================================

function showGrowthSuccessPopup() {
    document.querySelector(".growth-success-overlay")?.remove();

    const popup = document.createElement("div");

    popup.className = "growth-success-overlay";

    popup.innerHTML = `
        <div class="growth-success-popup">
            <div class="growth-success-icon">
                <svg viewBox="0 0 64 64">
                    <circle
                        class="success-circle"
                        cx="32"
                        cy="32"
                        r="27"
                    />
                    <path
                        class="success-check"
                        d="M19 32 L28 41 L46 23"
                    />
                </svg>
            </div>

            <p class="growth-success-title">
                Cập nhật chỉ số thành công!
            </p>
        </div>
    `;

    document.body.appendChild(popup);

    requestAnimationFrame(() => {
        popup.classList.add("show");
    });

    setTimeout(() => {
        popup.classList.remove("show");

        setTimeout(() => {
            popup.remove();
        }, 300);
    }, 2000);
}

// ========================================
// POPUP THÊM CHỈ SỐ MỚI
// ========================================

function renderAddMeasurementPopup() {
    const addButton = document.querySelector(
        ".PAGE-TNG-TRNG .n-t-b-m"
    );

    let popup = document.querySelector("#growth-measurement-popup");

    if (!popup) {
        popup = document.createElement("div");
        popup.id = "growth-measurement-popup";
        popup.className = "growth-popup-overlay";

        popup.innerHTML = `
            <div class="growth-popup" role="dialog"
                aria-modal="true"
                aria-labelledby="growth-popup-title">

                <h2 id="growth-popup-title">Cập nhật chỉ số mới</h2>

                <form id="growth-measurement-form">

                    <div class="growth-form-group">
                        <label for="measure-date">Ngày đo</label>
                        <input
                            type="date"
                            id="measure-date"
                            name="measure_date"
                            required
                        >
                    </div>

                    <div class="growth-form-group">
                        <label for="measure-weight">Cân nặng (kg)</label>
                        <input
                            type="number"
                            id="measure-weight"
                            name="weight"
                            placeholder="Ví dụ: 12.5"
                            min="0.1"
                            step="0.1"
                            required
                        >
                    </div>

                    <div class="growth-form-group">
                        <label for="measure-height">Chiều cao (cm)</label>
                        <input
                            type="number"
                            id="measure-height"
                            name="height"
                            placeholder="Ví dụ: 85.5"
                            min="0.1"
                            step="0.1"
                            required
                        >
                    </div>

                    <div class="growth-form-group">
                        <label for="measure-note">
                            Ghi chú <span>(Không bắt buộc)</span>
                        </label>
                        <textarea
                            id="measure-note"
                            name="note"
                            rows="3"
                            placeholder="Nhập ghi chú nếu có..."
                        ></textarea>
                    </div>

                    <p class="growth-popup-error" id="growth-popup-error"></p>

                    <div class="growth-popup-actions">
                        <button type="button" class="growth-cancel-btn">
                            Hủy
                        </button>

                        <button type="submit" class="growth-save-btn">
                            Lưu chỉ số
                        </button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(popup);
    }

    const form = popup.querySelector("#growth-measurement-form");
    const dateInput = popup.querySelector("#measure-date");
    const errorElement = popup.querySelector("#growth-popup-error");
    const cancelButton = popup.querySelector(".growth-cancel-btn");
    const saveButton = popup.querySelector(".growth-save-btn");

    function closePopup() {
        const content = popup.querySelector(".growth-popup");

        if (!content) {
            popup.classList.remove("is-visible");
            form.reset();
            errorElement.textContent = "";
            saveButton.disabled = false;
            saveButton.textContent = "Lưu chỉ số";
            return;
        }

        content.getAnimations().forEach(animation => animation.cancel());
        popup.getAnimations().forEach(animation => animation.cancel());

        const closeAnimation = content.animate(
            [
                {
                    opacity: 1,
                    transform: "translateY(0) scale(1)"
                },
                {
                    opacity: 0,
                    transform: "translateY(30px) scale(0.8)"
                }
            ],
            {
                duration: 250,
                easing: "ease-in",
                fill: "forwards"
            }
        );

        popup.animate(
            [
                { opacity: 1 },
                { opacity: 0 }
            ],
            {
                duration: 250,
                easing: "ease-in",
                fill: "forwards"
            }
        );

        closeAnimation.onfinish = () => {
            popup.classList.remove("is-visible");

            form.reset();
            errorElement.textContent = "";
            saveButton.disabled = false;
            saveButton.textContent = "Lưu chỉ số";
        };
    }

    function openPopup() {
        dateInput.value = getLocalDate();
        errorElement.textContent = "";

        popup.classList.add("is-visible");

        requestAnimationFrame(() => {
            const content = popup.querySelector(".growth-popup");

            popup.getAnimations().forEach(animation => animation.cancel());

            if (content) {
                content.getAnimations().forEach(animation => animation.cancel());

                popup.animate(
                    [
                        { opacity: 0 },
                        { opacity: 1 }
                    ],
                    {
                        duration: 300,
                        easing: "ease-out"
                    }
                );

                content.animate(
                    [
                        {
                            opacity: 0,
                            transform: "translateY(60px) scale(0.7)"
                        },
                        {
                            opacity: 1,
                            transform: "translateY(-8px) scale(1.03)",
                            offset: 0.75
                        },
                        {
                            opacity: 1,
                            transform: "translateY(0) scale(1)"
                        }
                    ],
                    {
                        duration: 500,
                        easing: "ease-out"
                    }
                );
            }
        });
    }

    // Nút thêm chỉ số ở trang Growth
    if (addButton && addButton.dataset.popupBound !== "true") {
        addButton.dataset.popupBound = "true";
        addButton.addEventListener("click", openPopup);
    }

    // Cho phép Home gọi mở cùng popup
    window._openGrowthMeasurementPopup = openPopup;

    cancelButton.addEventListener("click", closePopup);

    popup.addEventListener("click", event => {
        if (event.target === popup) {
            closePopup();
        }
    });

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const measureDate = dateInput.value;
        const weight = Number(
            popup.querySelector("#measure-weight").value
        );
        const height = Number(
            popup.querySelector("#measure-height").value
        );
        const note = popup.querySelector("#measure-note").value.trim();

        if (
            !measureDate ||
            !Number.isFinite(weight) ||
            !Number.isFinite(height) ||
            weight <= 0 ||
            height <= 0
        ) {
            errorElement.textContent =
                "Vui lòng nhập đầy đủ thông tin hợp lệ.";
            return;
        }

        const payload = {
            measure_date: measureDate,
            weight,
            height,
            note: note || null
        };

        try {
            saveButton.disabled = true;
            saveButton.textContent = "Đang lưu...";
            errorElement.textContent = "";

            await apiRequest("/growth/me", {
                method: "POST",
                body: payload
            });

            const latestMeasurement = {
                weight,
                height,
                measure_date: measureDate
            };

            localStorage.setItem(
                "latest_growth_measurement",
                JSON.stringify(latestMeasurement)
            );

            closePopup();

            await loadGrowthData();

            showGrowthSuccessPopup();

        } catch (error) {
            console.error("Lỗi lưu chỉ số:", error);

            errorElement.textContent =
                error.message || "Không thể lưu chỉ số. Vui lòng thử lại.";

            saveButton.disabled = false;
            saveButton.textContent = "Lưu chỉ số";
        }
    });
}

export function openGrowthMeasurementPopup() {
    renderAddMeasurementPopup();
    window._openGrowthMeasurementPopup?.();
}

// ========================================
// HIỆU ỨNG ĐƯỜNG BIỂU ĐỒ
// ========================================

function animateGrowthLine(svg) {
    if (!svg) return;

    const line = svg.querySelector(".growth-line");

    if (!line) return;

    let length = 0;

    try {
        length = line.getTotalLength();
    } catch (error) {
        console.error("Không tính được chiều dài đường biểu đồ:", error);
        return;
    }

    if (!Number.isFinite(length) || length <= 0) return;

    // Hủy animation cũ nếu có
    line.getAnimations().forEach(animation => animation.cancel());

    // Ẩn toàn bộ đường biểu đồ trước khi chạy
    line.style.strokeDasharray = `${length}`;
    line.style.strokeDashoffset = `${length}`;

    // Ép trình duyệt ghi nhận trạng thái ban đầu
    svg.getBoundingClientRect();

    // Chạy hiệu ứng vẽ đường từ trái sang phải
    const animation = line.animate(
        [
            { strokeDashoffset: length },
            { strokeDashoffset: 0 }
        ],
        {
            duration: 900,
            easing: "ease-in-out",
            fill: "forwards"
        }
    );

    animation.onfinish = () => {
        line.style.strokeDashoffset = "0";
    };
}

// ========================================
// BIỂU ĐỒ TĂNG TRƯỞNG
// ========================================

function renderGrowthChart(measurements) {
    const section = document.querySelector(
        ".PAGE-TNG-TRNG .th-biu-tng-trng"
    );

    if (!section) return;

    const chart = section.querySelector(".th-c-im-c-chn");
    const metricButtons = section.querySelectorAll(".loi-ch-s button");
    const timeButtons = section.querySelectorAll(".khong-thi-gian button");
    const legend = section.querySelector("#growth-chart-legend");
    const unitElement = section.querySelector("#growth-chart-unit");

    if (!chart) return;

    let selectedMetric = "weight";
    let selectedPeriod = "all";

    const allMeasurements = [...measurements].sort(
        (a, b) => new Date(a.measure_date) - new Date(b.measure_date)
    );

    // ------------------------------------
    // CẬP NHẬT TRẠNG THÁI NÚT
    // ------------------------------------

    function updateButtons() {
        metricButtons.forEach(button => {
            const active = button.dataset.chartType === selectedMetric;

            button.setAttribute("aria-pressed", String(active));

            button.className = active
                ? "th-la-chn"
                : "nh-n-l-a-ch-n-wrapper";

            const span = button.querySelector("span");

            if (span) {
                span.className = active
                    ? "nh-n-l-a-ch-n"
                    : "nh-n-l-a-ch-n-2";
            }
        });

        timeButtons.forEach(button => {
            const active = button.dataset.chartPeriod === selectedPeriod;

            button.setAttribute("aria-pressed", String(active));

            button.className = active
                ? "th-la-chn-2"
                : "div-wrapper";

            const span = button.querySelector("span");

            if (span) {
                span.className = active
                    ? "nh-n-l-a-ch-n"
                    : "nh-n-l-a-ch-n-2";
            }
        });
    }

    // ------------------------------------
    // LỌC DỮ LIỆU THEO CHỈ SỐ VÀ THỜI GIAN
    // ------------------------------------

    function getFilteredMeasurements() {
        let filtered = allMeasurements.filter(item => {
            const value = Number(item[selectedMetric]);

            return (
                item.measure_date &&
                item[selectedMetric] !== null &&
                item[selectedMetric] !== undefined &&
                item[selectedMetric] !== "" &&
                Number.isFinite(value)
            );
        });

        if (selectedPeriod === "all" || !filtered.length) {
            return filtered;
        }

        const latestDate = new Date(
            filtered[filtered.length - 1].measure_date
        );

        const startDate = new Date(latestDate);

        startDate.setMonth(
            startDate.getMonth() - Number(selectedPeriod)
        );

        return filtered.filter(item => {
            const date = new Date(item.measure_date);

            return date >= startDate && date <= latestDate;
        });
    }

    // ------------------------------------
    // VẼ BIỂU ĐỒ
    // ------------------------------------

    function drawChart() {
        const data = getFilteredMeasurements();

        const isWeight = selectedMetric === "weight";
        const unit = isWeight ? "kg" : "cm";
        const metricName = isWeight ? "Cân nặng" : "Chiều cao";

        if (legend) {
            legend.textContent = `${metricName} của bé`;
        }

        if (unitElement) {
            unitElement.textContent = unit;
        }

        chart.setAttribute(
            "aria-label",
            `Biểu đồ ${metricName.toLowerCase()} của bé`
        );

        // Không có dữ liệu
        if (!data.length) {
            chart.innerHTML = `
                <div class="growth-chart-empty">
                    Chưa có dữ liệu ${metricName.toLowerCase()}
                    trong khoảng thời gian này.
                </div>
            `;
            return;
        }

        const width = chart.clientWidth || 360;
        const height = 260;

        const left = 55;
        const right = 18;
        const top = 25;
        const bottom = 45;

        const chartWidth = width - left - right;
        const chartHeight = height - top - bottom;

        const values = data.map(item =>
            Number(item[selectedMetric])
        );

        const minValue = Math.min(...values);
        const maxValue = Math.max(...values);

        const difference = maxValue - minValue;

        const padding = difference === 0
            ? Math.max(maxValue * 0.1, 1)
            : difference * 0.25;

        const axisMin = minValue - padding;
        const axisMax = maxValue + padding;

        // Tọa độ các điểm
        const points = data.map((item, index) => {
            const x = data.length === 1
                ? left + chartWidth / 2
                : left + (index / (data.length - 1)) * chartWidth;

            const value = Number(item[selectedMetric]);

            const y =
                top +
                ((axisMax - value) / (axisMax - axisMin)) *
                chartHeight;

            return {
                x,
                y,
                value,
                date: item.measure_date
            };
        });

        // --------------------------------
        // ĐƯỜNG LƯỚI VÀ TRỤC TUNG
        // --------------------------------

        let gridLines = "";

        for (let i = 0; i <= 4; i++) {
            const y = top + (i / 4) * chartHeight;

            const value =
                axisMax - (i / 4) * (axisMax - axisMin);

            gridLines += `
                <line
                    x1="${left}"
                    y1="${y}"
                    x2="${width - right}"
                    y2="${y}"
                    stroke="#f6d5eb"
                    stroke-width="1"
                />

                <text
                    x="${left - 20}"
                    y="${y + 4}"
                    text-anchor="end"
                    font-size="11"
                    fill="#888888"
                >${formatNumber(value)}</text>
            `;
        }

        // --------------------------------
        // TẠO ĐƯỜNG PATH
        // --------------------------------

        const linePath = points
            .map((point, index) => {
                return `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`;
            })
            .join(" ");

        // --------------------------------
        // NHÃN NGÀY
        // --------------------------------

        const dateIndexes = [...new Set([
            0,
            Math.floor((data.length - 1) / 2),
            data.length - 1
        ])];

        const dateLabels = dateIndexes.map(index => {
            const point = points[index];

            return `
                <text
                    x="${point.x}"
                    y="${height - 12}"
                    text-anchor="middle"
                    font-size="10"
                    fill="#888888"
                >${formatDate(point.date)}</text>
            `;
        }).join("");

        // --------------------------------
        // CÁC ĐIỂM TRÊN BIỂU ĐỒ
        // --------------------------------

        const circles = points.map(point => `
            <circle
                cx="${point.x}"
                cy="${point.y}"
                r="5"
                fill="#730364"
                stroke="#FFFFFF"
                stroke-width="2"
            >
                <title>
                    ${formatDate(point.date)}:
                    ${formatNumber(point.value)} ${unit}
                </title>
            </circle>
        `).join("");

        // --------------------------------
        // NHÃN GIÁ TRỊ
        // --------------------------------

        const valueLabels = points.map((point, index) => {
            const labelY = point.y + (index % 2 === 0 ? -12 : 19);

            return `
                <text
                    x="${point.x}"
                    y="${labelY}"
                    text-anchor="middle"
                    font-size="11"
                    font-weight="600"
                    fill="#730364"
                    paint-order="stroke"
                    stroke="#FFFFFF"
                    stroke-width="3"
                    stroke-linejoin="round"
                >${formatNumber(point.value)}</text>
            `;
        }).join("");

        // --------------------------------
        // RENDER SVG
        // --------------------------------

        chart.innerHTML = `
            <svg
                class="growth-chart-svg"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 ${width} ${height}"
                preserveAspectRatio="none"
                role="presentation"
                aria-hidden="true"
            >
                ${gridLines}

                ${points.length >= 2
                ? `
                            <path
                                class="growth-line"
                                d="${linePath}"
                                fill="none"
                                stroke="#E879B9"
                                stroke-width="2.5"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        `
                : ""
            }

                ${circles}
                ${valueLabels}
                ${dateLabels}
            </svg>
        `;

        // --------------------------------
        // CHẠY HIỆU ỨNG VẼ ĐƯỜNG
        // --------------------------------

        const svg = chart.querySelector(".growth-chart-svg");

        if (svg && points.length >= 2) {
            requestAnimationFrame(() => {
                animateGrowthLine(svg);
            });
        }
    }

    // ------------------------------------
    // SỰ KIỆN CHỌN CHỈ SỐ
    // ------------------------------------

    metricButtons.forEach(button => {
        button.onclick = () => {
            selectedMetric = button.dataset.chartType;

            updateButtons();
            drawChart();
        };
    });

    // ------------------------------------
    // SỰ KIỆN CHỌN KHOẢNG THỜI GIAN
    // ------------------------------------

    timeButtons.forEach(button => {
        button.onclick = () => {
            selectedPeriod = button.dataset.chartPeriod;

            updateButtons();
            drawChart();
        };
    });

    updateButtons();
    drawChart();
}


// ========================================
// THỰC ĐƠN TUẦN NÀY
// ========================================

const WEEKLY_MEAL_TYPES = [
    "Bữa sáng",
    "Bữa trưa",
    "Bữa chiều",
    "Bữa tối"
];

let weeklyMealPlan = null;
let selectedMealDay = 0;

// Định dạng ngày YYYY-MM-DD thành ngày local
function parseMealDate(value) {
    if (!value) return null;

    const [year, month, day] = String(value)
        .split("T")[0]
        .split("-")
        .map(Number);

    if (!year || !month || !day) return null;

    return new Date(year, month - 1, day);
}

// Định dạng ngày tiếng Việt
function formatVietnameseDate(value) {
    const date = parseMealDate(value);

    if (!date) return "--/--/----";

    const weekdays = [
        "Chủ nhật",
        "Thứ 2",
        "Thứ 3",
        "Thứ 4",
        "Thứ 5",
        "Thứ 6",
        "Thứ 7"
    ];

    return `${weekdays[date.getDay()]}, ${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
}

// Chuẩn hóa đường dẫn ảnh
function resolveMealImage(imagePath) {
    if (!imagePath) return "";

    const path = String(imagePath).trim().replace(/\\/g, "/");

    if (/^https?:\/\//i.test(path)) {
        return path;
    }

    const normalizedPath = path
        .replace(/^public\//i, "")
        .replace(/^\/+/, "");

    return `/${normalizedPath}`;
}

// Cập nhật ngày đang chọn
function renderSelectedMealDate(dayIndex) {
    if (!weeklyMealPlan) return;

    const dateElement = document.querySelector("#weekly-meal-date");

    const selectedItems = weeklyMealPlan.items.filter(
        item => Number(item.day_of_week) === dayIndex + 1
    );

    const selectedDate = selectedItems[0]?.meal_date;

    if (dateElement) {
        dateElement.textContent = selectedDate
            ? formatVietnameseDate(selectedDate)
            : "Chưa có dữ liệu ngày này";
    }
}




function renderMealsOfSelectedDay(dayIndex) {
    if (!weeklyMealPlan) return;

    const previousDay = selectedMealDay;
    const slideDirection = dayIndex > previousDay ? 1 : -1;

    const mealCards = [
        ".th-ba-n",
        ".th-ba-n-2",
        ".th-ba-n-3",
        ".th-ba-n-4"
    ];

    const cards = mealCards
        .map(selector =>
            document.querySelector(`.PAGE-TNG-TRNG ${selector}`)
        )
        .filter(Boolean);

    // Hiệu ứng chuyển ngày
    cards.forEach(card => {
        card.classList.remove("meal-slide-left", "meal-slide-right");

        void card.offsetWidth;

        if (card.matches(".th-ba-n, .th-ba-n-3")) {
            card.classList.add("meal-slide-left");
        } else {
            card.classList.add("meal-slide-right");
        }
    });

    // Lấy danh sách món ăn của ngày được chọn
    const selectedItems = weeklyMealPlan.items.filter(
        item => Number(item.day_of_week) === Number(dayIndex) + 1
    );

    const cardSelectors = {
        "Bữa sáng": ".th-ba-n",
        "Bữa trưa": ".th-ba-n-2",
        "Bữa chiều": ".th-ba-n-3",
        "Bữa tối": ".th-ba-n-4"
    };

    WEEKLY_MEAL_TYPES.forEach(mealType => {
        const meal = selectedItems.find(
            item => item.meal_type === mealType
        );

        const card = document.querySelector(
            `.PAGE-TNG-TRNG ${cardSelectors[mealType]}`
        );

        if (!card) return;

        const nameElement = card.querySelector("[data-meal-name]");
        const servingElement = card.querySelector("[data-meal-serving]");
        const imageElement = card.querySelector("[data-meal-image]");
        const detailButton = card.querySelector("[data-dish]");

        // =====================================
        // NÚT XEM CHI TIẾT MÓN ĂN
        // =====================================

        if (detailButton) {
            detailButton.disabled = !meal;

            detailButton.onclick = async () => {
                if (!meal) return;

                try {
                    // Lưu vị trí cuộn hiện tại của trang Growth
                    sessionStorage.setItem(
                        "growth_scroll_position",
                        window.scrollY
                    );

                    // Lưu món ăn được chọn
                    sessionStorage.setItem(
                        "selected_meal_detail",
                        JSON.stringify(meal)
                    );

                    // Chuyển sang trang chi tiết
                    window.location.hash = "#dish";

                    import("../dish/dish.js")
                        .then(({ renderMealDetail }) => {
                            renderMealDetail();

                            // Trang chi tiết luôn bắt đầu từ đầu
                            window.scrollTo(0, 0);
                        });

                } catch (error) {
                    console.error(
                        "Lỗi mở trang chi tiết món ăn:",
                        error
                    );
                }
            };
        }

        // =====================================
        // CHƯA CÓ DỮ LIỆU MÓN ĂN
        // =====================================

        if (!meal) {
            if (nameElement) {
                nameElement.textContent = "Chưa có dữ liệu";
            }

            if (servingElement) {
                servingElement.textContent = "";
            }

            if (imageElement) {
                imageElement.removeAttribute("src");
                imageElement.style.display = "none";
            }

            return;
        }

        // =====================================
        // TÊN MÓN ĂN
        // =====================================

        if (nameElement) {
            nameElement.textContent =
                meal.dish_name || "Chưa có tên món";

            nameElement.title = meal.dish_name || "";
        }

        // =====================================
        // KHẨU PHẦN
        // =====================================

        if (servingElement) {
            servingElement.innerHTML = (meal.serving_size || "")
                .split(";")
                .map(item => item.trim())
                .filter(Boolean)
                .map(item => `<div>${item}</div>`)
                .join("");

            servingElement.title = meal.serving_size || "";
        }

        // =====================================
        // HÌNH ẢNH MÓN ĂN
        // =====================================

        if (imageElement) {
            const imageUrl = resolveMealImage(meal.dish_image);

            if (imageUrl) {
                imageElement.src = imageUrl;
                imageElement.alt = meal.dish_name || mealType;
                imageElement.style.display = "";
            } else {
                imageElement.removeAttribute("src");
                imageElement.style.display = "none";
            }

            imageElement.onerror = () => {
                imageElement.style.display = "none";
            };
        }
    });

    renderSelectedMealDate(dayIndex);
}


// Cập nhật trạng thái 7 nút chọn ngày
function updateMealDayButtons(dayIndex) {
    const buttons = document.querySelectorAll(
        ".PAGE-TNG-TRNG .group-3 button[data-day-index]"
    );

    buttons.forEach(button => {
        const isActive = Number(button.dataset.dayIndex) === dayIndex;

        button.setAttribute("aria-pressed", String(isActive));
    });
}

// Gắn sự kiện chọn ngày
function bindMealDayEvents() {
    const buttons = document.querySelectorAll(
        ".PAGE-TNG-TRNG .group-3 button[data-day-index]"
    );

    buttons.forEach(button => {
        button.onclick = () => {
            const dayIndex = Number(button.dataset.dayIndex);

            selectedMealDay = dayIndex;

            updateMealDayButtons(dayIndex);
            renderMealsOfSelectedDay(dayIndex);
        };
    });
}

// Tải thực đơn tuần từ backend
async function loadWeeklyMealPlan() {
    const dateElement = document.querySelector("#weekly-meal-date");

    try {
        const response = await apiRequest("/meals/weekly/current");

        const plan = response?.data;

        if (!plan || !Array.isArray(plan.items)) {
            throw new Error("Dữ liệu thực đơn không hợp lệ.");
        }

        weeklyMealPlan = plan;

        const today = getLocalDate();

        const todayItem = plan.items.find(
            item => String(item.meal_date).startsWith(today)
        );

        if (todayItem) {
            selectedMealDay = Number(todayItem.day_of_week) - 1;
        } else {
            const currentDay = new Date().getDay();

            selectedMealDay = currentDay === 0
                ? 6
                : currentDay - 1;
        }

        bindMealDayEvents();
        updateMealDayButtons(selectedMealDay);
        renderMealsOfSelectedDay(selectedMealDay);

    } catch (error) {
        console.error("Lỗi tải thực đơn tuần:", error);

        if (dateElement) {
            dateElement.textContent = "Không thể tải thực đơn";
        }

        WEEKLY_MEAL_TYPES.forEach(mealType => {
            const cardSelectors = {
                "Bữa sáng": ".th-ba-n",
                "Bữa trưa": ".th-ba-n-2",
                "Bữa chiều": ".th-ba-n-3",
                "Bữa tối": ".th-ba-n-4"
            };

            const card = document.querySelector(
                `.PAGE-TNG-TRNG ${cardSelectors[mealType]}`
            );

            if (!card) return;

            const nameElement = card.querySelector("[data-meal-name]");

            if (nameElement) {
                nameElement.textContent = "Không thể tải món ăn";
            }
        });
    }
}

function isBabyUnderSixMonths(child) {
    if (!child?.date_of_birth) return false;

    const birthDate = new Date(
        `${String(child.date_of_birth).split("T")[0]}T00:00:00`
    );

    const today = new Date();

    let ageInMonths =
        (today.getFullYear() - birthDate.getFullYear()) * 12 +
        (today.getMonth() - birthDate.getMonth());

    if (today.getDate() < birthDate.getDate()) {
        ageInMonths--;
    }

    return ageInMonths < 6;
}

// ========================================
// TẢI DỮ LIỆU DATABASE
// ========================================


async function loadGrowthData() {
    try {
        const [child, growthData] = await Promise.all([
            apiRequest("/children/me"),
            apiRequest("/growth/me")
        ]);

        renderChildInfo(child);

        const measurements = sortMeasurements(
            Array.isArray(growthData) ? growthData : []
        );

        renderCurrentMeasurements(measurements);
        renderMeasurementHistory(measurements);
        renderGrowthChart(measurements);
        renderGrowthComment(measurements);

        renderInfantNutrition();

        const infantContent = document.querySelector(
            ".PAGE-TNG-TRNG .infant-feeding-content"
        );

        const weeklyMealSection = document.querySelector(
            ".PAGE-TNG-TRNG #weekly-meal-section"
        );

        if (isBabyUnderSixMonths(child)) {
            if (infantContent) {
                infantContent.style.display = "block";
            }

            if (weeklyMealSection) {
                weeklyMealSection.style.display = "none";
            }

        } else {
            if (infantContent) {
                infantContent.style.display = "none";
            }

            if (weeklyMealSection) {
                weeklyMealSection.style.display = "";
            }

            await loadWeeklyMealPlan();
        }

    } catch (error) {
        console.error("Lỗi tải dữ liệu tăng trưởng:", error);

        const statusElement = document.querySelector(
            ".PAGE-TNG-TRNG .thng-tin-b .text-wrapper"
        );

        if (statusElement) {
            statusElement.textContent = "Không thể tải dữ liệu sức khỏe";
        }

    } finally {
        document.querySelector(".PAGE-TNG-TRNG")
            ?.classList.add("is-loaded");
    }
}


// ========================================
// NHẬN XÉT THỂ TRẠNG TỰ ĐỘNG
// ========================================

function renderGrowthComment(measurements) {
    const commentElement = document.querySelector(
        ".PAGE-TNG-TRNG aside .text-wrapper"
    );

    if (!commentElement) return;

    const latest = measurements[0];
    const previous = measurements[1];

    const comments = {
        "Suy dinh dưỡng":
            "Chỉ số BMI theo tuổi của bé đang thấp hơn đáng kể so với ngưỡng tham chiếu. Ba mẹ nên đưa bé đến cơ sở y tế để được tư vấn phù hợp.",

        "Nhẹ cân":
            "Chỉ số BMI theo tuổi của bé đang thấp hơn mức tham chiếu. Ba mẹ hãy chú ý chế độ dinh dưỡng và tiếp tục theo dõi sự phát triển của bé nhé!",

        "Bình thường":
            "Thể trạng của bé đang nằm trong ngưỡng bình thường theo độ tuổi. Ba mẹ hãy tiếp tục duy trì chế độ chăm sóc và theo dõi định kỳ nhé!",

        "Thừa cân":
            "Chỉ số BMI theo tuổi của bé đang cao hơn ngưỡng bình thường. Ba mẹ nên chú ý chế độ ăn uống và vận động phù hợp nhé!",

        "Béo phì":
            "Chỉ số BMI theo tuổi của bé đang cao hơn đáng kể so với ngưỡng tham chiếu. Ba mẹ nên đưa bé đến cơ sở y tế để được đánh giá và tư vấn."
    };

    if (!latest) {
        commentElement.textContent =
            "Ba mẹ hãy cập nhật cân nặng và chiều cao của bé để theo dõi tình trạng phát triển nhé!";
        return;
    }

    const currentStatus = latest.growth_status;

    if (!currentStatus || !comments[currentStatus]) {
        commentElement.textContent =
            "Chưa có đủ dữ liệu để đưa ra nhận xét về thể trạng của bé.";
        return;
    }

    if (!previous || !previous.growth_status) {
        commentElement.textContent = comments[currentStatus];
        return;
    }

    const previousStatus = previous.growth_status;

    const statusLevels = {
        "Suy dinh dưỡng": -2,
        "Nhẹ cân": -1,
        "Bình thường": 0,
        "Thừa cân": 1,
        "Béo phì": 2
    };

    const previousLevel = statusLevels[previousStatus];
    const currentLevel = statusLevels[currentStatus];

    if (previousStatus === currentStatus) {
        const currentZ = Number(latest.bmi_z_score);
        const previousZ = Number(previous.bmi_z_score);

        if (
            Number.isFinite(currentZ) &&
            Number.isFinite(previousZ)
        ) {
            const previousDistance = Math.abs(previousZ);
            const currentDistance = Math.abs(currentZ);
            const difference = currentDistance - previousDistance;

            if (difference < -0.1) {
                commentElement.innerHTML =
                    `Thể trạng của bé vẫn ở mức <strong>${currentStatus.toUpperCase()}</strong>, ` +
                    "đồng thời chỉ số BMI theo tuổi đang có xu hướng tiến gần hơn về ngưỡng trung bình. " +
                    "Ba mẹ hãy tiếp tục duy trì chế độ chăm sóc phù hợp nhé!";
                return;
            }

            if (difference > 0.1) {
                commentElement.innerHTML =
                    `Bé vẫn đang ở mức <strong>${currentStatus.toUpperCase()}</strong>, tuy nhiên chỉ số BMI theo tuổi đang có xu hướng thay đổi xa hơn ngưỡng trung bình. ` +
                    "Ba mẹ nên tiếp tục theo dõi và điều chỉnh chế độ chăm sóc nếu cần nhé!";
                return;
            }
        }

        commentElement.innerHTML =
            `Thể trạng của bé tiếp tục được duy trì ở mức <strong>${currentStatus.toUpperCase()}</strong> qua hai lần đo gần đây. ` +
            "Ba mẹ hãy tiếp tục theo dõi định kỳ nhé!";
        return;
    }

    if (
        previousLevel === undefined ||
        currentLevel === undefined
    ) {
        commentElement.innerHTML = comments[currentStatus];
        return;
    }

    const previousDistance = Math.abs(previousLevel);
    const currentDistance = Math.abs(currentLevel);

    if (currentDistance < previousDistance) {
        commentElement.innerHTML =
            `Tin vui! Thể trạng của bé đã chuyển từ <strong>${previousStatus.toUpperCase()}</strong> sang <strong>${currentStatus.toUpperCase()}</strong>, ` +
            "cho thấy sự cải thiện về phân loại BMI theo tuổi. Ba mẹ hãy tiếp tục duy trì chế độ chăm sóc phù hợp nhé!";
    } else if (currentDistance > previousDistance) {
        commentElement.innerHTML =
            `Thể trạng của bé đã chuyển từ <strong>${previousStatus.toUpperCase()}</strong> sang <strong>${currentStatus.toUpperCase()}</strong>. ` +
            "Chỉ số BMI theo tuổi hiện đang ở mức cần được quan tâm hơn. Ba mẹ nên theo dõi sát và tham khảo ý kiến nhân viên y tế nhé!";
    } else {
        commentElement.innerHTML =
            `Thể trạng của bé đã chuyển từ <strong>${previousStatus.toUpperCase()}</strong> sang <strong>${currentStatus.toUpperCase()}</strong>. ` +
            comments[currentStatus];
    }
}

// ========================================
// RENDER TRANG
// ========================================

export function renderGrowth() {
    const app = document.querySelector("#app");

    if (!app) {
        console.error("Không tìm thấy #app");
        return;
    }

    const parser = new DOMParser();
    const html = parser.parseFromString(growthHTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    renderAddMeasurementPopup();
    loadGrowthData();

    renderBottomNav(document.body, "growth", async (tabId) => {
        switch (tabId) {
            case "ai": {
                const { renderAIAssistant } = await import(
                    "../../ai-assistant/ai-assistant.js"
                );

                renderAIAssistant();
                window.location.hash = "#ai";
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


            case "vaccination": {
                const { renderVaccineBoard } = await import(
                    "../../vaccination/vaccine-board/vaccine-board.js"
                );

                renderVaccineBoard();
                window.location.hash = "#vaccination";
                break;
            }

            case "growth":
                renderGrowth();
                window.location.hash = "#growth";
                break;

            case "nutrition":
                window.location.hash = "#nutrition";
                break;
        }
    });
}
