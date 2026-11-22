import dishHTML from "./dish.html?raw";
import "./dish.css";

const API_BASE_URL = "http://127.0.0.1:8000";

// ========================================
// HÀM GỌI API
// ========================================

async function apiRequest(endpoint) {
    const token = localStorage.getItem("access_token");

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json",
        },
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(result.detail || "Không thể tải dữ liệu món ăn.");
    }

    return result;
}

// ========================================
// HÀM TẠO PHẦN TỬ HTML AN TOÀN
// ========================================

function createElement(tag, className, content = "") {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    element.textContent = content;

    return element;
}

// ========================================
// HIỂN THỊ NGUYÊN LIỆU
// ========================================

function renderIngredients(page, ingredients) {
    const list = page.querySelector(".danh-sch-nguyn-liu");

    if (!list) return;

    list.replaceChildren();

    ingredients.forEach((item) => {
        const li = createElement("li", "nguyn-liu-v-lng");

        const name = createElement(
            "span",
            "t-n-nguy-n-li-u",
            item.ingredient_name || ""
        );

        const quantity = [
            item.quantity,
            item.unit
        ].filter(Boolean).join(" ");

        const amount = createElement(
            "span",
            "l-ng-tham-kh-o",
            quantity
        );

        li.append(name, amount);
        list.appendChild(li);
    });
}

// ========================================
// HIỂN THỊ CÁC BƯỚC CHẾ BIẾN
// ========================================

function renderSteps(page, steps) {
    const section = page.querySelector(".cch-ch-bin");
    const list = section?.querySelector("ol");
    const heading = section?.querySelector("#preparation-title");

    if (!list) return;

    list.replaceChildren();

    if (heading) {
        heading.textContent = `${steps.length} bước chế biến`;
    }

    steps.forEach((item, index) => {
        const li = createElement("li", "bc-ch-bin");

        const numberWrapper = createElement("div", "s-bc");
        numberWrapper.setAttribute("aria-hidden", "true");

        const number = createElement(
            "span",
            "b-c",
            item.step_number ?? index + 1
        );

        numberWrapper.appendChild(number);

        const content = createElement("div", "hng-dn");

        const title = createElement(
            "h3",
            "t-n-b-c",
            item.step_title || `Bước ${index + 1}`
        );

        const description = createElement(
            "p",
            "n-i-dung-2",
            item.step_description || ""
        );

        content.append(title, description);
        li.append(numberWrapper, content);

        list.appendChild(li);
    });
}

// ========================================
// HIỂN THỊ THÔNG TIN DINH DƯỠNG
// ========================================

function renderNutrition(page, nutrition) {
    const container = page.querySelector(".nhm-dinh-dng");

    if (!container) return;

    container.replaceChildren();

    nutrition.forEach((item) => {
        const section = createElement("section", "nhm-cht");

        const titleWrapper = createElement("div", "tn-nhm-cht");

        const title = createElement(
            "h3",
            "nh-m-ch-t",
            item.nutrient_name || ""
        );

        const description = createElement(
            "p",
            "n-i-dung",
            item.nutrient_benefit || ""
        );

        titleWrapper.appendChild(title);
        section.append(titleWrapper, description);

        container.appendChild(section);
    });
}

// ========================================
// HIỂN THỊ THÔNG TIN DỊ ỨNG
// ========================================

function renderAllergens(page, allergens) {
    const container = page.querySelector(".lu-d-ng-v-an-ton");

    if (!container) return;

    // Không có dữ liệu dị ứng thì ẩn khu vực này
    if (!allergens.length) {
        container.hidden = true;
        return;
    }

    container.hidden = false;

    // Giữ lại tiêu đề và biểu tượng
    const titleWrapper = container.querySelector(".tiu-mc");

    container.replaceChildren();

    if (titleWrapper) {
        container.appendChild(titleWrapper);
    }

    const ingredientNames = [
        ...new Set(
            allergens
                .map(item => item.ingredient_name)
                .filter(Boolean)
        )
    ];

    const allergenNames = [
        ...new Set(
            allergens
                .map(item => item.allergen_name)
                .filter(Boolean)
        )
    ];

    const avoidTargets = [
        ...new Set(
            allergens
                .map(item => item.avoid_target)
                .filter(Boolean)
        )
    ];

    const parentAdvices = [
        ...new Set(
            allergens
                .map(item => item.parent_advice)
                .filter(Boolean)
        )
    ];

    const sections = [
        {
            title: "Thành phần gây dị ứng",
            content: [
                ingredientNames.join(", "),
                allergenNames.length
                    ? `(${allergenNames.join(", ")})`
                    : ""
            ].filter(Boolean).join(" "),
        },
        {
            title: "Đối tượng cần tránh",
            content: avoidTargets.join("\n"),
        },
        {
            title: "Khuyên dùng cho bố mẹ",
            content: parentAdvices
                .join("\n")
                .replace(/(\s*)(\d+\.)\s*/g, "\n$2 ")
                .trim(),
        },
    ];

    sections.forEach((item) => {
        if (!item.content) return;

        const section = createElement("section", "div-2");

        const heading = createElement(
            "h3",
            "text-wrapper-2",
            item.title
        );

        const paragraph = createElement(
            "p",
            "n-i-dung-2",
            item.content
        );

        paragraph.style.whiteSpace = "pre-line";

        section.append(heading, paragraph);
        container.appendChild(section);
    });
}

// ========================================
// HIỂN THỊ CHI TIẾT MÓN ĂN
// ========================================

function renderMealData(page, data) {
    const meal = data.meal;

    // Tên món ăn
    const mealTitle = page.querySelector("#meal-title");

    if (mealTitle) {
        mealTitle.textContent = meal.dish_name || "";
    }

    const dishImage = page.querySelector("#dish-image");

    if (dishImage && data.meal?.dish_image) {
        dishImage.src = data.meal.dish_image;
        dishImage.alt = selectedMeal?.dish_name || "Hình ảnh món ăn";
        dishImage.hidden = false;
    }

    // Tiêu đề bữa ăn
    const headerTitle = page.querySelector(".t-n-m-n-h-nh");

    if (headerTitle) {
        headerTitle.textContent = meal.meal_type
            ? `Chi tiết ${meal.meal_type.toLowerCase()}`
            : "Chi tiết món ăn";
    }

    const serving = page.querySelector(".l-ng-m-n-ch-nh");
    if (serving) {
        serving.textContent = (data.meal.serving_size || "")
            .split(";")
            .map(item => `- ${item.trim()}`)
            .filter(item => item !== "- ")
            .join("\n");

        serving.style.whiteSpace = "pre-line";
    }

    // Nguyên liệu
    renderIngredients(page, data.ingredients || []);

    // Các bước chế biến
    renderSteps(page, data.steps || []);

    // Dinh dưỡng
    renderNutrition(page, data.nutrition || []);

    // Dị ứng
    renderAllergens(page, data.allergens || []);
}

// ========================================
// RENDER TRANG CHI TIẾT
// ========================================

export function renderMealDetail() {
    const app = document.querySelector("#app");

    if (!app) {
        console.error("Không tìm thấy #app");
        return;
    }

    // Lấy món ăn được chọn từ trang Growth
    let selectedMeal = null;

    try {
        selectedMeal = JSON.parse(
            sessionStorage.getItem("selected_meal_detail")
        );
    } catch (error) {
        console.error("Không đọc được thông tin món ăn:", error);
    }

    // Hiển thị giao diện
    app.innerHTML = dishHTML;

    // Luôn đưa trang chi tiết về đầu trang
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    const page = app.querySelector(".chi-tit-ba-tra");

    if (!page) return;

    const backButton = page.querySelector(".quay-li");

    backButton?.addEventListener("click", async () => {
        const previousPage = sessionStorage.getItem("dish_previous_page") || "growth";

        if (previousPage === "home") {
            window.location.hash = "#home";

            const { renderHome } = await import("../../home/home.js");
            renderHome();

            return;
        }

        window.location.hash = "#growth";

        const { renderGrowth } = await import("../growth-board/growth.js");

        renderGrowth();

        // Khôi phục vị trí cuộn trước đó
        const savedPosition = Number(
            sessionStorage.getItem("growth_scroll_position") || 0
        );

        requestAnimationFrame(() => {
            window.scrollTo({
                top: savedPosition,
                left: 0,
                behavior: "instant"
            });
        });
    });

    // Kiểm tra menu_id
    if (!selectedMeal?.menu_id) {
        console.error("Không tìm thấy menu_id của món ăn.");
        return;
    }

    // Gọi API lấy chi tiết món ăn
    apiRequest(
        `/meals/${encodeURIComponent(selectedMeal.menu_id)}/detail`
    )
        .then((result) => {
            renderMealData(page, result.data);
        })
        .catch((error) => {
            console.error("Lỗi tải chi tiết món ăn:", error);
        });
}