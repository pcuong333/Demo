# PRD: Trợ lý Ghi âm Tư vấn BĐS & Tự động hóa CRM / Hợp đồng (PropVoice AI)

> [!NOTE]
> Tài liệu này là **Output 1 (PRD — Tuần 1)** cho dự án thực tập 5 tuần, thiết kế bám sát bối cảnh bán hàng Bất động sản (ví dụ: quy trình tư vấn tại sàn giao dịch / nhà mẫu / thực địa của VinHomes).

---

## 1. Tổng quan sản phẩm (Product Overview)

- **Tên dự án (đề xuất):** PropVoice AI (Sales Voice Copilot)
- **Mục tiêu cốt lõi:** Ứng dụng công nghệ **AI Speech-to-Text (ASR)** kết hợp **LLM Agent** để tự động chuyển hóa cuộc tư vấn trực tiếp (**2–4 người**, tại sàn giao dịch / nhà mẫu / thực địa) giữa Chuyên viên kinh doanh (Sales) và Khách hàng thành:
  1. Dữ liệu khách hàng có cấu trúc tự động điền lên **CRM** (ví dụ: Salesforce).
  2. **Bản nháp Phiếu đặt cọc / Hợp đồng** cho 2 loại giao dịch trọng tâm: **Mua bán** và **Cho thuê**, theo đúng mẫu chuẩn và chính sách hiện hành.
- **Giá trị mang lại:** Giảm tối đa thời gian nhập liệu thủ công sau mỗi buổi gặp, hạn chế sai sót thông số nhạy cảm (mã căn, giá, chiết khấu, tiến độ thanh toán) và rút ngắn thời gian chốt giao dịch ngay tại hiện trường.
- **Năng lực Voice AI ứng dụng (theo khung VSF):** Kết hợp **Speech-to-Text (STT)** + **Voice Understanding** + **Speech Analytics** + **Text-to-Speech (TTS cho audio mẫu)**.

### 1.2. Bối cảnh kinh doanh & Cơ hội (Business Context & Opportunity)
- Trong hệ sinh thái Vingroup/VinHomes, đội ngũ hàng nghìn chuyên viên kinh doanh (Sales) và đại lý phân phối thực hiện hàng chục nghìn buổi tư vấn BĐS mỗi tuần tại nhà mẫu, sàn giao dịch, thực địa và họp online.
- Nếu mỗi buổi gặp giảm thời gian nhập CRM và soạn phiếu đặt cọc từ **15–30 phút xuống còn dưới 3 phút**, mỗi Sales tiết kiệm trung bình **1–1,5 giờ/ngày** để tập trung chăm sóc và chốt khách mới, đồng thời giúp dữ liệu `pipeline` trên CRM đầy đủ, minh bạch và giảm tỷ lệ hồ sơ bị trả lại từ bộ phận Sales Admin/Pháp lý.

---

## 2. Bài toán & Pain Points thực tế (Problem Statement)

Trong thực tế bán hàng BĐS tại sàn giao dịch, nhà mẫu hoặc khi dẫn khách đi xem thực địa:

| Đối tượng | Pain Point hiện tại | Hệ quả |
|---|---|---|
| **Chuyên viên tư vấn (Sales)** | Sau mỗi buổi gặp kéo dài 30–60 phút, phải nhớ lại toàn bộ yêu cầu của khách để nhập lên CRM và tự điền tay phiếu đặt cọc/hợp đồng. | Tốn 15–30 phút/khách; dễ quên chi tiết quan trọng (lãi suất đã hứa, quà tặng, ngày hẹn cọc); chậm gửi giấy tờ làm giảm tỷ lệ chốt. |
| **Sales Admin / Pháp lý** | Nhận phiếu cọc/hợp đồng từ Sales thường thiếu thông tin, sai mã căn, nhầm chính sách chiết khấu hoặc sai đơn vị tiền. | Mất thời gian rà soát qua lại nhiều vòng, ảnh hưởng trải nghiệm khách hàng. |
| **Quản lý bán hàng (Manager)** | Dữ liệu trên CRM cập nhật chậm, sơ sài, không phản ánh đúng nhu cầu và lý do khách còn lăn tăn. | Khó dự báo doanh số (`pipeline`) và khó hỗ trợ Sales xử lý từ chối kịp thời. |

---

## 3. Người dùng mục tiêu & Kịch bản sử dụng (Target Users & Use Cases)

### 3.1. Người dùng mục tiêu & Chân dung người dùng (Target Users & User Personas)

| Persona | Vai trò & Đặc điểm | Mục tiêu chính | Rào cản / Pain Point |
|---|---|---|---|
| **Minh Anh (27 tuổi)** *(Primary User)* | Chuyên viên tư vấn BĐS (Sales Executive), di chuyển liên tục giữa nhà mẫu, thực địa và họp online; gặp 3–5 khách/ngày. | Ghi nhận chính xác nhu cầu khách, gửi nhanh phiếu cọc/hợp đồng nháp để chốt giao dịch kịp lúc khách còn "nóng". | Không thể vừa tư vấn vừa gõ CRM; hay quên chi tiết ưu đãi/cam kết miệng; ngại công cụ rườm rà nhiều bước. |
| **Hoàng Hà (30 tuổi)** *(Secondary User)* | Sales Admin / Quản lý sàn giao dịch, rà soát hồ sơ đặt cọc và theo dõi pipeline trên CRM. | Hồ sơ khách đầy đủ trường bắt buộc, đúng giá niêm yết & chính sách hiện hành, không sai mã căn. | Nhận phiếu cọc thiếu CCCD, sai chiết khấu hoặc căn đang giữ chỗ nên phải đối chiếu qua lại nhiều vòng. |

### 3.2. Kịch bản sử dụng chính (Happy Path — End-to-End)

```mermaid
flowchart LR
    A["1. Mở hồ sơ khách trên CRM"] --> B["2. Bật ghi âm buổi tư vấn"]
    B --> C["3. ASR + Tách giọng (Sales / Khách)"]
    C --> D["4. AI Agent trích xuất & đối chiếu KB"]
    D --> E["5. Tự điền CRM + Sinh nháp Phiếu cọc/HĐ"]
    E --> F["6. Sales rà soát & 1-Click Xác nhận"]
```

1. **Chuẩn bị:** Sales mở hồ sơ khách hàng có sẵn trên CRM (đã có lịch sử trao đổi trước đó nếu là khách cũ).
2. **Ghi âm trực tiếp:** Khi hai bên bước vào giai đoạn tư vấn chi tiết hoặc chốt điều khoản cuối cùng, Sales bấm **Bắt đầu ghi âm** ngay trên giao diện CRM (hoặc upload file ghi âm sau buổi gặp).
3. **Xử lý giọng nói (ASR & Diarization):** Hệ thống chuyển giọng nói tiếng Việt (có lẫn thuật ngữ BĐS tiếng Anh) thành văn bản và tách rõ vai trò **Sales** vs. **Khách hàng** (kể cả khi có 2–3 người đi cùng như vợ chồng khách).
4. **Trích xuất & Đối chiếu tri thức:** AI Agent tự động bóc tách thông tin giao dịch và đối chiếu với **Knowledge Base** (bảng hàng, chính sách bán hàng, mẫu hợp đồng).
5. **Tự động điền & Sinh tài liệu:**
   - Tự động đề xuất điền các trường vào CRM (nhu cầu, ngân sách, mã căn chốt, phương án thanh toán, cam kết follow-up).
   - Tự động chọn đúng mẫu (Phiếu đặt cọc / Hợp đồng mua bán / Hợp đồng thuê) và điền sẵn thông tin.
   - Đánh dấu nổi bật (**highlight**) các trường còn thiếu hoặc thông tin chưa rõ ràng để Sales hỏi lại khách ngay.
6. **Kiểm duyệt & Lưu (Human-in-the-loop):** Sales rà soát nhanh (có thể bấm vào từng trường để xem lại đúng câu nói gốc trong transcript), chỉnh sửa nếu cần và bấm **Xác nhận lưu CRM & Xuất bản nháp**.

---

## 4. Yêu cầu chức năng (Functional Requirements)

| ID | Tính năng | Mô tả chi tiết | Ưu tiên |
|---|---|---|---|
| **FR-01** | **Ghi âm / Tải file Audio** | Cho phép ghi âm trực tiếp trên web hoặc upload file ghi âm (`.mp3`, `.wav`, `.m4a`) gắn với một hồ sơ khách hàng cụ thể. | **P0** |
| **FR-02** | **ASR & Tách người nói (2–4 người)** | Chuyển giọng nói thành văn bản có mốc thời gian trong bối cảnh gặp trực tiếp **2–4 người** (1 Sales + 1–3 khách hàng đi cùng), xử lý tiếng ồn nền, nhận diện đúng thuật ngữ BĐS (mã căn, phân khu, tỷ/triệu, chiết khấu, ân hạn nợ gốc, tiền cọc, phí quản lý...) và phân biệt rõ vai trò **Sales** vs. **Khách hàng**. | **P0** |
| **FR-03** | **Trích xuất dữ liệu CRM (Mua bán & Thuê)** | Tự động phân loại giao dịch (**Mua bán** hay **Thuê**) và bóc tách đúng bộ trường chuẩn:<br>• *Chung:* Thông tin khách, mã căn quan tâm/chốt, nhu cầu, điểm lăn tăn, Next Action.<br>• *Mua bán:* Giá bán, chính sách chiết khấu, phương án vay ngân hàng/tiến độ thanh toán.<br>• *Thuê:* Giá thuê/tháng, tiền đặt cọc, thời hạn thuê, ngày nhận nhà, thỏa thuận nội thất & phí quản lý. | **P0** |
| **FR-04** | **Sinh nháp Phiếu cọc / Hợp đồng** | Tự động chọn đúng template theo loại giao dịch (**Phiếu đặt cọc / HĐ Mua bán** hoặc **HĐ Thuê căn hộ/nhà ở**) và điền dữ liệu trích xuất vào mẫu. | **P0** |
| **FR-05** | **Cảnh báo thiếu thông tin & Truy vết** | Đánh dấu đỏ các trường bắt buộc còn thiếu (ví dụ: CCCD, ngày thanh toán đợt 1) và cho phép click vào từng trường để đối chiếu câu thoại gốc trong transcript. | **P0** |
| **FR-06** | **Human-in-the-loop Review** | Cho phép Sales chỉnh sửa trực tiếp các trường trước khi bấm **Xác nhận lưu lên CRM** và tải file bản nháp (PDF/DOCX). | **P0** |
| **FR-07** | **Đối chiếu Knowledge Base** | Kiểm tra chéo thông tin Sales vừa báo (giá, chiết khấu) với bảng chính sách bán hàng mẫu để cảnh báo nếu có sai lệch. | **P1** |

### 4.2. Tổng quan 3 màn hình UX chính (Demo UX Overview)
1. **Màn hình 1 — Hồ sơ khách hàng (CRM Profile):** Hiển thị thông tin cơ bản, lịch sử tương tác cũ và nút **"+ Ghi âm buổi tư vấn"** / **"Tải file audio lên"**.
2. **Màn hình 2 — Không gian kiểm duyệt 2 cột (Review Workspace):**
   - *Cột trái:* Transcript đã tách vai (**Sales** vs. **Phía khách hàng**) gắn mốc thời gian.
   - *Cột phải:* Form CRM tự động điền theo loại giao dịch (Mua bán / Thuê) có mã màu độ tin cậy (Xanh = tự tin, Vàng = cần kiểm tra kỹ, Đỏ = thiếu thông tin). Click vào từng trường sẽ nhảy thẳng tới câu thoại gốc bên cột trái.
3. **Màn hình 3 — Bản nháp Phiếu cọc / Hợp đồng & Xác nhận:** Tự đổ dữ liệu vào template chuẩn, tô đỏ ô còn thiếu để Sales điền bổ sung trực tiếp và bấm **1 nút "Xác nhận lưu CRM & Xuất bản nháp"**.

### 4.3. Yêu cầu phi chức năng (Non-Functional Requirements)
- **Độ tin cậy trong môi trường thực tế:** Xử lý ổn định hội thoại tiếng Việt 2–4 người trong môi trường có tiếng ồn nền (nhà mẫu, thực địa) và lẫn thuật ngữ BĐS tiếng Anh.
- **Hiệu năng chấp nhận được (MVP):** Thời gian xử lý 1 đoạn audio 1–3 phút từ lúc tải lên đến khi ra Form CRM + Bản nháp hợp đồng dưới **15–30 giây** (không yêu cầu streaming real-time ở giai đoạn MVP).
- **Bảo mật & Tuân thủ dữ liệu (Data Security):** Bắt buộc xác nhận đồng ý ghi âm (Consent), tự động che ẩn số CCCD (PII Masking — Nghị định 13/2023/NĐ-CP), không lưu CCCD dạng rõ trong bộ nhớ cục bộ; bản demo chỉ dùng dữ liệu giả lập.
- **Khả năng sử dụng (Usability):** Sales rà soát và hoàn tất 1 phiên trong **≤ 3 bước chính**, có nút nhảy thẳng tới câu thoại gốc và nút **Khôi phục** khi sửa nhầm.

---

## 5. Phạm vi dự án (Scope — 5 tuần thực tập)

> [!IMPORTANT]
> Bám sát định hướng của anh lead: tập trung chứng minh **giá trị sản phẩm & trải nghiệm End-to-End** thay vì tối ưu hạ tầng hay benchmark nhiều model AI.

### Trong phạm vi (In Scope)
- **Loại giao dịch trọng tâm:** Hỗ trợ trọn vẹn 2 luồng **Mua bán** và **Cho thuê** BĐS (tự động nhận diện loại giao dịch từ hội thoại).
- **Bối cảnh ghi âm chính:** Cuộc gặp **trực tiếp (in-person) từ 2–4 người** tại sàn giao dịch, nhà mẫu hoặc thực địa (mô phỏng có tiếng ồn nền).
- Xây dựng **CRM Mock** mô phỏng giao diện hồ sơ khách hàng (tương tự Salesforce) tích hợp nút ghi âm / upload audio.
- Chạy trọn vẹn **End-to-End Happy Case**: Audio cuộc tư vấn → Transcript tách người nói → Form CRM tự điền → Bản nháp Phiếu cọc/Hợp đồng (Mua bán hoặc Thuê) → Nút Xác nhận lưu.
- Bộ dữ liệu mẫu (Knowledge Base giả lập cho 1 dự án BĐS cụ thể: bảng hàng mua bán & cho thuê 10–20 căn, chính sách bán hàng, 2 bộ mẫu Hợp đồng Mua bán & Hợp đồng Thuê).
- Bộ kịch bản kiểm thử thực tế (Eval Dataset gồm ~10 đoạn hội thoại trực tiếp 2–4 người cho cả 2 loại giao dịch Mua bán & Thuê, có kịch bản môi trường ồn).

### Ngoài phạm vi (Out of Scope)
- Không xử lý tích hợp tổng đài điện thoại (call center / VoIP) ở giai đoạn này — tập trung 100% vào gặp trực tiếp.
- Không tích hợp trực tiếp vào API Salesforce production nội bộ của VinHomes.
- Không tối ưu tốc độ xử lý thời gian thực (real-time streaming latency) hay so sánh benchmark giữa nhiều model AI.
- Không xử lý ký số pháp lý (e-signature) hoặc quy trình thanh toán ngân hàng thật.

---

## 6. Ràng buộc thực tế & Nguyên tắc an toàn (Edge Cases & Guardrails)

1. **Môi trường âm thanh thực tế & Phân vai 2–4 người:** Cuộc gặp diễn ra tại nhà mẫu, quán cà phê hoặc công trường (có tiếng ồn nền, nói chen). Hệ thống tập trung tách chính xác **2 nhóm vai chính: Sales vs. Phía khách hàng** (không cần phức tạp hóa định danh từng người thân đi cùng; người đứng tên hợp đồng được trích xuất từ câu chốt).
2. **Xử lý khách đổi ý giữa chừng (Chronological State Update):** Nếu khách ban đầu cân nhắc căn A hoặc hỏi thuê, nhưng cuối buổi chốt căn B hoặc chuyển sang mua, AI cập nhật theo trình tự thời gian — đưa lựa chọn cuối làm quyết định chính, đẩy phương án cũ vào mục *Lịch sử tham khảo*, đồng thời cho phép Sales đổi nhanh loại giao dịch bằng dropdown.
3. **Chuẩn hóa văn nói tiếng Việt về số tiền:** Tự động quy đổi cách nói tự nhiên (*"3 tỷ rưỡi"*, *"12 củ rưỡi"*, *"cọc năm chục"*) sang định dạng số chuẩn (`3.500.000.000 VNĐ`, `12.500.000 VNĐ`) theo đúng ngữ cảnh Mua bán vs. Cho thuê, kết hợp kiểm tra ngưỡng hợp lý (sanity check) với bảng hàng.
4. **Thỏa thuận bổ sung & Quà tặng miệng (Special Terms):** Mọi cam kết ngoài form cứng (tặng gói nội thất, hỗ trợ phí công chứng, sửa điều hòa trước bàn giao) đều được gom vào mục *Thỏa thuận bổ sung* để không sót quyền lợi khách hàng.
5. **Riêng tư, Minh bạch & Bảo vệ dữ liệu nhạy cảm (PII Masking — CCCD):**
   - Khuyến nghị Sales mở lời xin phép khách rõ ràng khi ghi âm và nhắc không đọc to số CCCD/tài khoản ngân hàng.
   - **Nếu khách lỡ đọc số CCCD (12 chữ số):** Hệ thống tự động che ẩn dạng `0010******78` trong Transcript & log, hiển thị ô CCCD trên CRM dưới dạng che dấu sao kèm nút **Ẩn/Hiện** và cờ vàng `Cần kiểm tra` (bắt buộc Sales đối chiếu từng số), đồng thời hỗ trợ xóa/ẩn audio gốc theo chính sách lưu trữ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP).
6. **Human-in-the-loop & Anti-Hallucination:** Mọi đầu ra đều ở trạng thái *Bản nháp (Draft)*, bắt buộc Sales rà soát (có trích dẫn câu thoại gốc cho trường tài chính) và bấm **Xác nhận**. Trường chưa được nhắc tới trong cuộc thoại phải để trống và gắn cờ đỏ `Thiếu thông tin`, tuyệt đối không tự đoán.

---

## 7. Tiêu chí thành công sơ bộ (Success Metrics)

| Nhóm chỉ số | Chỉ số đo lường | Mục tiêu định hướng (sẽ chuẩn hóa chi tiết ở Output 4) |
|---|---|---|
| **Hiệu quả vận hành (User Value)** | Thời gian nhập CRM & lên nháp phiếu cọc/HĐ | Giảm từ **15–30 phút/khách** xuống **< 3 phút** (chỉ cần rà soát & 1-click). |
| **Chất lượng trích xuất (AI Quality)** | Field Extraction Accuracy | Đạt **≥ 80–85%** với trường mô tả nhu cầu; **≥ 90–95%** với trường tài chính/mã căn (kèm duyệt tay). |
| **An toàn & Tin cậy (Safety)** | Hallucination Rate (tự bịa thông tin) | **< 5%** trên bộ kịch bản kiểm thử thực tế (có các tình huống cố tình thiếu thông tin). |
| **Khả năng tách giọng & Phân loại** | Role & Intent Accuracy (2–4 người, có ồn) | Phân biệt đúng vai **Sales vs. Khách** và đúng loại giao dịch (**Mua bán vs. Thuê**). |

---

## 8. Liên kết sang 3 Output tiếp theo (Lộ trình 5 tuần)

| Tuần | Output | Trọng tâm triển khai từ PRD này |
|---|---|---|
| **Tuần 1** | **Output 1: PRD** | Chốt PRD & Present ý tưởng, xác nhận bài toán và `use case` với anh lead. |
| **Tuần 2–3** | **Output 2: Product Spec** | Đặc tả chi tiết kiến trúc cấu phần: Pipeline ASR + Diarization, cấu trúc Knowledge Base BĐS, Agent Skills (Sale Consultant, Contract Drafter), Schema CRM & Template Hợp đồng, Luồng tích hợp. |
| **Tuần 3–5** | **Output 3: End-to-End Demo** | Dựng Web Demo (có link truy cập được cho anh lead/Trung/Khôi tự bấm thử End-to-End). Present bản sơ bộ cuối Tuần 3, hoàn thiện cuối Tuần 5. |
| **Tuần 4–5** | **Output 4: Evaluation Report** | Xây bộ **Eval Metrics** có cơ sở giải trình (ví dụ: Field Extraction Accuracy, Hallucination Rate, Diarization trong môi trường ồn) và chạy đo thực tế trên ~10 file hội thoại mẫu để báo cáo cuối Tuần 5. |
