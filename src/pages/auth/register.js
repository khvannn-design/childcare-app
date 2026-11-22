
import registerHTML from "./register.html?raw";
import "./register.css";

import familyImage from "../../assets/images/gia-dinh.png";
import logoImage from "../../assets/images/logo.png";
import { renderLogin } from "./login.js";
import { renderStep1 } from "../child-profile/step-1/step-1.js";


// ========================================
// POPUP ĐĂNG KÝ THÀNH CÔNG
// ========================================

async function showRegisterSuccessPopup() {
    const popup = document.createElement("div");

    popup.innerHTML = `
        <div class="register-success-box">
            <div class="register-success-icon">
                <svg viewBox="0 0 60 60">
                    <path
                        class="register-success-circle"
                        d="M30 3
                           A27 27 0 1 0 30 57
                           A27 27 0 1 0 30 3"
                        fill="none"
                        stroke="#730364"
                        stroke-width="3"
                        stroke-linecap="round"
                    />

                    <path
                        class="register-success-check"
                        d="M17 30 L26 39 L44 20"
                        fill="none"
                        stroke="#730364"
                        stroke-width="3.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            </div>

            <div class="register-success-title">
                Bố mẹ đăng ký tài khoản thành công!
            </div>

            <div class="register-success-message">
                Chào mừng bố mẹ đến với ứng dụng!
            </div>
        </div>
    `;

    popup.style.cssText = `
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.25);
        padding: 20px;
    `;

    const style = document.createElement("style");

    style.textContent = `
        .register-success-box {
            width: 100%;
            max-width: 310px;
            padding: 30px 20px;
            border-radius: 50px;
            background: white;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
            box-shadow: 0 10px 35px rgba(0,0,0,0.15);
        }

        .register-success-icon {
            width: 65px;
            height: 65px;
            margin-bottom: 15px;
        }

        .register-success-icon svg {
            width: 100%;
            height: 100%;
        }

        .register-success-circle {
            stroke-dasharray: 170;
            stroke-dashoffset: 170;
        }

        .register-success-check {
            stroke-dasharray: 40;
            stroke-dashoffset: 40;
        }

        .register-success-title {
            color: #730364;
            font-family: Montserrat, sans-serif;
            font-size: 17px;
            font-weight: 700;
            margin-bottom: 8px;
        }

        .register-success-message {
            color: #730364;
            font-family: Montserrat, sans-serif;
            font-size: 13px;
        }
    `;

    document.head.appendChild(style);
    document.body.appendChild(popup);

    const box = popup.querySelector(".register-success-box");
    const circle = popup.querySelector(".register-success-circle");
    const check = popup.querySelector(".register-success-check");

    // Popup xuất hiện
    popup.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        {
            duration: 150,
            easing: "ease-out"
        }
    );

    // Hộp popup bật lên
    await box.animate(
        [
            { opacity: 0, transform: "scale(0.7)" },
            { opacity: 1, transform: "scale(1.05)", offset: 0.75 },
            { opacity: 1, transform: "scale(1)" }
        ],
        {
            duration: 300,
            easing: "ease-out"
        }
    ).finished;

    // Vẽ vòng tròn
    const circleAnimation = circle.animate(
        [
            { strokeDashoffset: 170 },
            { strokeDashoffset: 0 }
        ],
        {
            duration: 450,
            easing: "linear",
            fill: "forwards"
        }
    );

    await circleAnimation.finished;
    circle.style.strokeDashoffset = "0";
    circleAnimation.cancel();

    // Vẽ dấu tick
    const checkAnimation = check.animate(
        [
            { strokeDashoffset: 40 },
            { strokeDashoffset: 0 }
        ],
        {
            duration: 250,
            easing: "ease-out",
            fill: "forwards"
        }
    );

    await checkAnimation.finished;
    check.style.strokeDashoffset = "0";
    checkAnimation.cancel();

    // Popup biến mất
    await popup.animate(
        [{ opacity: 1 }, { opacity: 0 }],
        {
            duration: 100,
            easing: "ease-in"
        }
    ).finished;

    popup.remove();
    style.remove();
}


export function renderRegister() {
    const app = document.querySelector("#app");

    // Đọc và render HTML
    const parser = new DOMParser();
    const html = parser.parseFromString(registerHTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    // ========================================
    // CHUYỂN VỀ TRANG ĐĂNG NHẬP
    // ========================================

    const loginLink = app.querySelector(".text-wrapper-7");

    if (loginLink) {
        loginLink.style.cursor = "pointer";

        loginLink.addEventListener("click", async () => {
            // Tránh bấm liên tục khi đang chuyển trang
            if (loginLink.dataset.transitioning === "true") return;

            loginLink.dataset.transitioning = "true";

            try {
                // Làm mờ và thu nhỏ nhẹ trang đăng ký
                await app.animate(
                    [
                        {
                            opacity: 1,
                            transform: "scale(1)"
                        },
                        {
                            opacity: 0,
                            transform: "scale(0.985)"
                        }
                    ],
                    {
                        duration: 180,
                        easing: "ease-in"
                    }
                ).finished;

                // Render trang đăng nhập
                renderLogin();

                // Đặt trạng thái ban đầu cho trang mới
                app.style.opacity = "0";
                app.style.transform = "scale(0.985)";

                // Làm rõ và phóng nhẹ trang đăng nhập
                await app.animate(
                    [
                        {
                            opacity: 0,
                            transform: "scale(0.985)"
                        },
                        {
                            opacity: 1,
                            transform: "scale(1)"
                        }
                    ],
                    {
                        duration: 250,
                        easing: "ease-out"
                    }
                ).finished;

                // Trả giao diện về trạng thái bình thường
                app.style.opacity = "";
                app.style.transform = "";

            } catch (error) {
                console.error("Lỗi chuyển trang đăng nhập:", error);

                renderLogin();

                app.style.opacity = "";
                app.style.transform = "";
            }
        });
    }

    // Kết nối API đăng ký tài khoản
    const registerButton = app.querySelector(".text-wrapper-5");

    if (registerButton) {
        registerButton.style.cursor = "pointer";

        registerButton.addEventListener("click", async () => {
            const nameInput = app.querySelector(".name-input");
            const emailInput = app.querySelector(".email-input");
            const phoneInput = app.querySelector(".phone-input");
            const passwordInputRegister = app.querySelector(".password-input");

            const fullName = nameInput.value.trim();
            const email = emailInput.value.trim();
            const phoneNumber = phoneInput.value.trim();
            const password = passwordInputRegister.value;

            if (!fullName || !email || !phoneNumber || !password) {
                alert("Vui lòng nhập đầy đủ thông tin!");
                return;
            }

            if (password.length < 8) {
                alert("Mật khẩu phải có tối thiểu 8 ký tự!");
                return;
            }

            try {
                const response = await fetch(
                    "http://127.0.0.1:8000/auth/register",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            full_name: fullName,
                            email: email,
                            phone_number: phoneNumber,
                            password: password
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    alert(data.detail || "Đăng ký thất bại!");
                    return;
                }

                // Lưu token để sử dụng ở các API tiếp theo
                localStorage.setItem("access_token", data.access_token);

                // Hiện popup đăng ký thành công
                await showRegisterSuccessPopup();

                // Chuyển sang bước 1: Tạo hồ sơ cho bé
                renderStep1();

            } catch (error) {
                console.error("Lỗi đăng ký:", error);
                alert("Không thể kết nối đến máy chủ. Vui lòng thử lại!");
            }
        });
    }

    // Gán ảnh nền và logo
    const family = app.querySelector(".hnh-nn");
    const logo = app.querySelector(".gemini-generated");

    if (family) family.src = familyImage;
    if (logo) logo.src = logoImage;

    // Chức năng hiện / ẩn mật khẩu
    const togglePassword = app.querySelector("#togglePassword");
    const passwordInput = app.querySelector(".password-input");

    if (togglePassword && passwordInput) {
        togglePassword.addEventListener("click", () => {
            const isHidden = passwordInput.type === "password";

            // Chuyển kiểu input
            passwordInput.type = isHidden ? "text" : "password";

            // Cập nhật icon mắt
            togglePassword.innerHTML = isHidden
                ? `
                    <svg viewBox="0 0 24 24">
                        <path
                            d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                        />
                        <circle
                            cx="12"
                            cy="12"
                            r="3"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                        />
                        <path
                            d="M3 3L21 21"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                        />
                    </svg>
                `
                : `
                    <svg viewBox="0 0 24 24">
                        <path
                            d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                        />
                        <circle
                            cx="12"
                            cy="12"
                            r="3"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="1.8"
                        />
                    </svg>
                `;

            // Cập nhật nội dung trợ năng
            togglePassword.setAttribute(
                "aria-label",
                isHidden ? "Ẩn mật khẩu" : "Hiện mật khẩu"
            );
        });
    }

}
