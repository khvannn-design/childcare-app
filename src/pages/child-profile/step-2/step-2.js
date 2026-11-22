
import step2HTML from "./step-2.html?raw";
import "./step-2.css";

import { transitionStep } from "../step-transition.js";
import { renderStep1 } from "../step-1/step-1.js";
import { renderStep3 } from "../step-3/step-3.js";
import { onboardingDraft } from "../onboarding-draft.js";


export function renderStep2() {
    const app = document.querySelector("#app");

    const parser = new DOMParser();
    const html = parser.parseFromString(step2HTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    // ========================================
    // KHÔI PHỤC DỮ LIỆU ĐÃ NHẬP
    // ========================================

    const weightInput = app.querySelector("#weightInput");
    const heightInput = app.querySelector("#heightInput");

    if (weightInput) {
        weightInput.value = onboardingDraft.growth.weight;
    }

    if (heightInput) {
        heightInput.value = onboardingDraft.growth.height;
    }

    // ========================================
    // CẬP NHẬT DỮ LIỆU TẠM KHI NHẬP
    // ========================================

    if (weightInput) {
        weightInput.addEventListener("input", () => {
            onboardingDraft.growth.weight = weightInput.value;
        });
    }

    if (heightInput) {
        heightInput.addEventListener("input", () => {
            onboardingDraft.growth.height = heightInput.value;
        });
    }

    // ========================================
    // QUAY LẠI STEP 1
    // ========================================

    const backButton = app.querySelector(".group-5 .frame");

    if (backButton) {
        backButton.style.cursor = "pointer";

        backButton.addEventListener("click", () => {
            // Lưu lại giá trị mới nhất trước khi chuyển bước
            onboardingDraft.growth.weight = weightInput?.value.trim() || "";
            onboardingDraft.growth.height = heightInput?.value.trim() || "";

            transitionStep(
                () => renderStep1(true),
                "backward"
            );
        });
    }

    // ========================================
    // TIẾP TỤC → STEP 3
    // KHÔNG GỌI API Ở BƯỚC NÀY
    // ========================================

    const nextButton = app.querySelector(".group-5 .div-wrapper");

    if (nextButton) {
        nextButton.style.cursor = "pointer";

        nextButton.addEventListener("click", async () => {
            const weight = weightInput?.value.trim() || "";
            const height = heightInput?.value.trim() || "";

            // Cập nhật dữ liệu tạm
            onboardingDraft.growth.weight = weight;
            onboardingDraft.growth.height = height;

            // Cả hai đều để trống → cho phép bỏ qua Step 2
            if (!weight && !height) {
                await transitionStep(renderStep3, "forward");
                return;
            }

            // Chỉ nhập một trong hai
            if (!weight || !height) {
                alert("Vui lòng nhập đầy đủ cân nặng và chiều cao!");
                return;
            }

            // Kiểm tra giá trị hợp lệ
            const weightValue = Number(weight);
            const heightValue = Number(height);

            if (
                !Number.isFinite(weightValue) ||
                !Number.isFinite(heightValue) ||
                weightValue <= 0 ||
                weightValue > 50
            ) {
                alert("Cân nặng phải lớn hơn 0 và không vượt quá 50 kg!");
                return;
            }

            if (heightValue <= 0 || heightValue > 150) {
                alert("Chiều cao phải lớn hơn 0 và không vượt quá 150 cm!");
                return;
            }

            // Chuyển sang Step 3, chưa lưu database
            await transitionStep(renderStep3, "forward");
        });
    }
}
