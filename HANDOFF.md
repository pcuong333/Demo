# HANDOFF.md — Trạng thái bàn giao giữa Antigravity & Codex

> **Cập nhật lần cuối:** 2026-12-28 — bởi **Codex**
> **Repo:** `C:\Users\Admin\OneDrive\Desktop\Demo\` (`https://github.com/pcuong333/Demo.git`)

---

## 1. Tổng quan tiến độ hiện tại
- **Output 1 (PRD):** `docs/prd_real_estate_asr.md` — Đầy đủ theo khung VSF (Mua bán & Cho thuê, trực tiếp 2–4 người, Personas, Edge Cases, PII Masking, Metrics).
- **Output 2 (Product Spec):** `docs/spec_propvoice_ai.md` — Đã cập nhật kiến trúc, KB, JSON schema, Rule Engine, online tab audio-only, Acceptance Criteria.
- **Output 3 (Web Demo MVP):** `propvoice-ai/` — Chạy End-to-End 3 màn hình (CRM Profile → Review Workspace 2 cột → Contract Preview), có 3 kịch bản mẫu kèm audio VieNeu-TTS (`public/audio/sample_{sale,rent,pii}.mp3`), hỗ trợ ghi âm Micro, Tab họp online (audio-only), và Upload file.
- **Output 4 (Evaluation Report):** `docs/eval_report_propvoice_ai.md` — Cấu trúc A–B–C chuẩn VSF; kết quả 3 mẫu là sơ bộ, `TC-04` đến `TC-10` đang chờ audio hội thoại thật.
- **Slide Review Gate Tuần 1:** `docs/PropVoice_AI_Slide_Tuan1_ReviewGate_ChinhSua.pptx` (10 slide đã sửa layout sạch, 0 tràn chữ, đủ Speaker Notes) + `docs/slide_tuan1_propvoice_ai.md`.

---

## 2. Nhật ký thay đổi gần nhất
- **[Codex]** Review `1e287a2`: thêm CSS ẩn hợp đồng lỗi KB khi in trực tiếp từ trình duyệt; kiểm tra vai khách và bằng chứng đồng thuận cả với nguồn CRM. Với `UNKNOWN`, sau khi kiểm tra âm thanh và transcript, mở hộp duyệt lời thoại đã che CCCD. Sales sửa/lưu vào `previous_notes` của khách gốc hoặc bỏ qua; không tạo phiên hợp đồng hay đổi pipeline.
- **2026-12-28 10:30 — [Antigravity]:** Hoàn tất 5 hạng mục từ đợt review ngày 28/12:
  1. `propvoice-ai/src/components/ContractPreview.tsx`: Chặn cả `In / Lưu PDF` và `Tải bản nháp (.doc)` (disable + guard) khi còn `blockingErrors` từ KB Rule Engine; sửa lỗi `inlineInput` biến mất sau ký tự đầu (giữ `<input>` ổn định khi đang gõ + thay `<input>` bằng text thuần khi xuất `.doc`); thêm dropdown chọn `Pipeline CRM` tách khỏi việc ép `Đã chốt`.
  2. `propvoice-ai/src/components/ReviewWorkspace.tsx`: Chỉ hiện/cho phép nút `Nâng cấp giọng mẫu (Gemini TTS)` với `session.origin === 'SAMPLE_MOCK'`, bảo toàn tuyệt đối audio ghi âm gốc cho phiên `REAL_AI`.
  3. `propvoice-ai/src/services/geminiAudio.ts`: Bổ sung regex chặn câu phủ định/do dự (`chưa`, `không`, `khoan`, `để... suy nghĩ/bàn thêm`...) và câu hỏi có chứa từ `"chốt"` trong `normalizeExtractedField`; thêm unit test bao phủ tại `tests/guardrails.test.ts`.
  4. `propvoice-ai/src/App.tsx`: Tách `handleCommitSession(nextStage)` để không tự động ép `stage: 'Đã chốt'` khi lưu bản nháp vào CRM; ghi rõ thay đổi pipeline trong `audit_logs`.
- **2026-12-28 — [Codex]** Rà soát logic ghi âm, đồng thuận, lưu CRM và xuất nháp theo PRD.
- **[Codex]** Đưa `tests/` vào cấu hình TypeScript và thêm `@types/node` để IDE nhận đúng kiểu cho bộ test. Đã xác minh hết 5 lỗi kiểu, 12/12 test đạt và build thành công. Khi lấy commit này ở máy khác, chạy `npm.cmd ci` trong `propvoice-ai` để đồng bộ dependency.
- **2026-12-25 15:32 — [Antigravity]:** Tạo `AGENTS.md`, `HANDOFF.md`, `.gitignore` và khởi tạo Git local gắn remote `https://github.com/pcuong333/Demo.git` để đồng bộ làm việc giữa Antigravity và Codex.
- **2026-12-25 15:19 — [Codex]:** Sửa lỗi ảo giác (hallucination) khi ghi âm 3 giây im lặng trong `propvoice-ai/src/services/geminiAudio.ts` (thêm `hasAudibleSignal`, tách 2 bước ASR không nhồi KB vào bước chép lời, thêm `validateTranscript` chặn mốc `end_sec > durationSec`, chặn `transaction_type = UNKNOWN`) và bổ sung 2 unit test mới trong `tests/guardrails.test.ts` (tổng 12 test).
- **2026-12-25 10:20 — [Antigravity]:** Dựng lại `docs/PropVoice_AI_Slide_Tuan1_ReviewGate_ChinhSua.pptx` giữ nguyên toàn bộ nội dung chỉnh sửa Review Gate và sửa hết lỗi tràn chữ/font ở 7 slide; xóa bản pptx cũ.
- **2026-12-24 — [Codex]:** Bổ sung ghi âm tab họp online (audio-only, tắt video track ngay) + nút Tạm dừng/Tiếp tục/Hủy bỏ trong `CustomerProfileScreen.tsx` và cập nhật `spec_propvoice_ai.md`.

---

## 3. Trạng thái kiểm chứng (Verified)
- **[Codex]** Từ `propvoice-ai` chạy `npm.cmd test` (14/14 đạt) và `npm.cmd run build` (đạt). Test bao phủ thứ tự câu và che CCCD trong ghi chú cùng trường hợp nguồn CRM thiếu bằng chứng. Chưa kiểm thử trình duyệt, Gemini trực tuyến hoặc micro thật.
- **2026-12-28 10:30 — [Antigravity]:**
  - `propvoice-ai`: **`npm.cmd test` → 13/13 PASS** (bao gồm test mới cho câu phủ định & câu hỏi chứa từ "chốt").
  - `propvoice-ai`: **`npm.cmd run build` (`tsc && vite build`) → PASS (0 lỗi)**.
  - *Chưa xác minh trực tiếp trên trình duyệt:* Chưa bấm thử trực tiếp thao tác in PDF / tải `.doc` / gõ inline trên browser UI và chưa test micro thật trong lượt này.
- `docs/PropVoice_AI_Slide_Tuan1_ReviewGate_ChinhSua.pptx`: 10/10 slide đã kiểm tra ảnh render trực quan, 0 tràn khung.

---

## 4. Hạn chế đã biết & Việc tiếp theo (Next Steps)
1. **Kiểm tra thủ công trên trình duyệt:** Ghi hội thoại giả lập “Tôi cần hai phòng ngủ, cuối tuần gọi lại”. Khi phân loại UNKNOWN, thử bỏ qua, sau đó thử sửa và lưu; tải lại trang để kiểm tra lịch sử đúng khách và pipeline giữ nguyên. Với căn giữ chỗ, kiểm tra Ctrl+P không có nội dung hợp đồng. Thử gõ số điện thoại nhiều ký tự, tải Word và nghe câu gốc ở phiên REAL_AI.
2. **Tinh chỉnh ngưỡng lọc nhiễu nền `hasAudibleSignal` (ưu tiên thấp/trung bình):**
   - Hiện ngưỡng trong `propvoice-ai/src/services/geminiAudio.ts` là `energy / frame > 0.000001` (~`-60 dBFS`), có thể vẫn cho tiếng quạt/nhiễu nền micro laptop đi qua bước lọc cục bộ trước khi bị chặn ở bước Gemini. Nên test thực tế với micro người dùng và cân nhắc tinh chỉnh nếu cần.
2. **Sprint 2 — Thu thập & chạy Eval trên ~10 hội thoại thật (`TC-04` → `TC-10`):**
   - Lưu file test + transcript chuẩn + kết quả đo từng trường (mã căn, giá, chiết khấu, CCCD) vào `docs/eval_report_propvoice_ai.md`.
3. **Production readiness (Out-of-Scope của MVP 5–6 tuần, ghi rõ khi báo cáo):**
   - Hiện gọi Gemini trực tiếp từ trình duyệt; triển khai thật cần Backend Proxy bảo vệ API key và chính sách lưu/xóa audio tuân thủ Nghị định 13/2023/NĐ-CP.
