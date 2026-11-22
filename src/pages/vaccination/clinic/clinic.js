
import clinicHTML from "./clinic.html?raw";
import "./clinic.css";

/* ========================================
   CẤU HÌNH
======================================== */

const API_BASE_URL = "http://127.0.0.1:8000";

const LOCATION_STORAGE_KEY = "clinic_saved_address";

let clinicTemplate = null;
let clinicSection = null;

let provinceList = [];
let wardList = [];
let customDropdownOutsideHandler = null;

let currentUserAddress = {
    province_code: "",
    province: "",
    ward_code: "",
    ward: ""
};


/* ========================================
   HÀM HỖ TRỢ
======================================== */

function getRows(result) {
    if (Array.isArray(result)) return result;

    if (Array.isArray(result?.data)) {
        return result.data;
    }

    if (Array.isArray(result?.results)) {
        return result.results;
    }

    return [];
}


function getProvinceCode(item) {
    return String(
        item?.code ??
        item?.province_code ??
        item?.id ??
        ""
    ).trim();
}


function getProvinceName(item) {
    return String(
        item?.name ??
        item?.full_name ??
        item?.province_name ??
        item?.province ??
        ""
    ).trim();
}


function getWardCode(item) {
    return String(
        item?.code ??
        item?.ward_code ??
        item?.id ??
        ""
    ).trim();
}


function getWardName(item) {
    return String(
        item?.name ??
        item?.full_name ??
        item?.ward_name ??
        item?.ward ??
        ""
    ).trim();
}

/* ========================================
   DROPDOWN CUSTOM
======================================== */

function enhanceCustomDropdown(select) {
    if (!select || select.dataset.customized === "true") return;

    const wrapper = document.createElement("div");
    wrapper.className = "custom-select";

    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);

    select.classList.add("custom-select-native");
    select.dataset.customized = "true";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "custom-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");

    const label = document.createElement("span");
    label.className = "custom-select-label";

    const arrow = document.createElement("span");
    arrow.className = "custom-select-arrow";
    arrow.setAttribute("aria-hidden", "true");

    trigger.append(label, arrow);

    const menu = document.createElement("div");
    menu.className = "custom-select-menu";
    menu.setAttribute("role", "listbox");
    menu.hidden = true;

    wrapper.append(trigger, menu);

    trigger.addEventListener("click", () => {
        if (select.disabled) return;

        const isOpening = menu.hidden;

        closeAllCustomDropdowns();

        if (isOpening) {
            wrapper.classList.add("is-open");
            menu.hidden = false;
            trigger.setAttribute("aria-expanded", "true");
        }
    });

    trigger.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeCustomDropdown(wrapper);
        }

        if (
            event.key === "ArrowDown" &&
            menu.hidden &&
            !select.disabled
        ) {
            event.preventDefault();
            trigger.click();
        }
    });

    refreshCustomDropdown(select);
}


function refreshCustomDropdown(select) {
    if (!select) return;

    const wrapper = select.closest(".custom-select");

    if (!wrapper) return;

    const trigger = wrapper.querySelector(
        ".custom-select-trigger"
    );

    const label = wrapper.querySelector(
        ".custom-select-label"
    );

    const menu = wrapper.querySelector(
        ".custom-select-menu"
    );

    if (!trigger || !label || !menu) return;

    const selectedOption = select.options[select.selectedIndex];

    label.textContent =
        selectedOption?.textContent || "Vui lòng lựa chọn";

    trigger.disabled = select.disabled;

    wrapper.classList.toggle(
        "is-disabled",
        select.disabled
    );

    menu.innerHTML = "";

    Array.from(select.options).forEach(option => {
        // Không hiển thị dòng placeholder trong danh sách
        if (!option.value || option.disabled) return;

        const item = document.createElement("button");

        item.type = "button";
        item.className = "custom-select-option";
        item.setAttribute("role", "option");
        item.textContent = option.textContent;

        const isSelected = option.value === select.value;

        item.classList.toggle("is-selected", isSelected);
        item.setAttribute(
            "aria-selected",
            String(isSelected)
        );

        item.addEventListener("click", () => {
            select.value = option.value;

            refreshCustomDropdown(select);
            closeCustomDropdown(wrapper);

            // Kích hoạt lại sự kiện change của select gốc
            select.dispatchEvent(
                new Event("change", { bubbles: true })
            );
        });

        menu.appendChild(item);
    });

    if (menu.hidden) {
        wrapper.classList.remove("is-open");
        trigger.setAttribute("aria-expanded", "false");
    }
}


function closeCustomDropdown(wrapper) {
    if (!wrapper) return;

    const menu = wrapper.querySelector(
        ".custom-select-menu"
    );

    const trigger = wrapper.querySelector(
        ".custom-select-trigger"
    );

    if (menu) menu.hidden = true;

    if (trigger) {
        trigger.setAttribute("aria-expanded", "false");
    }

    wrapper.classList.remove("is-open");
}


function closeAllCustomDropdowns() {
    document.querySelectorAll(
        ".custom-select.is-open"
    ).forEach(closeCustomDropdown);
}


function initializeCustomDropdowns(page) {
    const provinceSelect = page.querySelector(
        "#clinic-province"
    );

    const wardSelect = page.querySelector(
        "#clinic-ward"
    );

    enhanceCustomDropdown(provinceSelect);
    enhanceCustomDropdown(wardSelect);

    if (customDropdownOutsideHandler) {
        document.removeEventListener(
            "click",
            customDropdownOutsideHandler
        );
    }

    customDropdownOutsideHandler = event => {
        if (!event.target.closest(".custom-select")) {
            closeAllCustomDropdowns();
        }
    };

    document.addEventListener(
        "click",
        customDropdownOutsideHandler
    );

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeAllCustomDropdowns();
        }
    });
}

/* ========================================
   GỌI BACKEND
======================================== */

async function fetchAPI(url) {
    console.log("Đang gọi API:", url);

    const response = await fetch(url);

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("Backend trả về dữ liệu không hợp lệ.");
    }

    if (!response.ok) {
        throw new Error(
            data.detail ||
            data.message ||
            `HTTP ${response.status}`
        );
    }

    return data;
}


/* ========================================
   LƯU KHU VỰC ĐÃ CHỌN
======================================== */

function saveAddress() {
    try {
        localStorage.setItem(
            LOCATION_STORAGE_KEY,
            JSON.stringify(currentUserAddress)
        );

        console.log("Đã lưu khu vực:", currentUserAddress);

    } catch (error) {
        console.error("Không thể lưu khu vực:", error);
    }
}


function loadSavedAddress() {
    try {
        const saved = localStorage.getItem(
            LOCATION_STORAGE_KEY
        );

        if (!saved) return null;

        const data = JSON.parse(saved);

        return {
            province_code: String(data.province_code || ""),
            province: String(data.province || ""),
            ward_code: String(data.ward_code || ""),
            ward: String(data.ward || "")
        };

    } catch (error) {
        console.error("Lỗi đọc khu vực đã lưu:", error);
        return null;
    }
}


/* ========================================
   HIỂN THỊ THÔNG BÁO
======================================== */

function renderListMessage(message) {
    if (!clinicSection) return;

    clinicSection.querySelectorAll(
        ".th-thng-tin, .clinic-list-message"
    ).forEach(element => element.remove());

    const empty = document.createElement("p");

    empty.className = "clinic-list-message";
    empty.textContent = message;

    clinicSection.appendChild(empty);
}


/* ========================================
   TÌM TỈNH / PHƯỜNG THEO MÃ
======================================== */

function findProvince(code) {
    return provinceList.find(
        item => getProvinceCode(item) === String(code)
    );
}


function findWard(code) {
    return wardList.find(
        item => getWardCode(item) === String(code)
    );
}


/* ========================================
   NẠP DANH SÁCH TỈNH / THÀNH PHỐ
======================================== */

async function loadProvinces() {
    const select = document.querySelector("#clinic-province");

    if (!select) return;

    select.disabled = true;

    select.innerHTML = `
        <option value="">Đang tải tỉnh/thành phố...</option>
    `;

    try {
        const result = await fetchAPI(
            `${API_BASE_URL}/administrative/provinces`
        );

        provinceList = getRows(result);

        provinceList.sort((a, b) =>
            getProvinceName(a).localeCompare(
                getProvinceName(b),
                "vi"
            )
        );

        select.innerHTML = `
            <option value="">Chọn tỉnh/thành phố</option>
        `;

        provinceList.forEach(province => {
            const code = getProvinceCode(province);
            const name = getProvinceName(province);

            if (!code || !name) return;

            const option = document.createElement("option");

            option.value = code;
            option.textContent = name;

            select.appendChild(option);
        });

        select.disabled = false;
        refreshCustomDropdown(select);

        console.log(
            `Đã tải ${provinceList.length} tỉnh/thành phố`
        );

    } catch (error) {
        console.error("Lỗi tải tỉnh/thành phố:", error);

        select.innerHTML = `
            <option value="">Không tải được dữ liệu</option>
        `;

        select.disabled = true;

        renderListMessage(
            "Không thể tải danh sách tỉnh/thành phố. Vui lòng kiểm tra backend."
        );
    }
}


/* ========================================
   NẠP PHƯỜNG / XÃ THEO TỈNH
======================================== */

async function loadWards(provinceCode, selectedWardCode = "") {
    const select = document.querySelector("#clinic-ward");

    if (!select) return;

    select.disabled = true;
    wardList = [];

    if (!provinceCode) {
        select.innerHTML = `
            <option value="">Chọn phường/xã</option>
        `;

        return;
    }

    select.innerHTML = `
        <option value="">Đang tải phường/xã...</option>
    `;

    try {
        const params = new URLSearchParams({
            province_code: String(provinceCode)
        });

        const result = await fetchAPI(
            `${API_BASE_URL}/administrative/wards?${params.toString()}`
        );

        wardList = getRows(result);

        wardList.sort((a, b) =>
            getWardName(a).localeCompare(
                getWardName(b),
                "vi"
            )
        );

        select.innerHTML = `
            <option value="">Chọn phường/xã</option>
        `;

        wardList.forEach(ward => {
            const code = getWardCode(ward);
            const name = getWardName(ward);

            if (!code || !name) return;

            const option = document.createElement("option");

            option.value = code;
            option.textContent = name;

            select.appendChild(option);
        });

        select.disabled = false;

        if (
            selectedWardCode &&
            wardList.some(
                ward => getWardCode(ward) === String(selectedWardCode)
            )
        ) {
            select.value = String(selectedWardCode);
        }

        refreshCustomDropdown(select);

        console.log(
            `Đã tải ${wardList.length} phường/xã thuộc tỉnh ${provinceCode}`
        );

    } catch (error) {
        console.error("Lỗi tải phường/xã:", error);

        select.innerHTML = `
            <option value="">Không tải được phường/xã</option>
        `;

        select.disabled = true;
        refreshCustomDropdown(select);
    }
}


/* ========================================
   CẬP NHẬT KHU VỰC ĐANG CHỌN
======================================== */

function updateCurrentAddress() {
    const provinceSelect = document.querySelector(
        "#clinic-province"
    );

    const wardSelect = document.querySelector(
        "#clinic-ward"
    );

    const province = findProvince(
        provinceSelect?.value || ""
    );

    const ward = findWard(
        wardSelect?.value || ""
    );

    currentUserAddress = {
        province_code: province ? getProvinceCode(province) : "",
        province: province ? getProvinceName(province) : "",
        ward_code: ward ? getWardCode(ward) : "",
        ward: ward ? getWardName(ward) : ""
    };

    saveAddress();
}


/* ========================================
   KHÔI PHỤC KHU VỰC ĐÃ LƯU
======================================== */

async function restoreSavedAddress() {
    const saved = loadSavedAddress();

    if (!saved || !saved.province_code) {
        currentUserAddress = {
            province_code: "",
            province: "",
            ward_code: "",
            ward: ""
        };

        renderListMessage(
            "Vui lòng chọn tỉnh/thành phố và phường/xã để xem danh sách cơ sở tiêm."
        );

        return;
    }

    const provinceSelect = document.querySelector(
        "#clinic-province"
    );

    const provinceExists = provinceList.some(
        item => getProvinceCode(item) === saved.province_code
    );

    if (!provinceExists) {
        renderListMessage(
            "Khu vực đã lưu không còn trong dữ liệu hành chính. Vui lòng chọn lại."
        );

        return;
    }

    provinceSelect.value = saved.province_code;
    refreshCustomDropdown(provinceSelect);

    await loadWards(
        saved.province_code,
        saved.ward_code
    );

    const wardSelect = document.querySelector(
        "#clinic-ward"
    );

    if (wardSelect.value) {
        updateCurrentAddress();

        await renderNearestFacilities(
            currentUserAddress.ward,
            currentUserAddress.province
        );

    } else {
        currentUserAddress = {
            province_code: saved.province_code,
            province: getProvinceName(
                findProvince(saved.province_code)
            ),
            ward_code: "",
            ward: ""
        };

        saveAddress();

        renderListMessage(
            "Vui lòng chọn phường/xã để xem danh sách cơ sở tiêm."
        );
    }
}


/* ========================================
   KHI THAY ĐỔI TỈNH / THÀNH PHỐ
======================================== */

async function handleProvinceChange() {
    const provinceSelect = document.querySelector(
        "#clinic-province"
    );

    const selectedProvince = findProvince(
        provinceSelect?.value || ""
    );

    const wardSelect = document.querySelector(
        "#clinic-ward"
    );

    wardList = [];

    wardSelect.innerHTML = `
        <option value="">Chọn phường/xã</option>
    `;

    wardSelect.disabled = true;
    refreshCustomDropdown(wardSelect);

    if (!selectedProvince) {
        currentUserAddress = {
            province_code: "",
            province: "",
            ward_code: "",
            ward: ""
        };

        saveAddress();

        renderListMessage(
            "Vui lòng chọn tỉnh/thành phố và phường/xã."
        );

        return;
    }

    // Lưu tỉnh/thành phố mới
    currentUserAddress = {
        province_code: getProvinceCode(selectedProvince),
        province: getProvinceName(selectedProvince),
        ward_code: "",
        ward: ""
    };

    saveAddress();

    renderListMessage(
        "Đang tải danh sách phường/xã..."
    );

    await loadWards(
        currentUserAddress.province_code
    );

    renderListMessage(
        "Tiếp tục chọn phường/xã để xem danh sách cơ sở tiêm."
    );
}


/* ========================================
   KHI THAY ĐỔI PHƯỜNG / XÃ
======================================== */

async function handleWardChange() {
    updateCurrentAddress();

    if (
        !currentUserAddress.province ||
        !currentUserAddress.ward
    ) {
        renderListMessage(
            "Vui lòng chọn đầy đủ tỉnh/thành phố và phường/xã."
        );

        return;
    }

    await renderNearestFacilities(
        currentUserAddress.ward,
        currentUserAddress.province
    );
}


/* ========================================
   LỌC CƠ SỞ THEO KHU VỰC
======================================== */

async function renderNearestFacilities(ward, province) {
    if (!clinicSection || !clinicTemplate) return;

    if (!ward || !province) {
        renderListMessage(
            "Vui lòng chọn đầy đủ tỉnh/thành phố và phường/xã."
        );
        return;
    }

    renderListMessage(
        `Đang tìm cơ sở tiêm tại ${ward}, ${province}...`
    );

    try {
        const params = new URLSearchParams({
            ward,
            province
        });

        const result = await fetchAPI(
            `${API_BASE_URL}/clinics/nearby?${params.toString()}`
        );

        const facilities = getRows(result);

        // Không có cơ sở trong phường/xã đã chọn
        if (!facilities || facilities.length === 0) {
            renderListMessage(
                `Không có cơ sở tiêm trong khu vực ${ward}, ${province}.`
            );
            return;
        }

        // Có cơ sở thì hiển thị danh sách
        renderFacilityList(facilities);

        console.log("Khu vực lọc:", {
            ward,
            province
        });

        console.log("Cấp độ tìm kiếm:", result.search_level);
        console.log("Số cơ sở tìm được:", facilities.length);
        console.log("Danh sách cơ sở:", facilities);

    } catch (error) {
        console.error("Lỗi lọc cơ sở tiêm:", error);

        renderListMessage(
            "Không thể tải danh sách cơ sở tiêm. Vui lòng kiểm tra kết nối backend."
        );
    }
}

/* ========================================
   TẠO THẺ CƠ SỞ
======================================== */

function createFacilityCard(template, facility) {
    const card = template.cloneNode(true);

    card.dataset.facilityId = facility.id ?? "";

    const title = card.querySelector(".text-wrapper");

    const infoRows = card.querySelectorAll(
        ".dng-thng-tin"
    );

    const addressElement =
        infoRows[0]?.querySelector(".gi-tr");

    const hoursElement =
        infoRows[1]?.querySelector(".gi-tr");

    const phoneElement =
        infoRows[2]?.querySelector(".gi-tr");

    const phoneRow = infoRows[2];

    const fullAddress = [
        facility.street_address,
        facility.ward,
        facility.province
    ].filter(Boolean).join(", ");

    if (title) {
        title.textContent =
            facility.name || "Cơ sở tiêm chủng";
    }

    if (addressElement) {
        addressElement.textContent =
            fullAddress || "Chưa cập nhật địa chỉ";
    }

    if (hoursElement) {
        hoursElement.textContent =
            facility.opening_hours || "Chưa cập nhật";
    }

    if (phoneElement) {
        phoneElement.textContent =
            facility.hotline || "Chưa cập nhật";

        if (facility.hotline) {
            phoneElement.href =
                `tel:${String(facility.hotline).replace(/[^\d+]/g, "")}`;
        } else {
            phoneElement.removeAttribute("href");
        }
    }

    if (phoneRow) {
        phoneRow.style.display = facility.hotline ? "" : "none";
    }

    const detailButton = card.querySelector(
        ".xem-chi-tit"
    );

    if (detailButton) {
        detailButton.addEventListener("click", () => {
            const query = [
                facility.name,
                fullAddress,
                "Việt Nam"
            ].filter(Boolean).join(", ");

            const url =
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

            window.open(url, "_blank", "noopener");
        });
    }

    return card;
}


/* ========================================
   HIỂN THỊ DANH SÁCH CƠ SỞ
======================================== */

function renderFacilityList(facilities, message = "") {
    if (!clinicSection || !clinicTemplate) return;

    clinicSection.querySelectorAll(
        ".th-thng-tin, .clinic-list-message"
    ).forEach(element => element.remove());

    if (!facilities || !facilities.length) {
        renderListMessage(
            message || "Không có dữ liệu cơ sở tiêm."
        );

        return;
    }

    facilities.forEach(facility => {
        const card = createFacilityCard(
            clinicTemplate,
            facility
        );

        clinicSection.appendChild(card);
    });
}


/* ========================================
   TÌM KIẾM CƠ SỞ
======================================== */

async function searchFacilities(keyword) {
    const value = String(keyword || "").trim();

    // Nếu xóa từ khóa, quay lại danh sách theo khu vực
    if (!value) {
        if (
            currentUserAddress.ward &&
            currentUserAddress.province
        ) {
            await renderNearestFacilities(
                currentUserAddress.ward,
                currentUserAddress.province
            );
        } else {
            renderListMessage(
                "Vui lòng chọn tỉnh/thành phố và phường/xã để xem cơ sở tiêm."
            );
        }

        return;
    }

    renderListMessage("Đang tìm kiếm cơ sở tiêm...");

    try {
        const params = new URLSearchParams({
            q: value
        });

        const result = await fetchAPI(
            `${API_BASE_URL}/clinics/search?${params.toString()}`
        );

        const facilities = getRows(result);

        renderFacilityList(
            facilities,
            `Không tìm thấy cơ sở phù hợp với "${value}".`
        );

        console.log("Từ khóa tìm kiếm:", value);
        console.log("Kết quả tìm kiếm:", facilities);

    } catch (error) {
        console.error("Lỗi tìm kiếm:", error);

        renderListMessage(
            "Không thể tìm kiếm cơ sở. Vui lòng kiểm tra backend."
        );
    }
}


/* ========================================
   KHỞI TẠO SỰ KIỆN CHỌN KHU VỰC
======================================== */

function initializeAddressEvents() {
    const provinceSelect = document.querySelector(
        "#clinic-province"
    );

    const wardSelect = document.querySelector(
        "#clinic-ward"
    );

    provinceSelect?.addEventListener(
        "change",
        handleProvinceChange
    );

    wardSelect?.addEventListener(
        "change",
        handleWardChange
    );
}


/* ========================================
   KHỞI TẠO SỰ KIỆN TÌM KIẾM
======================================== */

function initializeSearchEvents() {
    const searchForm = document.querySelector(".tm-kim");

    const searchInput = document.querySelector(".n-i-dung");

    if (!searchInput) return;

    searchForm?.addEventListener("submit", event => {
        event.preventDefault();

        searchFacilities(searchInput.value);
    });

    searchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();

            searchFacilities(searchInput.value);
        }
    });

    searchInput.addEventListener("search", () => {
        if (!searchInput.value.trim()) {
            searchFacilities("");
        }
    });
}


/* ========================================
   NÚT QUAY LẠI
======================================== */

function initializeBackButton(page) {
    page.querySelector(".quay-li")?.addEventListener(
        "click",
        async () => {
            const { renderVaccineBoard } = await import(
                "../vaccine-board/vaccine-board.js"
            );

            renderVaccineBoard();

            window.location.hash = "#vaccine-board";
        }
    );
}


/* ========================================
   KHỞI TẠO TRANG CƠ SỞ TIÊM
======================================== */

export async function renderClinic() {
    const app = document.querySelector("#app");

    if (!app) {
        console.error("Không tìm thấy #app.");
        return;
    }

    app.innerHTML = clinicHTML;

    const page = app.querySelector(
        ".TRANG-c-s-TIM"
    );

    if (!page) {
        console.error("Không tìm thấy trang cơ sở tiêm.");
        return;
    }

    const provinceSelect = page.querySelector(
        "#clinic-province"
    );

    const wardSelect = page.querySelector(
        "#clinic-ward"
    );

    const searchInput = page.querySelector(
        ".n-i-dung"
    );

    clinicSection = page.querySelector(
        'section[aria-labelledby="facility-list-title"]'
    );

    // Chỉ kiểm tra những thành phần còn tồn tại trong HTML mới
    if (
        !provinceSelect ||
        !wardSelect ||
        !searchInput ||
        !clinicSection
    ) {
        console.error(
            "Thiếu thành phần HTML. Kiểm tra ID của hai dropdown, ô tìm kiếm và danh sách cơ sở."
        );

        return;
    }

    // Lấy thẻ mẫu cơ sở
    const templates = clinicSection.querySelectorAll(
        ".th-thng-tin"
    );

    if (!templates.length) {
        console.error("Không tìm thấy thẻ mẫu cơ sở tiêm.");
        return;
    }

    clinicTemplate = templates[0].cloneNode(true);

    // Xóa thẻ mẫu khỏi giao diện
    templates.forEach(template => template.remove());

    // Khởi tạo dropdown custom
    initializeCustomDropdowns(page);

    // Gắn sự kiện
    initializeAddressEvents();
    initializeSearchEvents();
    initializeBackButton(page);

    // Nạp danh sách tỉnh/thành phố
    await loadProvinces();

    // Khôi phục khu vực đã chọn trước đó
    await restoreSavedAddress();

    console.log("Trang cơ sở tiêm đã khởi tạo thành công.");
}
