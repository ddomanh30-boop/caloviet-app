# CaloViệt — App Theo Dõi Calo & Giảm Cân Cho Thị Trường Việt Nam

Ứng dụng **React Native (Expo SDK 58)** dành riêng cho người giảm cân tại Việt Nam. Ưu tiên tốc độ nhập bữa ăn (< 5 giây), nhận diện món Việt quen thuộc và tự điều chỉnh theo tiến độ thực tế.

## Tính năng chính (v2)

1. **Onboarding cá nhân hóa**
   - Tính BMR & TDEE theo công thức **Mifflin-St Jeor**.
   - Chọn tốc độ giảm cân: **Nhẹ** (-300 kcal/ngày), **Tiêu chuẩn** (-500 kcal/ngày), **Nhanh** (-650 kcal/ngày), có ngưỡng an toàn tối thiểu (1.200 kcal nữ / 1.500 kcal nam).
   - Tự chia mục tiêu **Đạm (Protein) / Tinh bột (Carb) / Chất béo (Fat)** và ước tính số tuần đạt mục tiêu.

2. **Dashboard Hôm nay nâng cấp**
   - Vòng tròn Calo còn lại (tự cộng **50% calo vận động**), thanh tiến độ Đạm / Tinh bột / Chất béo.
   - **Chuỗi Streak 🔥**, banner nhắc cân nặng hàng tuần nếu 7 ngày chưa cân.
   - **Gợi ý bữa tiếp theo** vừa lượng calo còn lại và ưu tiên giàu đạm.
   - **Theo dõi nước uống** (+250 ml / −250 ml) theo cân nặng.
   - **Ghi vận động** (12 bộ môn theo chỉ số MET: đi bộ, chạy bộ, gym, pickleball, cầu lông, bơi...).
   - **Ăn giống hôm qua** (1 chạm sao chép bữa trống) & **Bữa ăn quen thuộc**.

3. **Tab Tiến độ & Adaptive TDEE**
   - Ghi cân nặng hằng ngày + **biểu đồ cân nặng** kèm **đường xu hướng trung bình 7 ngày** và đường mục tiêu.
   - **Biểu đồ cột calo 7 ngày** so với ngân sách.
   - **Adaptive TDEE**: tự hồi quy xu hướng cân nặng & calo ăn vào (cần ≥ 7 ngày ghi ăn và ≥ 2 lần cân cách nhau ≥ 10 ngày) để đề xuất **mục tiêu calo thực tế** bằng 1 nút áp dụng.
   - **Nhận xét tuần qua** & nút **AI Coach** (Gemini) đưa ra 3–4 lời khuyên ngắn gọn bằng tiếng Việt.

4. **Scan ảnh AI, Quét mã vạch & Nhập tiếng Việt / Giọng nói**
   - **Chụp ảnh AI** (món ăn hoặc bảng thành phần dinh dưỡng bao bì) qua **Gemini Interactions API** (`https://generativelanguage.googleapis.com/v1/interactions`, model mặc định `gemini-4-hydrogen`, tùy chọn `gemini-3.5-flash-lite`).
   - **Quét mã vạch** (`expo-camera` + **Open Food Facts**) và luôn có ô nhập mã thủ công dự phòng (hỗ trợ cả trên web).
   - **Nói / Gõ tiếng Việt tự nhiên** + **4 mẫu Demo món Việt** để trải nghiệm ngay không cần API key.

5. **Kho 59+ món ăn Việt Nam & Món của tôi**
   - Tìm kiếm tiếng Việt **không dấu** (`pho bo`, `com tam`, `tra sua`...).
   - **Tạo món của tôi** (tự nhập gram, kcal, macro kèm cảnh báo độ khớp `4P + 4C + 9F`).

6. **AI Form Check cho người tập gym (MediaPipe Pose)**
   - Mở từ thẻ **Vận động** ở màn `Hôm nay` hoặc banner ở tab `Tiến độ`.
   - Hỗ trợ **4 động tác**: *Squat, Chống đẩy (Push-up), Deadlift, Cuốn tạ tay (Bicep Curl)*.
   - **Trên Web**: tải video tập luyện lên (`.mp4`, `.mov`, `.webm`), chạy **MediaPipe Pose (`@mediapipe/tasks-vision`)** tracking 33 khớp, đo góc khớp, đếm rep, vẽ trực tiếp **khung xương màu xanh (tốt) / cam (cần chú ý) / đỏ (cần điều chỉnh)** và **đường tham chiếu** lên video, kèm tua chậm **0.5x**.
   - **Biểu đồ chuyển động & góc khớp**, chi tiết từng rep và **hướng dẫn sửa lỗi bằng tiếng Việt**.
   - **Cổng kiểm soát dữ liệu**: chỉ chấm điểm và đưa ra đánh giá khi đủ khung hình rõ khớp (`≥ 15` khung, tỷ lệ `≥ 50%`) và phát hiện ít nhất `1 rep` hoàn chỉnh.
   - Có sẵn **2 chế độ Demo** (*Demo Squat* và *Demo Chống đẩy*) để trải nghiệm ngay không cần tải video.

7. **Nhắc nhở, Sao lưu & Trải nghiệm đa nền tảng**
   - **Thông báo nhắc nhở hằng ngày** (`expo-notifications`, trên điện thoại): ghi bữa ăn, uống nước, cân nặng buổi sáng.
   - **Sao lưu & khôi phục JSON** (chia sẻ qua Share sheet hoặc sao chép/dán), xóa toàn bộ dữ liệu làm lại.
   - Hỗ trợ hộp thoại tương thích cả **Web** và **iOS/Android**, kèm phản hồi rung **Haptics** trên điện thoại.

## Tool Backend Admin Studio (Chỉnh Design, Nội dung CMS & UX/UI)

Chạy server quản trị cục bộ (không cần cài thêm thư viện):
```bash
npm run admin
```
Sau đó mở **http://localhost:4000** trên trình duyệt để:
- Đổi **4 bộ màu mẫu** (*Olive Tối giản*, *Ngọc lục bảo*, *Đất nung ấm*, *Dark Gym*) hoặc từng màu chi tiết, bo góc thẻ/nút, tỷ lệ chữ, mật độ khoảng cách.
- Sửa toàn bộ **nội dung CMS** (tên app, lời chào, khẩu hiệu Hero, câu trích dẫn động lực, tiêu đề Onboarding, AI Form Check, nhãn 5 tab).
- **Bật/tắt & sắp xếp lại thứ tự** từng khối trên màn **Hôm nay** và **Tiến độ**, bật/tắt cờ tính năng (`Quét mã vạch`, `AI Coach`).
- Thêm/xóa **món ăn CMS** và chỉnh **huy chương thành tích**.
- Bấm **Lưu & Đẩy lên App ngay** → app CaloViệt (web & Expo Go) tự đồng bộ mỗi 5 giây qua `/api/config`.

## Hướng dẫn chạy app

```bash
cd /Users/doduymanh/.gemini/antigravity/scratch/caloviet-app
npm install
npx expo start
```

- Mở trình duyệt: http://localhost:8081
- Mở trên điện thoại: tải **Expo Go** và quét mã QR trong Terminal.
- Kiểm tra TypeScript: `npm run typecheck`

## Cấu hình Gemini API Key (để bật AI thật & AI Coach)
1. Truy cập **Google AI Studio**: https://aistudio.google.com/apikey
2. Tạo API Key mới.
3. Mở app → tab **Hồ sơ** → dán key → bấm **Lưu cấu hình** và **Kiểm tra kết nối**.

> **Lưu ý:** Quét mã vạch bằng camera, nhắc nhở thông báo và rung Haptics hoạt động trên điện thoại (iOS/Android qua Expo Go). Trên bản web bạn vẫn nhập mã vạch thủ công và dùng đầy đủ các tính năng theo dõi.
>
> **Bảo mật MVP:** API Key hiện lưu cục bộ bằng `AsyncStorage`. Khi phát hành rộng rãi trên App Store / Google Play, nên chuyển lời gọi Gemini qua backend proxy riêng (Supabase Edge Functions / Cloudflare Workers).
