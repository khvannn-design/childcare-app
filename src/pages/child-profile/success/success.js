
import successHTML from "./success.html?raw";
import "./success.css";

import { renderHome } from "../../home/home.js";

export function renderSuccess() {
    const app = document.querySelector("#app");

    if (!app) return;

    app.innerHTML = successHTML;

    const successPage = app.querySelector(".PAGE-PROFILE1");

    if (!successPage) return;

    let hasNavigated = false;

    function goToHome(event) {
        if (event.animationName !== "drawCheck") return;
        if (hasNavigated) return;

        hasNavigated = true;

        // Chỉ làm mờ trang hoàn tất hồ sơ
        successPage.classList.add("success-exit");

        setTimeout(() => {
            // Chuyển đến trang Home
            renderHome();
            window.location.hash = "#home";

            const homePage = app.firstElementChild;

            if (!homePage) return;

            // Hiệu ứng xuất hiện trang Home
            homePage.classList.add("profile-enter");

            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    homePage.classList.add("profile-enter-active");
                });
            });

            // Xóa class sau khi hiệu ứng kết thúc
            homePage.addEventListener("transitionend", function cleanup(e) {
                if (e.target !== homePage || e.propertyName !== "opacity") return;

                homePage.classList.remove(
                    "profile-enter",
                    "profile-enter-active"
                );
            });

        }, 350);
    }

    successPage.addEventListener("animationend", goToHome);
}
