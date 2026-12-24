# Hướng dẫn đưa CaloViệt lên Online 24/7 & CH Play

Toàn bộ dự án đã được gộp gọn thành **1 server Node duy nhất**:
- `/` — App người dùng (hỗ trợ cài PWA lên màn hình chính điện thoại)
- `/admin` — Visual CMS (chỉnh màu, chữ, nút bấm, món ăn & đẩy thẳng lên App)
- `/api/*` — API đồng bộ cấu hình, tự học món mới & Shared AI Proxy miễn phí

---

## 1. Đưa lên Cloud chạy 24/7 miễn phí (Render.com)

1. Tạo một repository mới trên [GitHub](https://github.com/new) (ví dụ `caloviet-app`).
2. Đẩy mã nguồn từ thư mục dự án lên GitHub:
   ```bash
   git init
   git add .
   git commit -m "Deploy CaloViet production"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/caloviet-app.git
   git push -u origin main
   ```
3. Đăng nhập [Render.com](https://render.com) bằng GitHub → chọn **New +** → **Blueprint** → chọn repo `caloviet-app`. Render sẽ tự đọc file `render.yaml`.
4. Điền các biến môi trường (tùy chọn):
   - `ADMIN_PASSWORD`: đặt mật khẩu bảo vệ trang `/admin` (ví dụ `CaloViet@2026`).
   - `GEMINI_API_KEY`: dán 1 key miễn phí từ `aistudio.google.com/apikey` để bật **Gemini 4 Hydrogen** dùng chung cho toàn bộ người dùng.
   - `OPENROUTER_API_KEY`: key dự phòng miễn phí (tùy chọn).
5. Bấm **Apply** → sau ~2–3 phút bạn nhận link cố định dạng `https://caloviet.onrender.com` (chạy 24/7 kể cả khi tắt máy tính).

> **Dùng Docker / Railway / VPS riêng:** chỉ cần chạy `docker build -t caloviet . && docker run -p 4000:4000 -e ADMIN_PASSWORD=... -e GEMINI_API_KEY=... caloviet`. Nếu muốn giữ lâu dài các chỉnh sửa CMS qua mỗi lần deploy, gắn thêm ổ lưu trữ (Persistent Disk) vào biến `CONFIG_DIR`.

---

## 2. Cài như App thật lên điện thoại (PWA — miễn phí ngay)
- **iPhone (Safari)**: mở link HTTPS → bấm nút **Chia sẻ (Share)** → **Thêm vào MH chính (Add to Home Screen)**.
- **Android (Chrome)**: mở link HTTPS → bấm menu `⋮` → **Cài đặt ứng dụng / Thêm vào màn hình chính**.

---

## 3. Đưa lên Google Play (CH Play) trước iOS App Store
Hoàn toàn có thể phát hành Android trên CH Play trước:
- **Build file `.apk` cài thử miễn phí**: cài Expo EAS CLI (`npm install -g eas-cli`), chạy `eas login` và `eas build -p android --profile preview` để xuất file `.apk` gửi mọi người cài trực tiếp.
- **Phát hành lên CH Play**: đăng ký Google Play Console (**$25 một lần trọn đời**), build file `.aab` bằng `eas build -p android --profile production` (đặt `EXPO_PUBLIC_API_URL=https://caloviet.onrender.com` để app Android kết nối thẳng server Cloud 24/7).
