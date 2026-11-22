
import loginHTML from "./login.html?raw";
import "./login.css";
import { renderRegister } from "./register.js";
import { renderHome } from "../home/home.js";

// ========================================
// POPUP ĐĂNG NHẬP THÀNH CÔNG
// ========================================

async function showLoginSuccessPopup() {
    const popup = document.createElement("div");

    popup.innerHTML = `
        <div class="login-success-box">
            <div class="login-success-icon">
                <svg viewBox="0 0 60 60">
                    <path
                        class="login-success-circle"
                        d="M30 3
                           A27 27 0 1 0 30 57
                           A27 27 0 1 0 30 3"
                        fill="none"
                        stroke="#730364"
                        stroke-width="3"
                        stroke-linecap="round"
                    />

                    <path
                        class="login-success-check"
                        d="M17 30 L26 39 L44 20"
                        fill="none"
                        stroke="#730364"
                        stroke-width="3.5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    />
                </svg>
            </div>

            <div class="login-success-title">
                Đăng nhập thành công!
            </div>

            <div class="login-success-message">
                Chào mừng bố mẹ quay trở lại!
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
        .login-success-box {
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

        .login-success-icon {
            width: 65px;
            height: 65px;
            margin-bottom: 15px;
        }

        .login-success-icon svg {
            width: 100%;
            height: 100%;
        }

        .login-success-circle {
            stroke-dasharray: 170;
            stroke-dashoffset: 170;
        }

        .login-success-check {
            stroke-dasharray: 40;
            stroke-dashoffset: 40;
        }

        .login-success-title {
            color: #730364;
            font-family: Montserrat, sans-serif;
            font-size: 17px;
            font-weight: 700;
            margin-bottom: 8px;
        }

        .login-success-message {
            color: #730364;
            font-family: Montserrat, sans-serif;
            font-size: 13px;
        }
    `;

    document.head.appendChild(style);
    document.body.appendChild(popup);

    const box = popup.querySelector(".login-success-box");
    const circle = popup.querySelector(".login-success-circle");
    const check = popup.querySelector(".login-success-check");

    // Popup xuất hiện
    popup.animate(
        [
            { opacity: 0 },
            { opacity: 1 }
        ],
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

    // Vẽ vòng tròn ngược chiều kim đồng hồ
    await circle.animate(
        [
            { strokeDashoffset: 170 },
            { strokeDashoffset: 0 }
        ],
        {
            duration: 450,
            easing: "linear",
            fill: "forwards"
        }
    ).finished;

    circle.style.strokeDashoffset = "0";

    // Vẽ tick
    await check.animate(
        [
            { strokeDashoffset: 40 },
            { strokeDashoffset: 0 }
        ],
        {
            duration: 250,
            easing: "ease-out",
            fill: "forwards"
        }
    ).finished;

    check.style.strokeDashoffset = "0";

    // Popup biến mất
    await popup.animate(
        [
            { opacity: 1 },
            { opacity: 0 }
        ],
        {
            duration: 100,
            easing: "ease-in"
        }
    ).finished;

    popup.remove();
    style.remove();
}


// ========================================
// TRANG ĐĂNG NHẬP
// ========================================

export function renderLogin() {
    const app = document.querySelector("#app");

    const parser = new DOMParser();
    const html = parser.parseFromString(loginHTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    // ========================================
    // CHUYỂN SANG TRANG ĐĂNG KÝ
    // ========================================

    const registerLink = app.querySelector(".text-wrapper-8");

    if (registerLink) {
        registerLink.style.cursor = "pointer";

        registerLink.addEventListener("click", async () => {
            if (registerLink.dataset.transitioning === "true") return;

            registerLink.dataset.transitioning = "true";

            try {
                await app.animate(
                    [
                        { opacity: 1, transform: "scale(1)" },
                        { opacity: 0, transform: "scale(0.985)" }
                    ],
                    {
                        duration: 180,
                        easing: "ease-in"
                    }
                ).finished;

                renderRegister();

                app.style.opacity = "0";
                app.style.transform = "scale(0.985)";

                await app.animate(
                    [
                        { opacity: 0, transform: "scale(0.985)" },
                        { opacity: 1, transform: "scale(1)" }
                    ],
                    {
                        duration: 250,
                        easing: "ease-out"
                    }
                ).finished;

                app.style.opacity = "";
                app.style.transform = "";

            } catch (error) {
                console.error("Lỗi chuyển trang đăng ký:", error);
                renderRegister();
                app.style.opacity = "";
                app.style.transform = "";
            }
        });
    }

    // ========================================
    // HIỆN / ẨN MẬT KHẨU
    // ========================================

    const togglePassword = app.querySelector("#togglePassword");
    const passwordInput = app.querySelector(".password-input");

    if (togglePassword && passwordInput) {
        togglePassword.addEventListener("click", () => {
            const isHidden = passwordInput.type === "password";

            passwordInput.type = isHidden ? "text" : "password";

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

            togglePassword.setAttribute(
                "aria-label",
                isHidden ? "Ẩn mật khẩu" : "Hiện mật khẩu"
            );
        });
    }

    // ========================================
    // KẾT NỐI API ĐĂNG NHẬP
    // ========================================

    const loginButton = app.querySelector(".group-3");
    const phoneInput = app.querySelector(".phone-input");
    const passwordInputLogin = app.querySelector(".password-input");

    if (loginButton && phoneInput && passwordInputLogin) {
        loginButton.style.cursor = "pointer";

        loginButton.addEventListener("click", async () => {
            const phoneNumber = phoneInput.value.trim();
            const password = passwordInputLogin.value;

            if (!phoneNumber || !password) {
                alert("Vui lòng nhập số điện thoại và mật khẩu!");
                return;
            }

            if (loginButton.disabled) return;

            loginButton.disabled = true;

            try {
                const response = await fetch(
                    "http://127.0.0.1:8000/auth/login",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            phone_number: phoneNumber,
                            password: password
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    alert(data.detail || "Đăng nhập thất bại!");
                    return;
                }

                // Lưu access token
                localStorage.setItem("access_token", data.access_token);

                // Hiện popup đăng nhập thành công
                await showLoginSuccessPopup();

                // Làm mờ trang đăng nhập
                await app.animate(
                    [
                        { opacity: 1, transform: "scale(1)" },
                        { opacity: 0, transform: "scale(0.985)" }
                    ],
                    {
                        duration: 150,
                        easing: "ease-in"
                    }
                ).finished;

                // ========================================
                // CHUYỂN VÀO TRANG HOME
                // ========================================

                renderHome();
                window.location.hash = "#home";

                // Đặt trạng thái ban đầu cho giao diện mới
                app.style.opacity = "0";
                app.style.transform = "scale(0.985)";

                // Hiệu ứng hiện giao diện mới
                await app.animate(
                    [
                        { opacity: 0, transform: "scale(0.985)" },
                        { opacity: 1, transform: "scale(1)" }
                    ],
                    {
                        duration: 250,
                        easing: "ease-out"
                    }
                ).finished;

                app.style.opacity = "";
                app.style.transform = "";

            } catch (error) {
                console.error("Lỗi đăng nhập:", error);
                alert("Không thể kết nối đến máy chủ. Vui lòng thử lại!");

            } finally {
                loginButton.disabled = false;
            }
        });
    }
}
