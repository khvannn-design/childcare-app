
import { transitionStep } from "../step-transition.js";
import { renderStep2 } from "../step-2/step-2.js";
import { renderLogin } from "../../auth/login.js";
import step1HTML from "./step-1.html?raw";
import "./step-1.css";

// Lưu thông tin Step 1 khi chuyển sang Step 2
let savedStep1Data = null;

export function renderStep1(isReturning = false) {
    const app = document.querySelector("#app");

    const parser = new DOMParser();
    const html = parser.parseFromString(step1HTML, "text/html");

    app.innerHTML = html.body.innerHTML;

    // =====================================
    // KHÔI PHỤC VÀ KHÓA THÔNG TIN KHI QUAY LẠI
    // =====================================

    if (isReturning && savedStep1Data) {
        const nameInput = app.querySelector(".name-input");
        const birthDateInput = app.querySelector(".birth-date-input");
        const birthDatePicker = app.querySelector("#birthDatePicker");
        const genderDropdown = app.querySelector("#genderDropdown");
        const genderSelected = app.querySelector("#genderSelected");

        const nameGroup = app.querySelector(".group-8");
        const birthDateGroup = app.querySelector(".group-6");

        const calendarButton = app.querySelector("#calendarButton");

        // Khôi phục họ và tên
        nameInput.value = savedStep1Data.fullName;
        nameInput.readOnly = true;

        // Khôi phục ngày sinh
        birthDatePicker.value = savedStep1Data.dateOfBirth;

        const [year, month, day] = savedStep1Data.dateOfBirth.split("-");

        birthDateInput.value = `${day}/${month}/${year}`;
        birthDateInput.readOnly = true;
        birthDateInput.classList.add("has-value");

        // Khôi phục giới tính
        genderSelected.textContent = savedStep1Data.selectedGender;
        genderDropdown.classList.add("has-value");

        // Đánh dấu các ô đã có dữ liệu
        nameGroup.classList.add("is-readonly");
        birthDateGroup.classList.add("is-readonly");
        birthDateGroup.classList.add("has-value");
        genderDropdown.classList.add("is-readonly");

        // Khóa nút mở lịch
        calendarButton.disabled = true;

        // Đổi nút Lưu thành Tiếp tục
        const buttonText = app.querySelector(".text-wrapper-4");

        if (buttonText) {
            buttonText.textContent = "Tiếp tục";
        }
    }

    // Nút Lưu: Kết nối API tạo hồ sơ bé
    const saveButton = app.querySelector(".div-wrapper");

    if (saveButton) {
        saveButton.style.cursor = "pointer";

        saveButton.addEventListener("click", async () => {
            // Nếu đang quay lại từ Step 2 thì chỉ chuyển tiếp,
            // không tạo hồ sơ bé lần thứ hai
            if (isReturning) {
                await transitionStep(renderStep2, "forward");
                return;
            }
            const nameInput = app.querySelector(".name-input");
            const birthDateInput = app.querySelector(".birth-date-input");
            const birthDatePicker = app.querySelector("#birthDatePicker");
            const genderSelected = app.querySelector("#genderSelected");

            const fullName = nameInput.value.trim();
            const dateOfBirth = birthDatePicker.value;
            const selectedGender = genderSelected.textContent.trim();

            // Kiểm tra thông tin
            if (!fullName || !dateOfBirth || selectedGender === "Chọn") {
                alert("Vui lòng nhập đầy đủ thông tin của bé!");
                return;
            }

            // Chuyển giới tính sang định dạng Backend
            const gender = selectedGender === "Nam" ? "male" : "female";

            // Lấy token đăng nhập
            const token = localStorage.getItem("access_token");

            if (!token) {
                alert("Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại!");
                renderLogin();
                return;
            }

            try {
                const response = await fetch(
                    "http://127.0.0.1:8000/children/me",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify({
                            full_name: fullName,
                            gender: gender,
                            date_of_birth: dateOfBirth
                        })
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    console.error(data.detail || "Không thể tạo hồ sơ cho bé!");
                    return;
                }

                // Lưu thông tin Step 1 sau khi API tạo hồ sơ thành công
                savedStep1Data = {
                    fullName,
                    dateOfBirth,
                    selectedGender
                };

                // Chuyển sang Bước 2
                await transitionStep(renderStep2, "forward");

            } catch (error) {
                console.error("Lỗi tạo hồ sơ bé:", error);
                alert("Không thể kết nối đến máy chủ. Vui lòng thử lại!");
            }
        });
    }

    // NÚT THOÁT → TRANG ĐĂNG NHẬP
    const exitButton = [...app.querySelectorAll("*")].find(
        element =>
            element.children.length === 0 &&
            element.textContent.trim() === "Thoát"
    );

    if (exitButton) {
        const clickableElement = exitButton.closest(
            ".frame, .div-wrapper, button, a"
        ) || exitButton;

        clickableElement.style.cursor = "pointer";

        clickableElement.addEventListener("click", () => {
            renderLogin();
        });
    }

    // =====================================
    // LỊCH CHỌN NGÀY SINH TÙY CHỈNH BABYCARE
    // =====================================

    const birthDateInput = app.querySelector(".birth-date-input");
    const birthDatePicker = app.querySelector("#birthDatePicker");
    const calendarButton = app.querySelector("#calendarButton");
    const birthDateGroup = birthDateInput.closest(".group-6");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let currentMonth = today.getMonth();
    let currentYear = today.getFullYear();

    // Tạo giao diện lịch
    const calendarPopup = document.createElement("div");
    calendarPopup.className = "babycare-calendar";
    calendarPopup.innerHTML = `
        <div class="calendar-header">
            <button type="button" class="calendar-prev">‹</button>

            <div class="calendar-heading">
                <select class="calendar-month"></select>
                <select class="calendar-year"></select>
            </div>

            <button type="button" class="calendar-next">›</button>
        </div>

        <div class="calendar-weekdays">
            <span>T2</span>
            <span>T3</span>
            <span>T4</span>
            <span>T5</span>
            <span>T6</span>
            <span>T7</span>
            <span>CN</span>
        </div>

        <div class="calendar-days"></div>
    `;

    app.appendChild(calendarPopup);

    // Các thành phần trong lịch
    const monthSelect = calendarPopup.querySelector(".calendar-month");
    const yearSelect = calendarPopup.querySelector(".calendar-year");
    const daysContainer = calendarPopup.querySelector(".calendar-days");
    const prevButton = calendarPopup.querySelector(".calendar-prev");
    const nextButton = calendarPopup.querySelector(".calendar-next");

    // Tên tháng
    const monthNames = [
        "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4",
        "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8",
        "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"
    ];

    // Tạo danh sách tháng
    monthNames.forEach((month, index) => {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = month;
        monthSelect.appendChild(option);
    });

    // Tạo danh sách năm, từ năm hiện tại về năm 1900
    for (let year = today.getFullYear(); year >= 1900; year--) {
        const option = document.createElement("option");
        option.value = year;
        option.textContent = year;
        yearSelect.appendChild(option);
    }

    // Hiển thị vị trí lịch gần nút ngày sinh
    // Hiển thị lịch phù hợp với màn hình iPhone 14/15 Pro Max
    function positionCalendar() {
        const rect = birthDateGroup.getBoundingClientRect();

        const viewport = window.visualViewport;

        const screenWidth = viewport
            ? viewport.width
            : document.documentElement.clientWidth;

        const screenHeight = viewport
            ? viewport.height
            : document.documentElement.clientHeight;

        const offsetLeft = viewport ? viewport.offsetLeft : 0;
        const offsetTop = viewport ? viewport.offsetTop : 0;

        const padding = 12;
        const gap = 8;

        // Giới hạn chiều rộng popup
        const popupWidth = Math.min(340, screenWidth - padding * 2);

        calendarPopup.style.width = `${popupWidth}px`;
        calendarPopup.style.maxWidth = `${screenWidth - padding * 2}px`;

        // Đo lại kích thước sau khi giới hạn chiều rộng
        const popupHeight = calendarPopup.offsetHeight;

        // Căn giữa popup theo ô ngày sinh
        let left = rect.left + rect.width / 2 - popupWidth / 2;

        // Không để popup tràn màn hình
        left = Math.max(
            offsetLeft + padding,
            Math.min(
                left,
                offsetLeft + screenWidth - popupWidth - padding
            )
        );

        // Ưu tiên mở phía dưới
        let top = rect.bottom + gap;

        // Nếu không đủ chỗ phía dưới thì mở phía trên
        if (
            top + popupHeight >
            offsetTop + screenHeight - padding
        ) {
            top = rect.top - popupHeight - gap;
        }

        // Nếu cả hai phía đều thiếu chỗ
        top = Math.max(
            offsetTop + padding,
            Math.min(
                top,
                offsetTop + screenHeight - popupHeight - padding
            )
        );

        calendarPopup.style.left = `${left}px`;
        calendarPopup.style.top = `${top}px`;
    }

    // Vẽ lịch
    function renderCalendar() {
        monthSelect.value = currentMonth;
        yearSelect.value = currentYear;

        daysContainer.innerHTML = "";

        const firstDay = new Date(currentYear, currentMonth, 1);
        const lastDate = new Date(currentYear, currentMonth + 1, 0).getDate();

        // Chuyển Chủ nhật (0) thành vị trí thứ 7
        const startDay = (firstDay.getDay() + 6) % 7;

        // Ô trống trước ngày đầu tháng
        for (let i = 0; i < startDay; i++) {
            const empty = document.createElement("span");
            empty.className = "calendar-empty";
            daysContainer.appendChild(empty);
        }

        // Các ngày trong tháng
        for (let day = 1; day <= lastDate; day++) {
            const date = new Date(currentYear, currentMonth, day);
            const button = document.createElement("button");

            button.type = "button";
            button.className = "calendar-day";
            button.textContent = day;

            const dateString = [
                currentYear,
                String(currentMonth + 1).padStart(2, "0"),
                String(day).padStart(2, "0")
            ].join("-");

            // Không cho chọn ngày tương lai
            if (date > today) {
                button.disabled = true;
                button.classList.add("disabled");
            }

            // Đánh dấu ngày hiện tại
            if (date.getTime() === today.getTime()) {
                button.classList.add("today");
            }

            // Đánh dấu ngày đã chọn
            if (birthDatePicker.value === dateString) {
                button.classList.add("selected");
            }

            button.addEventListener("click", () => {
                birthDatePicker.value = dateString;

                const [year, month, selectedDay] = dateString.split("-");

                birthDateInput.value =
                    `${selectedDay}/${month}/${year}`;

                birthDateInput.classList.add("has-value");
                birthDateGroup.classList.add("has-value");

                calendarPopup.classList.remove("open");
            });

            daysContainer.appendChild(button);
        }

        // Khóa nút chuyển tháng nếu đã đến tháng hiện tại
        prevButton.disabled =
            currentYear === 1900 && currentMonth === 0;

        nextButton.disabled =
            currentYear === today.getFullYear() &&
            currentMonth === today.getMonth();
    }

    // Mở lịch
    function openBirthDatePicker(event) {
        if (isReturning) return;
        event?.stopPropagation();

        if (birthDatePicker.value) {
            const [year, month] = birthDatePicker.value.split("-");
            currentYear = Number(year);
            currentMonth = Number(month) - 1;
        } else {
            currentMonth = today.getMonth();
            currentYear = today.getFullYear();
        }

        renderCalendar();
        calendarPopup.classList.add("open");
        positionCalendar();
    }

    // Chuyển tháng trước
    prevButton.addEventListener("click", () => {
        currentMonth--;

        if (currentMonth < 0) {
            currentMonth = 11;
            currentYear--;
        }

        renderCalendar();
    });

    // Chuyển tháng sau
    nextButton.addEventListener("click", () => {
        if (
            currentYear === today.getFullYear() &&
            currentMonth === today.getMonth()
        ) {
            return;
        }

        currentMonth++;

        if (currentMonth > 11) {
            currentMonth = 0;
            currentYear++;
        }

        renderCalendar();
    });

    // Chọn tháng
    monthSelect.addEventListener("change", () => {
        currentMonth = Number(monthSelect.value);
        renderCalendar();
    });

    // Chọn năm
    yearSelect.addEventListener("change", () => {
        currentYear = Number(yearSelect.value);
        renderCalendar();
    });

    // Bấm vào ô ngày sinh
    birthDateInput.addEventListener("click", openBirthDatePicker);

    // Bấm vào icon lịch
    calendarButton.addEventListener("click", openBirthDatePicker);

    // Đóng lịch khi bấm bên ngoài
    document.addEventListener("click", (event) => {
        if (
            !calendarPopup.contains(event.target) &&
            !birthDateGroup.contains(event.target)
        ) {
            calendarPopup.classList.remove("open");
        }
    });

    // Cập nhật vị trí nếu màn hình thay đổi
    window.addEventListener("resize", () => {
        if (calendarPopup.classList.contains("open")) {
            positionCalendar();
        }
    });

    // Chức năng dropdown giới tính
    const genderDropdown = app.querySelector("#genderDropdown");
    const genderSelected = app.querySelector("#genderSelected");
    const genderList = app.querySelector("#genderList");
    const genderItems = app.querySelectorAll(".gender-item");

    // Mở hoặc đóng danh sách
    genderDropdown.addEventListener("click", () => {
        if (isReturning) return;

        genderDropdown.parentElement.classList.toggle("open");
    });

    // Chọn giới tính
    genderItems.forEach(item => {
        item.addEventListener("click", (event) => {
            event.stopPropagation();
            if (isReturning) return;

            genderSelected.textContent = item.dataset.value;

            genderItems.forEach(option => {
                option.classList.remove("selected");
            });

            item.classList.add("selected");

            genderDropdown.parentElement.classList.remove("open");
            genderDropdown.classList.add("has-value");
        });
    });

    // Click bên ngoài để đóng danh sách
    document.addEventListener("click", (event) => {
        if (!genderDropdown.parentElement.contains(event.target)) {
            genderDropdown.parentElement.classList.remove("open");
        }
    });

}
