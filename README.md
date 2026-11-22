# BabyCare – Hệ thống hỗ trợ chăm sóc trẻ từ 0–3 tuổi

## 1. Giới thiệu

BabyCare là ứng dụng hỗ trợ phụ huynh theo dõi và quản lý quá trình chăm sóc trẻ từ 0 đến 3 tuổi. Hệ thống cung cấp các chức năng quản lý hồ sơ trẻ, theo dõi chỉ số tăng trưởng, quản lý lịch tiêm chủng, hỗ trợ dinh dưỡng và tư vấn sức khỏe bằng AI.

## 2. Công nghệ sử dụng

### Frontend
- HTML, CSS, JavaScript
- Vite 8
- Leaflet

### Backend
- Python
- FastAPI
- SQLAlchemy
- Pydantic Settings
- JWT Authentication
- Google Gemini API

### Database
- SQLite

## 3. Cấu trúc dự án

```text
childcare-app/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── scripts/
│   │   ├── services/
│   │   └── main.py
│   ├── data/
│   ├── scripts/
│   ├── .env.example
│   └── requirements.txt
├── public/
├── src/
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

## 4. Yêu cầu môi trường

- Node.js và npm
- Python
- Git

## 5. Cài đặt và khởi chạy

### Bước 1: Clone repository

```bash
git clone https://github.com/khvannn-design/childcare-app.git
cd childcare-app
```

### Bước 2: Cài đặt Frontend

```bash
npm install
npm run dev
```

Frontend mặc định chạy tại:

`http://localhost:5173`

### Bước 3: Cài đặt Backend

Mở terminal tại thư mục gốc dự án:

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Bước 4: Cấu hình biến môi trường

Tạo file `.env` từ file mẫu:

```powershell
Copy-Item .env.example .env
```

Mở `backend/.env` và cập nhật các giá trị cấu hình, đặc biệt là:

- `SECRET_KEY`: Khóa bí mật dùng cho JWT.
- `GEMINI_API_KEY`: API key của Google Gemini.

Không chia sẻ hoặc đưa file `.env` chứa thông tin bí mật lên GitHub.

### Bước 5: Khởi chạy Backend

Đảm bảo terminal đang ở thư mục `backend` và môi trường ảo đã được kích hoạt:

```powershell
uvicorn app.main:app --reload
```

Backend mặc định chạy tại:

`http://127.0.0.1:8000`

Tài liệu API:

`http://127.0.0.1:8000/docs`

## 6. Cấu hình hệ thống

Backend sử dụng các biến môi trường được khai báo trong `backend/.env`.

Database mặc định sử dụng SQLite:

`sqlite:///./childcare.db`

Các bảng dữ liệu được tạo tự động khi ứng dụng Backend khởi chạy nếu chưa tồn tại.

## 7. Các chức năng chính

- Đăng ký và đăng nhập tài khoản.
- Quản lý hồ sơ và thông tin sức khỏe của trẻ.
- Theo dõi cân nặng, chiều cao và tình trạng tăng trưởng.
- Quản lý lịch tiêm chủng và lịch sử tiêm.
- Quản lý thực đơn và dinh dưỡng.
- Tư vấn, hỗ trợ chăm sóc trẻ bằng AI.

## 8. Repository

GitHub: https://github.com/khvannn-design/childcare-app