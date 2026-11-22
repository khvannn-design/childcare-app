
let isTransitioning = false;

// Các vùng nội dung cần chuyển động ở từng bước
const stepContent = {
    ".PAGE-TRANG-KHI": [
        ".p",
        ".group-3",
        ".thng-tin-c-bn"
    ],

    ".PAGE-TRANG-KHI2": [
        ".p",
        ".group-3",
        ".chi-so-the-trang"
    ],

    ".PAGE-TRANG-KHI3": [
        ".p",
        ".group-3",
        ".group-5",
        ".group-6"
    ]
};

// ========================================
// CHUYỂN GIỮA CÁC BƯỚC
// ========================================

export async function transitionStep(renderPage, direction = "forward") {
    const app = document.querySelector("#app");

    if (!app || isTransitioning) return;

    isTransitioning = true;

    const isForward = direction === "forward";

    try {
        // =================================
        // 1. LẤY NỘI DUNG TRANG HIỆN TẠI
        // =================================

        const oldPage = app.querySelector(
            ".PAGE-TRANG-KHI, .PAGE-TRANG-KHI2, .PAGE-TRANG-KHI3"
        );

        const oldSelectors = oldPage
            ? stepContent[`.${oldPage.classList[0]}`] || []
            : [];

        const oldContent = oldSelectors
            .map(selector => oldPage.querySelector(selector))
            .filter(Boolean);

        // Lưu màu hiện tại của thanh process
        const oldProgress = app.querySelector(".group");

        const oldProgressColors = oldProgress
            ? [...oldProgress.children].map(bar =>
                getComputedStyle(bar).backgroundColor
            )
            : [];

        // =================================
        // 2. NỘI DUNG CŨ MỜ DẦN VÀ DỊCH NHẸ
        // =================================

        await Promise.all(
            oldContent.map(element =>
                element.animate(
                    [
                        {
                            opacity: 1,
                            transform: "translateX(0)"
                        },
                        {
                            opacity: 0,
                            transform: `translateX(${isForward ? "-18px" : "18px"})`
                        }
                    ],
                    {
                        duration: 160,
                        easing: "ease-in",
                        fill: "forwards"
                    }
                ).finished
            )
        );

        // =================================
        // 3. RENDER NỘI DUNG BƯỚC MỚI
        // =================================

        renderPage();

        const newPage = app.querySelector(
            ".PAGE-TRANG-KHI, .PAGE-TRANG-KHI2, .PAGE-TRANG-KHI3"
        );

        const newSelectors = newPage
            ? stepContent[`.${newPage.classList[0]}`] || []
            : [];

        const newContent = newSelectors
            .map(selector => newPage.querySelector(selector))
            .filter(Boolean);

        // =================================
        // 4. THANH PROCESS CHUYỂN MÀU
        // =================================

        const newProgress = app.querySelector(".group");

        if (newProgress) {
            const newBars = [...newProgress.children];

            newBars.forEach((bar, index) => {
                const newColor = getComputedStyle(bar).backgroundColor;
                const oldColor = oldProgressColors[index] || newColor;

                bar.animate(
                    [
                        { backgroundColor: oldColor },
                        { backgroundColor: newColor }
                    ],
                    {
                        duration: 350,
                        easing: "ease-in-out"
                    }
                );
            });
        }

        // =================================
        // 5. NỘI DUNG MỚI XUẤT HIỆN
        // =================================

        await Promise.all(
            newContent.map(element =>
                element.animate(
                    [
                        {
                            opacity: 0,
                            transform: `translateX(${isForward ? "18px" : "-18px"})`
                        },
                        {
                            opacity: 1,
                            transform: "translateX(0)"
                        }
                    ],
                    {
                        duration: 250,
                        easing: "ease-out"
                    }
                ).finished
            )
        );

    } catch (error) {
        console.error("Lỗi hiệu ứng chuyển bước:", error);

    } finally {
        isTransitioning = false;
    }
}
