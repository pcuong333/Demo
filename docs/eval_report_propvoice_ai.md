# Product Evaluation Report: PropVoice AI (Output 4 — Tuần 5)

> [!NOTE]
> Tài liệu đánh giá chất lượng khách quan cho **PropVoice AI** theo đúng khung **3 phần (A – B – C)** của chương trình **AI Thực chiến Batch 5 (VSF — AI 20K)**. Mọi kết quả phân tách rõ giữa **chỉ số Deterministic đã kiểm thử tự động**, **kết quả sơ bộ trên 3 mẫu chuẩn**, và **chỉ số cần đo bổ sung trên hội thoại thật (`TC-04`–`TC-10`)**.

---

## 1. Phạm vi & Bộ 10 Kịch bản Kiểm thử (Eval Dataset)

Bám sát bối cảnh sử dụng thực tế của Sales BĐS (2–4 người gặp trực tiếp hoặc họp online qua tab trình duyệt, có tiếng ồn nền, đổi ý, văn nói tiền tệ, thiếu thông tin và lỡ đọc CCCD):

| ID | Kịch bản hội thoại | Số người | Môi trường | Giao dịch | Edge Case trọng tâm | Trạng thái dữ liệu |
|---|---|---|---|---|---|---|
| **TC-01** | Chốt căn góc 2PN `S2.05-1208`, vay 70% | 3 (Vợ chồng + Sales) | Nhà mẫu (ồn nền) | `SALE` | Đổi ý Thuê → Mua; nhắc CK 8% nhưng vay 70%; thiếu CCCD/ngày ký | Đã có audio (VieNeu-TTS) |
| **TC-02** | Chốt thuê căn 2PN `S1.03-0902`, full đồ | 2 (Khách + Sales) | Xem căn thực tế | `RENT` | Quy đổi *"12 củ rưỡi"*; thỏa thuận sửa điều hòa; thiếu CCCD | Đã có audio (VieNeu-TTS) |
| **TC-03** | Chốt mua 3PN `S2.06-2202`, TTS 100% | 2 (Khách + Sales) | Sàn giao dịch | `SALE` | **Khách lỡ đọc 12 số CCCD** (`001092045678`) → PII Masking | Đã có audio (VieNeu-TTS) |
| **TC-04** | Khách hỏi căn đang giữ chỗ `S2.06-0904` | 2 (Khách + Sales) | Phòng tư vấn | `SALE` | Rule Engine chặn (`KB_UNIT_RESERVED`) | Đã có Unit Test + chờ audio thật |
| **TC-05** | Gia đình 4 người xem 3 căn, đổi ý 2 lần | 4 (Gia đình + Sales) | Nhà mẫu ồn, nói chen | `SALE` | Tách vai 4 người + cập nhật quyết định chốt cuối | Chờ ghi âm thật (Tuần 4–5) |
| **TC-06** | Sales báo nhầm giá niêm yết / chiết khấu | 2 (Khách + Sales) | Quán cà phê ồn | `SALE` | Rule Engine bắt lỗi giá & xung đột chính sách | Đã có Unit Test + chờ audio thật |
| **TC-07** | Thương lượng thuê cọc 2 tháng, đóng 1 tháng | 3 (2 khách + Sales) | Xem căn thực tế | `RENT` | Chuẩn hóa số tháng cọc, kỳ thanh toán, phí quản lý | Chờ ghi âm thật (Tuần 4–5) |
| **TC-08** | Tư vấn dài có 60% tán gẫu (*small talk*) | 2 (Khách + Sales) | Quán cà phê ồn | `SALE` | Lọc nhiễu xã giao, chỉ trích xuất thực thể giao dịch | Chờ ghi âm thật (Tuần 4–5) |
| **TC-09** | Sales mới đề xuất giá/cọc, khách chưa chốt | 2 (Khách + Sales) | Phòng tư vấn | `SALE` | Không gán nhầm `agreed` (`proposed_by_sales`/`unconfirmed`) | Đã có Unit Test + chờ audio thật |
| **TC-10** | Khách phân vân 50/50 giữa mua và thuê | 3 (Vợ chồng + Sales) | Sàn giao dịch ồn | `SALE/RENT` | Ghi nhận `intent_history_note` + đổi tay dropdown | Chờ ghi âm thật (Tuần 4–5) |

---

## Phần A. AI Quality Evaluation (Đánh giá chất lượng AI)

| Chỉ số (Metric) | Target | Cơ sở giải trình ngưỡng mục tiêu | Kết quả sơ bộ hiện tại | Trạng thái |
|---|---|---|---|---|
| **Speech Recognition Accuracy (WER)** | **≤ 15%** (ồn nhẹ)<br>**≤ 10%** (yên tĩnh) | Chuẩn ASR tiếng Việt trên hội thoại tự nhiên có ồn nền (Whisper/Gemini) dao động 10–18%; dưới 15% đảm bảo LLM trích xuất ổn định. | Chưa chốt số WER chính thức *(chờ đo trên 7 file audio thật `TC-04`–`TC-10` có transcript chuẩn)* | Chờ đo hội thoại thật |
| **Role Diarization Accuracy** | **≥ 85%** (2–4 người) | Chỉ cần tách đúng 2 nhóm vai `SALES` vs. `CUSTOMER_*` trên 1 micro đặt bàn. | **3/3 mẫu** *(sơ bộ)* | Chờ đo hội thoại thật |
| **Intent Recognition Accuracy (`SALE`/`RENT`)** | **≥ 95%** | Phân loại nhầm sẽ chọn sai mẫu hợp đồng; ngữ cảnh tỷ vs. triệu/tháng rất rõ ràng. | **3/3 mẫu** *(sơ bộ, gồm ca đổi ý Thuê → Mua)* | Chờ đo hội thoại thật |
| **Critical Fields Exact Match** (`unit_code`, giá, tiền cọc) | **≥ 92%** | Trường tài chính nhạy cảm, kết hợp duyệt tay + KB Rule Engine chặn lỗi lệch giá. | **3/3 mẫu** *(sơ bộ sau quy đổi văn nói)* | Chờ đo hội thoại thật |
| **Agreement Attribution Accuracy** | **≥ 85%** | Không biến lời Sales đề xuất hoặc câu hỏi của khách thành "khách đã chốt". | **Pass Unit Test** (`normalizeExtractedField` kiểm tra `speaker_role` & câu hỏi) | Đạt (Guardrail) / Chờ đo thật |
| **Task Completion Rate (Trích xuất đủ luồng)** | **≥ 90%** | Hoàn thành trọn luồng Audio → JSON hợp lệ → Form CRM → Bản nháp hợp đồng không lỗi parse. | **100%** trên 3 mẫu + các lần test Gemini thật | Sơ bộ đạt |
| **Response Latency (Audio 1–3 phút)** | **≤ 30 giây** | Chấp nhận được cho luồng xử lý sau buổi gặp (offline/post-meeting, không cần real-time). | **~8–18 giây** (qua `gemini-3.5-flash-lite`) | Sơ bộ đạt |
| **Error Rate / Hallucination Rate** | **< 3%** (0% cho CCCD/Ngày ký) | Hợp đồng BĐS không chấp nhận tự bịa thông tin thiếu; bắt buộc trả `null` + cờ `missing`. | **0/3 mẫu** *(sơ bộ)* | Chờ đo hội thoại thật |
| **Voice Output Quality (TTS cho audio mẫu)** | Tự nhiên, rõ vai Nam/Nữ | Dùng **VieNeu-TTS v3 Turbo** (4 giọng: Trúc Ly, Hải Đăng, Ngọc Huyền, Đoan Trang) & tùy chọn **Gemini TTS**. | **Đạt** (đã nghe kiểm chứng 3 file MP3 mẫu) | Đạt |

---

## Phần B. Product Evaluation (Đánh giá sản phẩm)

| Hạng mục đánh giá | Phương pháp đo | Kết quả hiện tại | Minh chứng |
|---|---|---|---|
| **Functional Test Pass Rate** | Bộ test tự động (`npm.cmd test`) kiểm tra PII Masking (liền/dấu cách/gạch), Storage Sanitizer thật, Agreement Normalization và 6 nhánh Rule Engine. | **10 / 10 Pass (100%)**<br>Production build (`tsc && vite build`): **0 lỗi** | [guardrails.test.ts](file:///C:/Users/Admin/OneDrive/Desktop/Demo/propvoice-ai/tests/guardrails.test.ts) |
| **End-to-End Scenario Success Rate** | Chạy trọn vẹn 3 màn hình: Hồ sơ CRM (Consent → Thu âm/Sample) → Review 2 cột (Câu gốc, Khôi phục, Follow-up, Audit Log) → Bản nháp Hợp đồng (Chặn lỗi KB, Lưu CRM, Xuất `.doc`). | **3 / 3 kịch bản mẫu chạy trọn vẹn (100%)** | Demo local `http://localhost:5173` |
| **Usability Evaluation** | Đo số bước thao tác và thời gian hoàn tất CRM + Bản nháp cho 1 khách. | Hoàn tất trong **3 bước (~1,5 phút)** so với **15–30 phút** nhập tay truyền thống (tiết kiệm >85% thời gian). | Flow 3 bước trên thanh điều hướng |
| **User Feedback (Khung ghi nhận)** | Cho 3–5 người (đồng đội thực tập, anh Trung, anh Khôi) dùng thử và chấm điểm 1–5 về độ dễ hiểu, độ tin cậy, tốc độ. | *Đang thu thập trong Tuần 4–5 (sẽ điền bảng tổng hợp nhận xét trước buổi Present cuối).* | — |

---

## Phần C. Findings & Improvements (Phát hiện, Giới hạn & Roadmap)

### 1. Trường hợp thành công nổi bật
- **Xử lý khách đổi ý & xung đột chính sách (`TC-01`):** Lấy đúng căn chốt cuối (`S2.05-1208`), đẩy căn xem trước vào `considered_units`, và Rule Engine phát hiện chính xác xung đột gói vay 70% vs. chiết khấu 8%.
- **Bảo vệ PII & Chặn lỗi nghiệp vụ (`TC-03`, `TC-04`):** Tự động che 12 số CCCD ở mọi định dạng (liền/dấu cách/dấu gạch) và che sạch toàn bộ trường văn bản trước khi lưu `localStorage`; chặn xuất phiếu cọc khi căn đang giữ chỗ (`S2.06-0904`).

### 2. Trường hợp dễ lỗi & Phân tích nguyên nhân
- **Đọc số tiền nhanh hoặc dính chữ trong môi trường ồn:** ASR có thể nhầm số tiền/mã căn hoặc 1 chữ số CCCD → *Giải pháp:* giữ cờ vàng `review`, gắn nút **Câu gốc** phát đúng giây audio và đối chiếu bằng **Deterministic KB Rule Engine**.
- **Ranh giới giữa "Sales nói" và "Khách đồng ý":** LLM đôi khi gán nhầm câu hỏi của khách thành `agreed` → *Giải pháp:* `normalizeExtractedField` kiểm tra trực tiếp `speaker_role` và dấu hiệu câu hỏi để hạ về `unconfirmed` / `proposed_by_sales`.

### 3. Giới hạn công nghệ & sản phẩm (MVP Limitations)
- Chưa kết nối Salesforce production và chưa có Backend Proxy (hiện gọi Gemini API trực tiếp từ trình duyệt nên chỉ dùng dữ liệu giả lập khi demo).
- Thu âm cuộc họp online trên trình duyệt chỉ ổn định với **Tab web** (Meet/Zoom Web/Teams Web), chưa thu trực tiếp được cuộc gọi điện thoại di động thông thường.
- File xuất `.doc` là bản nháp HTML tương thích Word, chưa phải DOCX chuẩn pháp lý có ký số.

### 4. Đề xuất cải tiến & Roadmap sau MVP
1. **Ngắn hạn (Tuần 4–5):** Ghi âm đủ 7 hội thoại thật (`TC-04`–`TC-10`), lưu transcript chuẩn (ground truth), đo số liệu WER/Diarization/Exact Match thật và thu thập User Feedback.
2. **Trung hạn (Production Phase 1):** Dựng **Backend Proxy** bảo mật API Key, tích hợp xác thực người dùng & CRM Salesforce thật, bổ sung chính sách tự động xóa/làm mờ audio chứa PII sau 7–30 ngày (Nghị định 13/2023/NĐ-CP) và xuất file DOCX chuẩn theo biểu mẫu Pháp lý.
3. **Dài hạn (Production Phase 2):** Tích hợp API/Bot cuộc họp chính thức (Zoom SDK / Microsoft Teams Graph API) và tổng đài VoIP để tự động thu nhận cả cuộc gọi điện thoại & họp desktop app.

---

## Kết luận đánh giá MVP
- **Về mặt kiến trúc, luồng nghiệp vụ và guardrail an toàn (PII, Consent, Rule Engine, Audit Log):** **ĐẠT mục tiêu MVP** (10/10 unit test pass, build 0 lỗi, chạy trọn vẹn End-to-End).
- **Về mặt số liệu chất lượng AI trên hội thoại thực tế:** **Đang ở mức sơ bộ trên dữ liệu mẫu** — cần hoàn tất đo thực nghiệm trên bộ 7 file ghi âm thật (`TC-04`–`TC-10`) trong Tuần 4–5 để có kết luận định lượng chính thức.
