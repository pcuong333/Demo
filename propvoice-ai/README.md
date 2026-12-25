# PropVoice AI — Trợ lý Ghi âm Tư vấn BĐS & Tự động hóa CRM / Hợp đồng (MVP Demo)

> **Chương trình:** AI Thực chiến Batch 5 (AI 20K) — VSF  
> **Năng lực Voice AI ứng dụng:** Speech-to-Text (STT) • Voice Understanding • Speech Analytics • Text-to-Speech (TTS cho audio mẫu)

---

## 1. Giới thiệu nhanh
**PropVoice AI** là bản thử nghiệm MVP minh họa quy trình tự động chuyển hóa cuộc tư vấn Bất động sản (**Mua bán** & **Cho thuê**, 2–4 người gặp trực tiếp hoặc họp online qua tab trình duyệt) thành:
1. **Transcript tách vai người nói** (`Sales` vs. `Phía khách hàng`) có mốc thời gian và tự động che ẩn số CCCD (**PII Masking**).
2. **Dữ liệu CRM có cấu trúc** kèm nguồn chứng cứ (*Khách đã chốt* / *Sales đề xuất* / *AI đối chiếu KB*), nút **Câu gốc** phát đúng giây audio và nút **↩ Khôi phục** khi sửa nhầm.
3. **Rule Engine kiểm tra nghiệp vụ xác định** trên Bảng hàng & Chính sách bán hàng (chặn căn đang giữ chỗ, sai loại giao dịch, lệch giá niêm yết, sai chiết khấu/giá sau chiết khấu).
4. **Bản nháp Phiếu đặt cọc / Hợp đồng thuê** (tự đổ thông số căn hộ từ Knowledge Base, cho điền trực tiếp ô thiếu, lưu CRM, quản lý Follow-up Task & Audit Log).

---

## 2. Yêu cầu môi trường & Hướng dẫn chạy Demo

### Yêu cầu
- **Node.js** `v18+` (đã kiểm thử trên `v22.9.0`)
- Trình duyệt **Chrome** hoặc **Microsoft Edge** (khuyên dùng nếu test tính năng Ghi âm Micro hoặc Thu âm Tab cuộc họp Online)

### Cài đặt & Khởi chạy
Mở Terminal (PowerShell hoặc CMD) tại thư mục `propvoice-ai`:

```powershell
# 1. Cài đặt thư viện
npm.cmd install

# 2. Chạy bộ kiểm thử tự động (10 unit tests: PII Masking, Storage Sanitizer, Agreement Guardrails, Rule Engine)
npm.cmd test

# 3. Chạy Web Demo local
npm.cmd run dev
```

Mở trình duyệt truy cập **`http://localhost:5173`**.

*(Để build bản production kiểm tra lỗi TypeScript & Vite: chạy `npm.cmd run build`.)*

---

## 3. Hướng dẫn trải nghiệm End-to-End

### Cách A: Chạy nhanh không cần API Key (3 Kịch bản mẫu có giọng Việt tự nhiên)
Tại **Màn hình 1 (Hồ sơ CRM)**, bấm chọn 1 trong 3 kịch bản mẫu (đều có audio tiếng Việt đa giọng tổng hợp bằng **VieNeu-TTS** đồng bộ từng giây):
1. **Mẫu 1 — Mua bán S2.05-1208 (3 người, ồn nền):** Minh họa khách đổi ý *Thuê → Mua*, gói vay 70%, cảnh báo đối chiếu chính sách KB, thiếu CCCD/ngày ký.
2. **Mẫu 2 — Cho thuê S1.03-0902 (2 người, xem căn thực tế):** Minh họa quy đổi văn nói *"12 củ rưỡi"* → `12.500.000 VNĐ`, điều khoản sửa điều hòa.
3. **Mẫu 3 — Khách lỡ đọc CCCD (Demo PII Masking):** Minh họa tự động che `001092045678` → `0010******78` trên Transcript, ô CCCD mặc định che dấu sao có nút con mắt **Ẩn/Hiện**.

**Gợi ý test các tính năng nổi bật ở Màn hình 2 & 3:**
- Bấm nút **Câu gốc** ở bất kỳ trường nào trên Form CRM → Transcript tự cuộn và phát đúng giây người nói đọc thông tin đó.
- Thử sửa **Mã căn hộ** sang `S2.06-0904` (căn đang giữ chỗ) hoặc đổi **Chiết khấu** gói `VAY_70` thành `8%` → xem **KB Rule Engine** báo lỗi đỏ và **chặn xác nhận** ở Màn hình 3.
- Bấm **+ Tạo Follow-up Task** từ ô Next Action và theo dõi **Audit Log** bên dưới.

### Cách B: Thử với Audio thật (Micro / Tab họp Online / Upload file)
1. Bấm nút **API Key** ở góc phải thanh menu, dán **Gemini API Key** miễn phí từ Google AI Studio.
2. Tích ô **Xác nhận đồng ý ghi âm (Consent)** bắt buộc.
3. Chọn **Ghi âm trực tiếp (Micro)**, **Thu âm cuộc họp Online (Tab trình duyệt + Micro, chỉ thu tiếng)**, hoặc **Tải file ghi âm** (`.mp3`, `.wav`, `.m4a`, `.webm`, `.ogg` ≤ 20 MB, ≤ 30 phút).

---

## 4. Công bố rõ giới hạn của bản MVP (MVP Limitations)
Để đảm bảo tính trung thực và an toàn dữ liệu (nguyên tắc *Data Security*):
1. **Chỉ dùng dữ liệu giả lập khi demo:** Không sử dụng dữ liệu khách hàng thật hoặc thông tin nội bộ chưa được cấp quyền.
2. **Kiến trúc trình duyệt (Client-side prototype):** Bản demo gọi trực tiếp Gemini API từ trình duyệt (API Key lưu cục bộ) và dùng CRM Mock (`localStorage` đã tự động che PII & xóa `blob:` URL). Khi triển khai Production bắt buộc chuyển qua **Backend Proxy**, phân quyền xác thực và chính sách tự xóa audio sau 7–30 ngày theo Nghị định 13/2023/NĐ-CP.
3. **Tài liệu đầu ra chỉ là Bản nháp:** Văn bản xuất ra có banner **`BẢN NHÁP THAM KHẢO — KHÔNG CÓ GIÁ TRỊ PHÁP LÝ`**, định dạng xuất `.doc` là HTML tương thích Word (bản thật sẽ xuất DOCX chuẩn theo biểu mẫu Pháp lý phê duyệt).
4. **Giới hạn thu âm cuộc họp từ xa:** Trình duyệt chỉ thu ổn định âm thanh từ **Tab cuộc họp web** (Google Meet, Zoom Web, Teams Web); họp qua App Desktop (Zoom/Teams cài máy) hoặc cuộc gọi điện thoại di động cần tải file bản ghi lên hoặc tích hợp API/VoIP ở giai đoạn tiếp theo.
