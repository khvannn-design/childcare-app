
import { transitionStep } from "../step-transition.js";
import { renderStep2 } from "../step-2/step-2.js";
import { renderSuccess } from "../success/success.js";

import step3HTML from "./step-3.html?raw";
import "./step-3.css";

import { onboardingDraft } from "../onboarding-draft.js";


const API_BASE_URL = "http://127.0.0.1:8000";


// ========================================
// SELECTOR CÁC MỤC DỊ ỨNG
// ========================================

const allergySelectors = [
    ".group-5 .nt-bm",
    ".group-5 .n-t-b-m-wrapper",
    ".group-5 .nt-bm-2",
    ".group-5 .nt-bm-3",
    ".group-5 .nt-bm-4",
    ".group-5 .nt-bm-5",
    ".group-5 .nt-bm-6"
];


// ========================================
// SELECTOR CÁC MỤC BỆNH LÝ
// ========================================

const diseaseSelectors = [
    ".group-6 .nt-bm-8",
    ".group-6 .nt-bm-9",
    ".group-6 .nt-bm-10"
];


// ========================================
// LẤY TÊN CÁC MỤC ĐƯỢC CHỌN
// ========================================

function getSelectedItems(app, selectors) {
    const selectedItems = [];

    selectors.forEach(selector => {
        app.querySelectorAll(selector + ".selected").forEach(item => {
            const name = item
                .querySelector(".n-t-b-m")
                ?.textContent.trim();

            if (name && !selectedItems.includes(name)) {
                selectedItems.push(name);
            }
        });
    });

    return selectedItems;
}


// ========================================
// KHÔI PHỤC CÁC MỤC ĐÃ CHỌN
// ========================================

function restoreSelectedItems(app, selectors, savedItems) {
    selectors.forEach(selector => {
        app.querySelectorAll(selector).forEach(button => {
            const name = button
                .querySelector(".n-t-b-m")
                ?.textContent.trim();

            if (name && savedItems.includes(name)) {
                button.classList.add("selected");
            }
        });
    });
}


// ========================================
// LƯU DỮ LIỆU STEP 3 VÀO BỘ NHỚ TẠM
// ========================================

function saveStep3Draft(app, allergyOther, conditionOther) {
    const allergies = getSelectedItems(app, allergySelectors);
    const diseases = getSelectedItems(app, diseaseSelectors);

    const otherAllergy = allergyOther?.value.trim() || "";
    const otherDisease = conditionOther?.value.trim() || "";

    if (otherAllergy) {
        allergies.push(otherAllergy);
    }

    if (otherDisease) {
        diseases.push(otherDisease);
    }

    onboardingDraft.medical.allergies = [...new Set(allergies)];
    onboardingDraft.medical.diseases = [...new Set(diseases)];

    onboardingDraft.medical.otherAllergy = otherAllergy;
    onboardingDraft.medical.otherDisease = otherDisease;
}


// ========================================
// RENDER STEP 3
// ========================================

export function renderStep3() {
    const app = document.querySelector("#app");

    const parser = new DOMParser();
    const html = parser.parseFromString(step3HTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    // ========================================
    // LẤY INPUT TỰ NHẬP
    // ========================================

    const allergyOther = app.querySelector(".allergy-other-input");
    const conditionOther = app.querySelector(".condition-other-input");

    // ========================================
    // KHÔI PHỤC DỮ LIỆU ĐÃ NHẬP
    // ========================================

    restoreSelectedItems(
        app,
        allergySelectors,
        onboardingDraft.medical.allergies
    );

    restoreSelectedItems(
        app,
        diseaseSelectors,
        onboardingDraft.medical.diseases
    );

    if (allergyOther) {
        allergyOther.value = onboardingDraft.medical.otherAllergy;
    }

    if (conditionOther) {
        conditionOther.value = onboardingDraft.medical.otherDisease;
    }

    // ========================================
    // CÁC NÚT CHỌN DỊ ỨNG VÀ BỆNH LÝ
    // ========================================

    const optionSelectors = [
        ...allergySelectors,
        ".group-5 .khc .nt-bm-7",
        ".group-5 .khc-2 .nt-bm-7",
        ...diseaseSelectors
    ];

    optionSelectors.forEach(selector => {
        app.querySelectorAll(selector).forEach(button => {
            button.style.cursor = "pointer";

            button.addEventListener("click", () => {
                button.classList.toggle("selected");

                saveStep3Draft(
                    app,
                    allergyOther,
                    conditionOther
                );
            });
        });
    });

    // ========================================
    // NÚT KHÁC → FOCUS INPUT
    // ========================================

    const allergyButton = app.querySelector(".khc");
    const conditionButton = app.querySelector(".khc-2");

    if (allergyButton && allergyOther) {
        allergyButton.addEventListener("click", (event) => {
            if (event.target.closest("input")) return;

            allergyOther.focus();
        });
    }

    if (conditionButton && conditionOther) {
        conditionButton.addEventListener("click", (event) => {
            if (event.target.closest("input")) return;

            conditionOther.focus();
        });
    }

    // ========================================
    // CẬP NHẬT DỮ LIỆU KHI NHẬP NỘI DUNG KHÁC
    // ========================================

    if (allergyOther) {
        allergyOther.addEventListener("input", () => {
            saveStep3Draft(
                app,
                allergyOther,
                conditionOther
            );
        });
    }

    if (conditionOther) {
        conditionOther.addEventListener("input", () => {
            saveStep3Draft(
                app,
                allergyOther,
                conditionOther
            );
        });
    }

    // ========================================
    // QUAY LẠI STEP 2
    // ========================================

    const backButton = app.querySelector(".group-4 .frame");

    if (backButton) {
        backButton.style.cursor = "pointer";

        backButton.addEventListener("click", () => {
            saveStep3Draft(
                app,
                allergyOther,
                conditionOther
            );

            transitionStep(renderStep2, "backward");
        });
    }

    // ========================================
    // HOÀN THÀNH HỒ SƠ
    // CHỈ GỌI API MỘT LẦN TẠI ĐÂY
    // ========================================

    const continueButton = app.querySelector(".group-4 .div-wrapper");

    if (continueButton) {
        continueButton.style.cursor = "pointer";

        let isSubmitting = false;

        continueButton.addEventListener("click", async () => {
            if (isSubmitting) return;

            // Lưu dữ liệu mới nhất trước khi gửi
            saveStep3Draft(
                app,
                allergyOther,
                conditionOther
            );

            const token = localStorage.getItem("access_token");

            if (!token) {
                alert("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại!");
                return;
            }

            const weight = onboardingDraft.growth.weight;
            const height = onboardingDraft.growth.height;

            const requestData = {
                weight: weight === "" ? null : Number(weight),
                height: height === "" ? null : Number(height),

                allergies: onboardingDraft.medical.allergies,
                diseases: onboardingDraft.medical.diseases
            };

            isSubmitting = true;
            continueButton.style.pointerEvents = "none";
            continueButton.style.opacity = "0.6";

            try {
                const response = await fetch(
                    `${API_BASE_URL}/growth/onboarding/complete`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify(requestData)
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    alert(
                        data.detail ||
                        "Không thể hoàn tất hồ sơ của bé!"
                    );

                    return;
                }

                // Lưu thành công → chuyển đến trang hoàn thành
                renderSuccess();

            } catch (error) {
                console.error(
                    "Lỗi hoàn tất hồ sơ:",
                    error
                );

                alert(
                    "Không thể kết nối đến máy chủ. Vui lòng thử lại!"
                );

            } finally {
                isSubmitting = false;

                continueButton.style.pointerEvents = "";
                continueButton.style.opacity = "";
            }
        });
    }
}
