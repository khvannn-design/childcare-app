import profileHTML from "./profile.html?raw";
import "./profile.css";

import { renderAIAssistant } from "../ai-assistant/ai-assistant.js";
import { renderGrowth } from "../growth/growth-board/growth.js";
import { renderBottomNav } from "../../components/bottom-nav/bottom-nav.js";

const API_BASE_URL = "http://127.0.0.1:8000";

// Gọi API kèm JWT
// Gọi API kèm JWT
async function apiRequest(endpoint, method = "GET", body = null) {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error("Vui lòng đăng nhập để xem hồ sơ bé.");
    }

    const options = {
        method,
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, options);

    if (!response.ok) {
        const error = await response.json().catch(() => ({}));

        const exception = new Error(
            error.detail || "Không thể lấy dữ liệu từ máy chủ."
        );

        exception.status = response.status;

        throw exception;
    }

    return response.json();
}


// Định dạng ngày sinh và ngày đo
function formatDate(dateString) {
    if (!dateString) return "—";

    const [year, month, day] = dateString.split("-");

    return `${day}/${month}/${year}`;
}


// Hiển thị danh sách dị ứng hoặc bệnh lý
function renderMedicalList(containerId, items, emptyMessage) {
    const container = document.getElementById(containerId);

    if (!container) return;

    container.replaceChildren();

    if (!Array.isArray(items) || items.length === 0) {
        const paragraph = document.createElement("p");

        paragraph.className = "text-wrapper-8";
        paragraph.textContent = emptyMessage;

        container.appendChild(paragraph);
        return;
    }

    items.forEach(item => {
        const paragraph = document.createElement("p");

        paragraph.className = "text-wrapper-8";
        paragraph.textContent = item;

        container.appendChild(paragraph);
    });
}


// Lấy và hiển thị thông tin cơ bản của bé
async function loadChildProfile() {
    const child = await apiRequest("/children/me");

    document.getElementById("child-full-name").textContent =
        child.full_name;

    const genderText = {
        male: "Nam",
        female: "Nữ"
    };

    document.getElementById("child-gender").textContent =
        genderText[child.gender?.toLowerCase()] || "—";

    document.getElementById("child-date-of-birth").textContent =
        formatDate(child.date_of_birth);

    return child;
}


// Lấy lần đo thể trạng mới nhất
async function loadLatestGrowth() {
    const history = await apiRequest("/growth/me");

    const latestMeasure = Array.isArray(history)
        ? [...history].sort((a, b) => {
            const dateCompare = b.measure_date.localeCompare(
                a.measure_date
            );

            if (dateCompare !== 0) {
                return dateCompare;
            }

            return (b.measure_id || 0) - (a.measure_id || 0);
        })[0]
        : null;

    const weightElement = document.getElementById("latest-weight");
    const heightElement = document.getElementById("latest-height");
    const growthSection = document.getElementById("growth-section");

    if (!weightElement || !heightElement) return;

    if (!latestMeasure) {
        weightElement.textContent = "— kg";
        heightElement.textContent = "— cm";
        return;
    }

    weightElement.textContent = `${latestMeasure.weight} kg`;
    heightElement.textContent = `${latestMeasure.height} cm`;

    if (growthSection) {
        growthSection.dataset.measureId =
            latestMeasure.measure_id ?? "";

        growthSection.dataset.measureDate =
            latestMeasure.measure_date ?? "";

        growthSection.dataset.bmi =
            latestMeasure.bmi ?? "";

        growthSection.dataset.bmiZScore =
            latestMeasure.bmi_z_score ?? "";

        growthSection.dataset.growthStatus =
            latestMeasure.growth_status ?? "";
    }

    // Cập nhật bộ nhớ chỉ số mới nhất
    localStorage.setItem(
        "latest_growth_measurement",
        JSON.stringify(latestMeasure)
    );
}


// Lấy hồ sơ y tế
async function loadMedicalProfile() {
    try {
        const medical = await apiRequest("/medical/me");

        renderMedicalList(
            "allergy-list",
            medical.allergies,
            "Chưa ghi nhận dị ứng"
        );

        renderMedicalList(
            "disease-list",
            medical.diseases,
            "Chưa ghi nhận bệnh lý"
        );

    } catch (error) {

        // Chưa có hồ sơ y tế thì hiển thị danh sách trống
        if (error.status === 404) {
            renderMedicalList(
                "allergy-list",
                [],
                "Chưa ghi nhận dị ứng"
            );

            renderMedicalList(
                "disease-list",
                [],
                "Chưa ghi nhận bệnh lý"
            );

            return;
        }

        throw error;
    }
}

// ========================================
// POPUP CHỈNH SỬA TIỀN SỬ DỊ ỨNG / BỆNH LÝ
// ========================================

function setupMedicalEditors() {

    const modal = document.createElement("div");

    modal.className = "medical-modal";
    modal.innerHTML = `
        <div class="medical-modal-overlay"></div>

        <div class="medical-modal-content">

            <div class="medical-modal-header">
                <h2 class="medical-modal-title"></h2>

                <button
                    type="button"
                    class="medical-modal-close"
                    aria-label="Đóng popup">
                    &times;
                </button>
            </div>

            <p class="medical-modal-description">
                Nhập từng thông tin riêng biệt bên dưới.
            </p>

            <div class="medical-input-list"></div>

            <button
                type="button"
                class="medical-add-button">
                + Thêm thông tin
            </button>

            <div class="medical-modal-actions">

                <button
                    type="button"
                    class="medical-cancel-button">
                    Hủy
                </button>

                <button
                    type="button"
                    class="medical-save-button">
                    Lưu thay đổi
                </button>

            </div>

        </div>
    `;

    document.body.appendChild(modal);

    const title = modal.querySelector(".medical-modal-title");
    const inputList = modal.querySelector(".medical-input-list");

    const closeButton = modal.querySelector(".medical-modal-close");
    const cancelButton = modal.querySelector(".medical-cancel-button");
    const overlay = modal.querySelector(".medical-modal-overlay");
    const addButton = modal.querySelector(".medical-add-button");
    const saveButton = modal.querySelector(".medical-save-button");

    let currentType = null;
    let modalAnimationId = 0;

    // Tạo một dòng nhập liệu
    function addInput(value = "") {

        const row = document.createElement("div");
        row.className = "medical-input-row";

        const input = document.createElement("input");

        input.type = "text";
        input.className = "medical-edit-input";
        input.placeholder = "Nhập thông tin...";
        input.value = value;

        const removeButton = document.createElement("button");

        removeButton.type = "button";
        removeButton.className = "medical-remove-button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Xóa thông tin");

        removeButton.addEventListener("click", () => {
            row.remove();
        });

        row.append(input, removeButton);
        inputList.appendChild(row);

        input.focus();
    }

    // Đóng popup có hiệu ứng
    function closeModal() {
        const animationId = ++modalAnimationId;

        const content = modal.querySelector(".medical-modal-content");
        const overlay = modal.querySelector(".medical-modal-overlay");

        // Hủy các animation đang chạy
        content.getAnimations().forEach(animation => animation.cancel());
        overlay.getAnimations().forEach(animation => animation.cancel());

        const closeAnimation = content.animate(
            [
                { opacity: 1, transform: "translateY(0) scale(1)" },
                { opacity: 0, transform: "translateY(30px) scale(0.8)" }
            ],
            {
                duration: 250,
                easing: "ease-in",
                fill: "forwards"
            }
        );

        overlay.animate(
            [{ opacity: 1 }, { opacity: 0 }],
            {
                duration: 250,
                easing: "ease-in",
                fill: "forwards"
            }
        );

        closeAnimation.onfinish = () => {
            // Chỉ đóng nếu đây vẫn là animation mới nhất
            if (animationId !== modalAnimationId) return;

            modal.classList.remove("open");
            currentType = null;
        };
    }

    closeButton.addEventListener("click", closeModal);
    cancelButton.addEventListener("click", closeModal);
    overlay.addEventListener("click", closeModal);

    // Thêm thông tin
    addButton.addEventListener("click", () => {
        addInput();
    });

    // Mở popup chỉnh sửa
    // Mở popup chỉnh sửa
    function openModal(type) {

        // Đánh dấu lần mở mới để vô hiệu hóa animation đóng cũ
        modalAnimationId++;

        currentType = type;

        const isAllergy = type === "allergies";

        title.textContent = isAllergy
            ? "Chỉnh sửa tiền sử dị ứng"
            : "Chỉnh sửa tiền sử bệnh lý";

        // Xóa các input cũ
        inputList.replaceChildren();

        // Xác định danh sách cần chỉnh sửa
        const containerId = isAllergy
            ? "allergy-list"
            : "disease-list";

        const container = document.getElementById(containerId);

        const currentItems = [...container.querySelectorAll("p")]
            .map(item => item.textContent.trim())
            .filter(item =>
                item &&
                item !== "Chưa ghi nhận dị ứng" &&
                item !== "Chưa ghi nhận bệnh lý"
            );

        // Hiển thị dữ liệu hiện có
        if (currentItems.length > 0) {
            currentItems.forEach(item => addInput(item));
        } else {
            addInput();
        }

        // Lấy các thành phần popup
        const content = modal.querySelector(".medical-modal-content");
        const overlay = modal.querySelector(".medical-modal-overlay");

        // Hủy animation cũ nếu còn
        content.getAnimations().forEach(animation => animation.cancel());
        overlay.getAnimations().forEach(animation => animation.cancel());

        // Hiển thị popup
        modal.classList.add("open");

        requestAnimationFrame(() => {

            // Hiệu ứng nền tối dần
            overlay.animate(
                [
                    { opacity: 0 },
                    { opacity: 1 }
                ],
                {
                    duration: 300,
                    easing: "ease-out"
                }
            );

            // Hiệu ứng popup bật nảy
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

        });
    }

    // Lưu dữ liệu
    saveButton.addEventListener("click", async () => {

        if (!currentType) return;

        const inputs = [
            ...inputList.querySelectorAll(".medical-edit-input")
        ];

        const values = inputs
            .map(input => input.value.trim())
            .filter(Boolean);

        // Không cho phép trùng thông tin
        const uniqueValues = [
            ...new Map(
                values.map(value => [
                    value.toLocaleLowerCase("vi"),
                    value
                ])
            ).values()
        ];

        const allergyList = currentType === "allergies"
            ? uniqueValues
            : [...document.querySelectorAll("#allergy-list p")]
                .map(item => item.textContent.trim())
                .filter(item =>
                    item &&
                    item !== "Chưa ghi nhận dị ứng"
                );

        const diseaseList = currentType === "diseases"
            ? uniqueValues
            : [...document.querySelectorAll("#disease-list p")]
                .map(item => item.textContent.trim())
                .filter(item =>
                    item &&
                    item !== "Chưa ghi nhận bệnh lý"
                );

        saveButton.disabled = true;
        saveButton.textContent = "Đang lưu...";

        try {

            const medical = await apiRequest(
                "/medical/me",
                "PUT",
                {
                    allergies: allergyList,
                    diseases: diseaseList
                }
            );

            // Cập nhật giao diện theo dữ liệu Backend trả về
            renderMedicalList(
                "allergy-list",
                medical.allergies,
                "Chưa ghi nhận dị ứng"
            );

            renderMedicalList(
                "disease-list",
                medical.diseases,
                "Chưa ghi nhận bệnh lý"
            );

            closeModal();

        } catch (error) {

            console.error("Lỗi cập nhật tiền sử:", error);

            alert(error.message || "Không thể lưu thông tin.");

        } finally {

            saveButton.disabled = false;
            saveButton.textContent = "Lưu thay đổi";

        }
    });

    // Gắn sự kiện cho hai nút chỉnh sửa
    const editButtons = document.querySelectorAll(
        ".PAGE-PROFILE .frame-4"
    );

    editButtons.forEach((button, index) => {

        button.addEventListener("click", () => {

            openModal(
                index === 0 ? "allergies" : "diseases"
            );

        });

    });
}

// ========================================
// ĐĂNG XUẤT
// ========================================

function setupLogoutButton() {
    const logoutButton = document.getElementById("logout-button");

    if (!logoutButton) return;

    logoutButton.addEventListener("click", () => {
        const confirmed = confirm("Ba mẹ có chắc chắn muốn đăng xuất không?");

        if (!confirmed) return;

        // Xóa thông tin đăng nhập
        localStorage.removeItem("access_token");

        // Xóa dữ liệu chỉ số tăng trưởng được lưu tạm
        localStorage.removeItem("latest_growth_measurement");

        // Chuyển về trang đăng nhập
        // Sẽ bổ sung theo router hiện tại của ứng dụng.
    });
}

// Khởi tạo dữ liệu trang Sổ tay sức khỏe
async function initProfile() {
    try {
        await loadChildProfile();

        await Promise.all([
            loadLatestGrowth(),
            loadMedicalProfile()
        ]);

    } catch (error) {
        console.error("Lỗi tải Sổ tay sức khỏe:", error);

        if (error.status === 401) {
            alert("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        } else {
            alert(error.message);
        }
    }
}


export function renderProfile() {
    const app = document.querySelector("#app");

    if (!app) {
        console.error("Không tìm thấy #app");
        return;
    }

    app.innerHTML = profileHTML;

    setupMedicalEditors();
    setupLogoutButton();


    renderBottomNav(document.body, "profile", async (tabId) => {
        switch (tabId) {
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

            case "home": {
                const { renderHome } = await import(
                    "../home/home.js"
                );
                renderHome();
                window.location.hash = "#home";
                break;
            }

            case "growth":
                renderGrowth();
                break;

            case "profile":
                break;
        }
    });


    initProfile();
}