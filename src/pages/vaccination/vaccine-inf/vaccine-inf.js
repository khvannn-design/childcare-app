
import vaccineInfHTML from "./vaccine-inf.html?raw";
import "./vaccine-inf.css";

const API_BASE_URL = "http://127.0.0.1:8000";

// =========================================================
// CẤU HÌNH NHÓM TUỔI
// =========================================================

const AGE_GROUPS = [
    {
        id: "newborn",
        title: "Sơ sinh",
    },
    {
        id: "early",
        title: "6 tuần–6 tháng",
    },
    {
        id: "middle",
        title: "9–12 tháng",
    },
    {
        id: "late",
        title: "18–36 tháng",
    },
];

// =========================================================
// HÀM HỖ TRỢ
// =========================================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;",
        };

        return entities[char];
    });
}

function normalizeText(value) {
    return String(value ?? "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/\s+/g, " ")
        .trim();
}

// =========================================================
// XÁC ĐỊNH NHÓM TUỔI TỪ TARGET_GROUP
// =========================================================

function getAgeGroups(targetGroup) {
    const text = normalizeText(targetGroup);

    if (!text) return [];

    const groups = new Set();

    // -----------------------------------------------------
    // TRẺ SƠ SINH
    // -----------------------------------------------------

    if (text.includes("so sinh")) {
        groups.add("newborn");
    }

    // -----------------------------------------------------
    // TRẺ DƯỚI 9 TUỔI
    // Ví dụ: Trẻ dưới 9 tuổi tiêm cúm mùa lần đầu
    // Không xếp vào nhóm sơ sinh.
    // -----------------------------------------------------

    if (text.includes("duoi 9 tuoi")) {
        groups.add("early");
        groups.add("middle");
        groups.add("late");

        return [...groups];
    }

    // -----------------------------------------------------
    // TÁCH CÁC MỐC TUỔI
    // -----------------------------------------------------

    const weekMatches = [
        ...text.matchAll(/(\d+)\s*tuan/g),
    ];

    const monthMatches = [
        ...text.matchAll(/(\d+)\s*thang/g),
    ];

    const yearMatches = [
        ...text.matchAll(/(\d+)\s*tuoi/g),
    ];

    const monthValues = monthMatches.map(match =>
        Number(match[1])
    );

    yearMatches.forEach(match => {
        monthValues.push(Number(match[1]) * 12);
    });

    const hasFromKeyword =
        /\btu\b/.test(text) ||
        text.includes("tro len") ||
        text.includes("tu du");

    // -----------------------------------------------------
    // TRƯỜNG HỢP TUỔI TÍNH BẰNG TUẦN
    // -----------------------------------------------------

    if (weekMatches.length > 0) {
        const minWeek = Math.min(
            ...weekMatches.map(match => Number(match[1]))
        );

        const minAgeInMonths = minWeek / 4.345;

        if (hasFromKeyword) {
            // Từ mốc tuổi này trở lên
            if (minAgeInMonths <= 6) {
                groups.add("early");
                groups.add("middle");
                groups.add("late");
            } else if (minAgeInMonths <= 12) {
                groups.add("middle");
                groups.add("late");
            } else if (minAgeInMonths <= 36) {
                groups.add("late");
            }
        } else {
            if (minAgeInMonths <= 6) {
                groups.add("early");
            } else if (minAgeInMonths <= 12) {
                groups.add("middle");
            } else if (minAgeInMonths <= 36) {
                groups.add("late");
            }
        }
    }

    // -----------------------------------------------------
    // TRƯỜNG HỢP KHOẢNG TUỔI
    // Ví dụ: 12–15 tháng
    // -----------------------------------------------------

    const rangeMatch = text.match(
        /(\d+)\s*[-–]\s*(\d+)\s*thang/
    );

    if (rangeMatch) {
        const minAge = Number(rangeMatch[1]);
        const maxAge = Number(rangeMatch[2]);

        if (minAge <= 6 && maxAge >= 0) {
            groups.add("early");
        }

        if (minAge <= 12 && maxAge >= 9) {
            groups.add("middle");
        }

        if (minAge <= 36 && maxAge >= 18) {
            groups.add("late");
        }
    }

    // -----------------------------------------------------
    // TRƯỜNG HỢP TUỔI TÍNH BẰNG THÁNG
    // -----------------------------------------------------

    if (monthValues.length > 0) {
        const minAge = Math.min(...monthValues);

        if (hasFromKeyword) {
            if (minAge <= 6) {
                groups.add("early");
                groups.add("middle");
                groups.add("late");
            } else if (minAge <= 12) {
                groups.add("middle");
                groups.add("late");
            } else if (minAge <= 36) {
                groups.add("late");
            }
        } else {
            monthValues.forEach(age => {
                if (age <= 6) {
                    groups.add("early");
                } else if (age >= 9 && age <= 12) {
                    groups.add("middle");
                } else if (age >= 18 && age <= 36) {
                    groups.add("late");
                }
            });
        }
    }

    // -----------------------------------------------------
    // TRƯỜNG HỢP CHỈ GHI TUỔI TÍNH BẰNG NĂM
    // Ví dụ: 1 tuổi, 2 tuổi, 3 tuổi
    // -----------------------------------------------------

    if (
        monthValues.length === 0 &&
        yearMatches.length > 0
    ) {
        yearMatches.forEach(match => {
            const ageInMonths = Number(match[1]) * 12;

            if (ageInMonths >= 9 && ageInMonths <= 12) {
                groups.add("middle");
            } else if (
                ageInMonths >= 18 &&
                ageInMonths <= 36
            ) {
                groups.add("late");
            }
        });
    }

    return [...groups];
}

// =========================================================
// TẠO HTML THẺ VẮC XIN
// =========================================================


function createVaccineCard(vaccine) {
    const name = escapeHTML(vaccine.vaccine_name);
    const disease = escapeHTML(vaccine.disease_prevented);
    const target = escapeHTML(vaccine.target_group);

    return `
        <article
            class="div-3 vaccine-info-card"
            data-vaccine-id="${escapeHTML(vaccine.id)}"
            role="button"
            tabindex="0"
            aria-label="Xem thông tin ${name}"
        >
            <h4 class="text-wrapper-3">${name}</h4>

            <p class="text-wrapper-4">
                ${disease
            ? `• <strong>Phòng:</strong> ${disease}.`
            : ""
        }

                ${target
            ? `<br>• <strong>Đối tượng:</strong> ${target}.`
            : ""
        }
            </p>
        </article>
    `;
}


function createVaccineDetailPopup() {
    return `
        <div
            class="vaccine-detail-overlay"
            id="vaccine-detail-overlay"
            aria-hidden="true"
        >
            <section
                class="vaccine-detail-popup"
                role="dialog"
                aria-modal="true"
                aria-labelledby="vaccine-detail-title"
            >
                <button
                    type="button"
                    class="vaccine-detail-close"
                    aria-label="Đóng thông tin vắc xin"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                    >
                        <path d="M18 6L6 18M6 6l12 12"/>
                    </svg>
                </button>

                <div
                    class="vaccine-detail-content"
                    id="vaccine-detail-content"
                ></div>
            </section>
        </div>
    `;
}

// Chuyển nội dung nhiều dòng thành HTML an toàn
function formatDetailText(value) {
    if (value === null || value === undefined || value === "") {
        return "Chưa có thông tin.";
    }

    return escapeHTML(value);
}

function createDetailRow(title, value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "";
    }

    return `
        <div class="vaccine-detail-row">
            <h4>${escapeHTML(title)}</h4>
            <p>${formatDetailText(value)}</p>
        </div>
    `;
}

function renderVaccineDetail(vaccine) {
    const content = document.querySelector(
        "#vaccine-detail-content"
    );

    const overlay = document.querySelector(
        "#vaccine-detail-overlay"
    );

    if (!content || !overlay || !vaccine) return;

    const liveAttenuated =
        vaccine.is_live_attenuated === true
            ? "Có"
            : vaccine.is_live_attenuated === false
                ? "Không"
                : "Chưa có thông tin";

    content.innerHTML = `
        <div class="vaccine-detail-heading">
            <span class="vaccine-detail-label">
                THÔNG TIN VẮC XIN
            </span>

            <h2 id="vaccine-detail-title">
                ${escapeHTML(vaccine.vaccine_name)}
            </h2>

            <p class="vaccine-detail-code">
                Mã vắc xin: ${escapeHTML(vaccine.vaccine_code)}
            </p>
        </div>

        <div class="vaccine-detail-body">
            ${createDetailRow(
        "Bệnh phòng ngừa",
        vaccine.disease_prevented
    )}

            ${createDetailRow(
        "Đối tượng tiêm",
        vaccine.target_group
    )}

            ${createDetailRow(
        "Thời điểm khuyến nghị",
        vaccine.recommended_time
    )}

            ${createDetailRow(
        "Lưu ý trước khi tiêm",
        vaccine.precautions_before
    )}

            ${createDetailRow(
        "Chăm sóc sau tiêm",
        vaccine.care_after
    )}

            ${createDetailRow(
        "Tác dụng phụ",
        vaccine.side_effects
    )}

            ${createDetailRow(
        "Dấu hiệu cảnh báo",
        vaccine.warning_signs
    )}

            <div class="vaccine-detail-row">
                <h4>Vắc xin sống giảm độc lực</h4>
                <p>${liveAttenuated}</p>
            </div>
        </div>
    `;

    overlay.classList.add("show");
    overlay.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";

    overlay.querySelector(".vaccine-detail-close")?.focus();
}

function closeVaccineDetail() {
    const overlay = document.querySelector(
        "#vaccine-detail-overlay"
    );

    if (!overlay) return;

    overlay.classList.remove("show");
    overlay.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";
}

function setupVaccineDetailPopup(container, vaccines) {
    // Tạo popup một lần
    if (!document.querySelector("#vaccine-detail-overlay")) {
        document.body.insertAdjacentHTML(
            "beforeend",
            createVaccineDetailPopup()
        );
    }

    const overlay = document.querySelector(
        "#vaccine-detail-overlay"
    );

    if (!overlay) return;

    // Tra cứu đúng bản ghi bằng ID
    const vaccineMap = new Map(
        vaccines.map(vaccine => [
            String(vaccine.id),
            vaccine,
        ])
    );

    // Bấm vào thẻ để mở popup
    container.addEventListener("click", event => {
        const card = event.target.closest(
            ".vaccine-info-card[data-vaccine-id]"
        );

        if (!card || !container.contains(card)) return;

        const vaccine = vaccineMap.get(
            String(card.dataset.vaccineId)
        );

        if (vaccine) {
            renderVaccineDetail(vaccine);
        }
    });

    // Hỗ trợ Enter và Space khi focus vào thẻ
    container.addEventListener("keydown", event => {
        if (
            event.key !== "Enter" &&
            event.key !== " "
        ) {
            return;
        }

        const card = event.target.closest(
            ".vaccine-info-card[data-vaccine-id]"
        );

        if (!card || !container.contains(card)) return;

        event.preventDefault();

        const vaccine = vaccineMap.get(
            String(card.dataset.vaccineId)
        );

        if (vaccine) {
            renderVaccineDetail(vaccine);
        }
    });

    // Nút X hình tròn
    overlay.querySelector(
        ".vaccine-detail-close"
    )?.addEventListener("click", closeVaccineDetail);

    // Bấm vùng nền bên ngoài popup
    overlay.addEventListener("click", event => {
        if (event.target === overlay) {
            closeVaccineDetail();
        }
    });

    // Bấm Escape để đóng
    if (!overlay.dataset.escapeBound) {
        document.addEventListener("keydown", event => {
            if (
                event.key === "Escape" &&
                overlay.classList.contains("show")
            ) {
                closeVaccineDetail();
            }
        });

        overlay.dataset.escapeBound = "true";
    }
}

// =========================================================
// RENDER NHÓM VẮC XIN
// =========================================================


function renderVaccineGroups(vaccines, selectedAge, keyword) {
    const container = document.querySelector(".tiu-mc > .div");

    if (!container) return;

    const searchText = normalizeText(keyword);

    const filteredVaccines = vaccines.filter(vaccine => {
        const searchableText = normalizeText([
            vaccine.vaccine_name,
            vaccine.disease_prevented,
            vaccine.target_group,
            vaccine.recommended_time,
        ].join(" "));

        const matchesKeyword = searchableText.includes(searchText);

        const matchesAge =
            selectedAge === "all" ||
            vaccine.ageGroups.includes(selectedAge);

        return matchesKeyword && matchesAge;
    });

    let html = "";

    if (selectedAge === "all") {
        // Mỗi vắc xin chỉ xuất hiện một lần
        html = filteredVaccines.length
            ? filteredVaccines.map(createVaccineCard).join("")
            : `<p class="text-wrapper-4">Không tìm thấy vắc xin phù hợp.</p>`;
    } else {
        const group = AGE_GROUPS.find(
            item => item.id === selectedAge
        );

        if (filteredVaccines.length) {
            html = `
                <section class="div-2">
                    <h3 class="text-wrapper-2">
                        ${escapeHTML(group?.title || "")}
                    </h3>

                    ${filteredVaccines.map(createVaccineCard).join("")}
                </section>
            `;
        } else {
            html = `
                <p class="text-wrapper-4">
                    Không tìm thấy vắc xin phù hợp.
                </p>
            `;
        }
    }

    container.innerHTML = html;
}

// =========================================================
// GỌI API DANH SÁCH VẮC XIN
// =========================================================

async function getVaccineCatalog() {
    const token = localStorage.getItem("access_token");

    if (!token) {
        throw new Error(
            "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
        );
    }

    const response = await fetch(
        `${API_BASE_URL}/vaccines/catalog`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },
        }
    );

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            data.detail || "Không thể tải danh sách vắc xin."
        );
    }

    return data.vaccines || [];
}

// =========================================================
// HIỂN THỊ TRANG THÔNG TIN VẮC XIN
// =========================================================

export async function renderVaccineInf() {
    const app = document.querySelector("#app");

    if (!app) return;

    const parser = new DOMParser();

    const html = parser.parseFromString(
        vaccineInfHTML,
        "text/html"
    );

    app.innerHTML = html.body.innerHTML;

    window.location.hash = "#vaccine-inf";

    // -----------------------------------------------------
    // NÚT QUAY LẠI VACCINE-BOARD
    // -----------------------------------------------------

    const backButton = app.querySelector(".quay-li");

    backButton?.addEventListener("click", async () => {
        const { renderVaccineBoard } = await import(
            "../vaccine-board/vaccine-board.js"
        );

        renderVaccineBoard();

        window.location.hash = "#vaccine-board";
    });

    // -----------------------------------------------------
    // LẤY CÁC THÀNH PHẦN GIAO DIỆN
    // -----------------------------------------------------

    const searchInput = app.querySelector("#vaccine-search");

    const filterButtons = [
        ...app.querySelectorAll(".danh-mc-b-lc button"),
    ];

    const listContainer = app.querySelector(".tiu-mc > .div");

    if (!listContainer) return;

    // -----------------------------------------------------
    // TRẠNG THÁI BỘ LỌC
    // -----------------------------------------------------

    let selectedAge = "all";
    let keyword = "";

    const filterIds = [
        "all",
        "newborn",
        "early",
        "middle",
        "late",
    ];

    filterButtons.forEach((button, index) => {
        button.dataset.ageGroup = filterIds[index];
    });

    // -----------------------------------------------------
    // TẢI DỮ LIỆU
    // -----------------------------------------------------

    listContainer.innerHTML = `
        <div class="div-2">
            <p class="text-wrapper-4">
                Đang tải danh sách vắc xin...
            </p>
        </div>
    `;

    try {
        const vaccines = await getVaccineCatalog();

        // Phân loại tuổi cho từng vắc xin
        const preparedVaccines = vaccines.map(vaccine => ({
            ...vaccine,
            ageGroups: getAgeGroups(vaccine.target_group),
        }));

        setupVaccineDetailPopup(listContainer, preparedVaccines);

        // Thiết lập popup chi tiết
        setupVaccineDetailPopup(listContainer, preparedVaccines);

        // -------------------------------------------------
        // CẬP NHẬT DANH SÁCH
        // -------------------------------------------------

        function updateList() {
            renderVaccineGroups(
                preparedVaccines,
                selectedAge,
                keyword
            );
        }

        // -------------------------------------------------
        // TÌM KIẾM
        // -------------------------------------------------

        searchInput?.addEventListener("input", () => {
            keyword = searchInput.value.trim();
            updateList();
        });

        app.querySelector(".tm-kim")?.addEventListener(
            "submit",
            event => event.preventDefault()
        );

        // -------------------------------------------------
        // LỌC THEO ĐỘ TUỔI
        // -------------------------------------------------

        filterButtons.forEach(button => {
            button.addEventListener("click", () => {
                selectedAge = button.dataset.ageGroup;

                filterButtons.forEach(item => {
                    const isActive = item === button;

                    item.setAttribute(
                        "aria-pressed",
                        String(isActive)
                    );

                    item.classList.toggle(
                        "active",
                        isActive
                    );
                });

                updateList();
            });
        });

        // Hiển thị ban đầu
        updateList();

    } catch (error) {
        console.error("Lỗi tải danh sách vắc xin:", error);

        listContainer.innerHTML = `
            <div class="div-2">
                <p class="text-wrapper-4">
                    ${escapeHTML(error.message)}
                </p>
            </div>
        `;
    }
}
