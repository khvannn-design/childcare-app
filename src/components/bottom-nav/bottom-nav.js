
import "./bottom-nav.css";


const tabs = [
    {
        id: "ai",
        label: "AI bác sĩ",
        icon: `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                <path d="M13.46,21q-2.29,0-3.91-1.6T7.94,15.5V14.98q-1.9-0.18-3.2-1.6T3.44,10V4.5h3v-1h1v3h-1v-1h-2V10q0,1.65 1.17,2.82T8.44,14t2.83-1.18T12.44,10V5.5h-2v1h-1v-3h1v1h3V10q0,1.96-1.3,3.38t-3.2,1.6V15.5q0,1.88 1.32,3.19T13.46,20t3.19-1.31t1.31-3.19V13.94q-0.7-0.17-1.16-0.74t-0.46-1.32q0-0.88 0.62-1.5t1.5-0.62t1.5,0.62t0.62,1.5q0,0.74-0.46,1.32t-1.16,0.74V15.5q0,2.3-1.6,3.9T13.46,21Zm5.79-8.33q0.33-0.33 0.33-0.79T19.25,11.1t-0.79-0.33T17.67,11.1t-0.33,0.79t0.33,0.79T18.46,13t0.79-0.33Zm-0.79-0.79Z"/>
            </svg>
        `
    },
    {
        id: "vaccination",
        label: "Tiêm chủng",
        icon: `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                <path d="M5.21,10.69q-0.14-0.15-0.14-0.35T5.21,9.98L7.68,7.51L6.3,6.14L5.65,6.79Q5.49,6.96 5.29,6.96T4.94,6.79Q4.78 6.65 4.78 6.45T4.94,6.08l2-1.98Q7.08,3.94 7.29,3.94T7.65,4.1Q7.79,4.24 7.79,4.45T7.65,4.79L6.99,5.46L8.37,6.82l2.47-2.47q0.17-0.17 0.37-0.17t0.35,0.17q0.17,0.15 0.17,0.35T11.56,5.06L11,5.61l6.8,6.8q0.48,0.48 0.48,1.15T17.79,14.7l-0.76,0.76l4.03,4.03H19.64l-3.32-3.32l-0.76,0.76q-0.46,0.46-1.13,0.46t-1.15-0.46l-6.8-6.8L5.92,10.69q-0.17,0.16-0.36,0.16T5.21,10.69ZM7.17,9.45l6.8,6.8q0.19,0.17 0.44,0.17t0.44-0.17l2.23-2.25q0.19-0.17 0.19-0.43t-0.19-0.43l-1.42-1.45l-1.53,1.53q-0.17,0.16-0.36,0.16t-0.33-0.14q-0.17-0.15-0.17-0.35t0.17-0.37l1.53-1.53l-2.1-2.08l-1.53,1.53q-0.15,0.14-0.35,0.14t-0.37-0.14q-0.14-0.17-0.14-0.37t0.14-0.35L12.16,8.2L10.29,6.33L7.17,9.45Zm0,0q0,0 0.12-0.13T7.61,9L9.87,6.75q0.17-0.17 0.3-0.3t0.12-0.13L7.17,9.45Z"/>
            </svg>
        `
    },
    {
        id: "home",
        label: "Trang chủ",
        icon: `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                <path d="M6,19H9.69V13.12h4.62V19H18V10L12,5.46L6,10v9ZM5,20V9.5l7-5.29L19,9.5V20H13.31V14.12H10.69V20H5Zm7-7.77Z"/>
            </svg>
        `
    },
    {
        id: "growth",
        label: "Tăng trưởng và dinh dưỡng",
        icon: `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                <path d="M6.09,18.9q-0.99-1-1.54-2.29T4,13.95q0-1.38 0.53-2.76T6.24,8.64Q7.19,7.69 8.65,7.13t3.17-0.81t3.55-0.28t3.54,0.09q0.12,1.65 0.1,3.48t-0.3,3.55T17.9,16.35t-1.49,2.41q-1.15,1.17-2.49,1.71T11.25,21q-1.41,0-2.79-0.55T6.09,18.9Zm1.68,0.07q0.78,0.52 1.7,0.78T11.25,20q1.16,0 2.3-0.45t2.14-1.5q0.45-0.45 0.91-1.26t0.79-2.13t0.51-3.18q0.17-1.86 0.09-4.44Q16.76,7 15.21,7.03T12.1,7.3T9.18,8.01T6.99,9.31Q5.89,10.42 5.44,11.6T5,13.82q0,1.36 0.54,2.54T6.86,18.2q0.63-1.77 1.94-3.4t3.67-3.03q-1.72,1.5-2.9,3.19T7.78,18.97Zm0,0Zm0,0Z"/>
            </svg>
        `
    },
    {
        id: "profile",
        label: "Profile bé",
        icon: `
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                <path d="M13.72,11.17q-0.28-0.28-0.28-0.67t0.28-0.67t0.67-0.28t0.67,0.28t0.28,0.67t-0.28,0.67t-0.67,0.28t-0.67-0.28Zm-4.77,0Q8.67,10.89 8.67,10.5T8.95,9.83T9.62,9.56t0.67,0.28t0.28,0.67t-0.28,0.67T9.62,11.44T8.95,11.17Zm0.83,4.46Q8.77,15.02 8.15,14h7.69q-0.61,1.02-1.62,1.63T12,16.23t-2.22-0.6Zm-0.9,3.75q-1.45-0.63-2.54-1.71T4.63,15.12T4,12T4.63,8.88T6.34,6.34T8.88,4.63T12,4t3.12,0.63t2.54,1.71t1.71,2.54T20,12t-0.63,3.12t-1.71,2.54t-2.54,1.71T12,20T8.88,19.37Zm8.07-2.42Q19,14.9 19,12T16.95,7.05T12,5q-0.27,0-0.54,0.02T10.94,5.09q-0.07,0.19-0.08,0.32T10.84,5.75q0,0.64 0.46,1.1t1.1.46q0.28 0 0.44-0.08T13.2,7.16q0.17 0 0.28 0.13T13.59,7.6q0 0.34-0.38 0.47T12.4,8.19q-1.01 0-1.73-0.72T9.96,5.75q0-0.11 0-0.21T10,5.3Q7.83,5.94 6.42,7.76T5,12q0,2.9 2.05,4.95T12,19t4.95-2.05ZM12,12Z"/>
            </svg>
        `
    }
];


export function renderBottomNav(
    mountElement = document.body,
    activeTab = "home",
    onNavigate = () => { }
) {
    // Tìm Bottom Nav hiện tại
    let nav = document.querySelector(".bottom-nav");

    // Nếu chưa tồn tại thì mới tạo
    if (!nav) {
        nav = document.createElement("nav");
        nav.className = "bottom-nav";
        nav.setAttribute("aria-label", "Điều hướng chính");

        nav.innerHTML = `
            <div class="bottom-nav__indicator"></div>

            ${tabs.map(tab => `
                <button
                    type="button"
                    class="bottom-nav__item"
                    data-tab="${tab.id}"
                    aria-label="${tab.label}"
                    aria-current="false"
                >
                    <span class="bottom-nav__icon">
                        ${tab.icon}
                    </span>
                </button>
            `).join("")}
        `;

        // Gắn sự kiện chỉ một lần
        nav.addEventListener("click", event => {
            const button = event.target.closest(".bottom-nav__item");

            if (!button) return;

            const tabId = button.dataset.tab;

            // Không làm gì nếu bấm lại tab hiện tại
            if (tabId === nav._activeTab) return;

            // Cập nhật tab active
            nav._activeTab = tabId;
            nav._setActiveTab(tabId);

            // Render trang mới
            nav._onNavigate?.(tabId);

            // Hiệu ứng hiện trang nhẹ nhàng
            const app = document.querySelector("#app");

            if (app) {
                app.getAnimations().forEach(animation => {
                    animation.cancel();
                });

                app.animate(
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
                );
            }
        });

        mountElement.appendChild(nav);
    }

    // Cập nhật callback mỗi lần render trang
    nav._onNavigate = onNavigate;

    // Cập nhật tab active
    function setActiveTab(tabId) {
        const selectedIndex = tabs.findIndex(
            tab => tab.id === tabId
        );

        if (selectedIndex === -1) return;

        nav.querySelectorAll(".bottom-nav__item").forEach(button => {
            const isActive = button.dataset.tab === tabId;

            button.classList.toggle("active", isActive);

            button.setAttribute(
                "aria-current",
                isActive ? "page" : "false"
            );
        });

        nav.style.setProperty("--active-index", selectedIndex);
    }

    // Lưu trạng thái và hàm cập nhật tab
    nav._activeTab = activeTab;
    nav._setActiveTab = setActiveTab;

    // Đưa Bottom Nav về đúng vị trí mount nếu cần
    if (nav.parentElement !== mountElement) {
        mountElement.appendChild(nav);
    }

    setActiveTab(activeTab);

    return {
        element: nav,
        setActiveTab
    };
}

