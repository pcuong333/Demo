# AGENTS.md — Quy tắc phối hợp chung (Antigravity & Codex)

Tài liệu này là quy ước làm việc chung cho **mọi AI agent (Antigravity, Codex)** và người dùng khi làm việc trên dự án **PropVoice AI** (chương trình AI Thực chiến Batch 5 — AI 20K — VSF).

---

## 1. Thư mục nguồn duy nhất (Single Source of Truth)
- **Root dự án:** `C:\Users\Admin\OneDrive\Desktop\Demo\`
- **Remote GitHub:** `https://github.com/pcuong333/Demo.git`
- Cấu trúc:
  - `docs/` — Toàn bộ tài liệu PM & trình bày:
    - `prd_real_estate_asr.md` (Output 1 — PRD)
    - `spec_propvoice_ai.md` (Output 2 — Product Specification)
    - `eval_report_propvoice_ai.md` (Output 4 — Evaluation Report)
    - `PropVoice_AI_Slide_Tuan1_ReviewGate_ChinhSua.pptx` (Slide Review Gate Tuần 1)
    - `slide_tuan1_propvoice_ai.md` (Kịch bản thuyết trình & Q&A Tuần 1)
  - `propvoice-ai/` — Output 3: Web Demo MVP (React + TypeScript + Vite + Tailwind)
- **Không** tạo hoặc sửa bản sao rời rạc ở thư mục khác (như `scratch/`). Mọi thay đổi đều làm trực tiếp tại repo này.

---

## 2. Quy trình bắt buộc trước và sau mỗi phiên làm việc

### Trước khi bắt đầu task:
1. Đọc `HANDOFF.md` để nắm trạng thái mới nhất và việc agent kia vừa làm.
2. Chạy `git status -sb` và `git log -n 5 --stat` để xem chính xác các file vừa thay đổi.
3. Không sửa song song cùng lúc với agent khác trên cùng một working tree.

### Sau khi hoàn thành task:
1. Nếu có sửa code trong `propvoice-ai/`, **bắt buộc** chạy và xác nhận pass:
   ```powershell
   cd C:\Users\Admin\OneDrive\Desktop\Demo\propvoice-ai
   npm.cmd test
   npm.cmd run build
   ```
   *(Lưu ý trên Windows PowerShell 5.1: luôn dùng `npm.cmd` thay vì `npm` do execution policy chặn `npm.ps1`.)*
2. Cập nhật ngắn gọn vào `HANDOFF.md` (mục **Nhật ký thay đổi gần nhất**, **Trạng thái kiểm chứng**, và **Việc tiếp theo**).
3. Commit cục bộ với prefix rõ tác giả để agent kia dễ đọc lịch sử:
   - `[Antigravity] ...`
   - `[Codex] ...`
   - Chỉ `git push` khi người dùng yêu cầu.

---

## 3. Các nguyên tắc kỹ thuật & bảo mật bất di bất dịch (Guardrails)
1. **Dữ liệu giả lập only:** Bản web demo chỉ dùng dữ liệu giả lập (bảng hàng mẫu, thông tin khách giả, audio mẫu TTS/giả lập). Không commit API key, `.env`, hay dữ liệu khách hàng thật.
2. **PII Masking (Nghị định 13/2023/NĐ-CP):**
   - Che CCCD 12 số (kể cả có dấu cách/gạch ngang) và CMND 9 số ở Transcript và mọi trường lưu xuống `localStorage` qua `src/utils/storageSanitizer.ts` (không lưu `original_value` dạng rõ, không lưu `blob:` URL).
3. **Consent theo đúng khách hàng:** Checkbox đồng ý ghi âm phải reset khi đổi hồ sơ khách hàng (`CustomerProfileScreen.tsx`).
4. **Phân tách nguồn chứng cứ & đồng thuận:**
   - Không biến lời Sales đề xuất hoặc câu hỏi của khách thành `agreed`.
   - `normalizeExtractedField` trong `src/services/geminiAudio.ts` phải xác minh `speaker_role` thực tế của `evidence_seg_id`.
5. **Chống ảo giác (Anti-Hallucination) với audio im lặng/ngắn:**
   - Giữ cơ chế lọc tín hiệu im lặng (`hasAudibleSignal`), tách 2 bước gọi Gemini (bước 1 chỉ chép lời không kèm KB), và kiểm tra mốc thời gian (`validateTranscript`).
6. **Rule Engine xác định (`src/utils/policyValidator.ts`):**
   - Kiểm tra căn giữ chỗ, sai loại giao dịch, lệch giá niêm yết, sai chiết khấu/giá sau chiết khấu bằng quy tắc xác định trên `knowledgeBase.ts` và chặn xuất hợp đồng khi có lỗi `severity: 'error'`.
7. **Nhãn Bản nháp & Minh bạch đánh giá:**
   - Mọi phiếu cọc/hợp đồng phải giữ nhãn `BẢN NHÁP — KHÔNG DÙNG KÝ/KẾT GIAO DỊCH`.
   - Trong tài liệu/slide, luôn tách bạch rõ **TARGET / giả định** với **kết quả đã đo trên hội thoại thật**.
