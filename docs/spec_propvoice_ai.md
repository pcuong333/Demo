# Product Specification: PropVoice AI (Output 2 — Tuần 2–3)

> [!NOTE]
> Tài liệu đặc tả kỹ thuật & nghiệp vụ chi tiết từ [prd_real_estate_asr.md](file:///C:/Users/Admin/.gemini/antigravity/brain/748a44e8-a8f0-4b31-b17a-5cf01a09ed5f/prd_real_estate_asr.md), liệt kê đầy đủ các cấu phần (`elements`), luồng tích hợp, schema dữ liệu và quy tắc xử lý để xây dựng **Demo End-to-End (Output 3)**.

---

## 1. Kiến trúc tổng thể & Luồng dữ liệu (System Architecture)

```mermaid
flowchart TD
    A["1. CRM Mock UI (Màn hình Hồ sơ khách)"] -->|"Audio (.wav/.mp3/.m4a) + customer_id"| B["2. ASR & Diarization Engine"]
    B -->|"Timestamped Transcript (Speaker 1..4)"| C["3. AI Agent Orchestrator"]
    
    subgraph KB["Knowledge Base & Templates"]
        KB1["Bảng hàng mẫu (Mua bán & Cho thuê)"]
        KB2["Chính sách bán hàng (3 gói ưu đãi)"]
        KB3["Từ điển thuật ngữ & Quy đổi văn nói BĐS"]
        KB4["2 Template (Phiếu cọc Mua bán / HĐ Thuê)"]
    end

    KB <-->|"Tool Calls (Lookup / Verify)"| C
    A -.->|"Lịch sử khách cũ (CRM Context)"| C
    C -->|"Structured CRM Draft JSON + Evidence Links"| D["4. Review Workspace UI (2 cột)"]
    C -->|"Contract Draft HTML/Markdown + Missing Flags"| E["5. Contract Preview UI"]
    D --> F["6. Human-in-the-loop Confirm (1-Click)"]
    E --> F
    F -->|"Commit Deal + Export PDF/DOCX"| G["CRM Mock Database"]
```

---

## 2. Đặc tả các cấu phần AI Agent (Agent Elements)

Để sản phẩm chạy được đúng nghiệp vụ BĐS (không chỉ chuyển giọng nói thành văn bản thô), AI Agent được chia thành **3 nhóm cấu phần chính**:

### 2.1. Agent Skills (4 kỹ năng cốt lõi)

| Skill | Đầu vào | Nhiệm vụ xử lý | Đầu ra |
|---|---|---|---|
| **Skill 1: Role Mapper** | Raw Transcript (2–4 speakers) | Dựa vào ngữ cảnh lời nói (người giới thiệu dự án/bảng hàng vs. người hỏi mua/thuê) để gán nhãn chuẩn thành `SALES` và `CUSTOMER_1..N`. | Transcript đã chuẩn hóa vai trò + mốc thời gian (`mm:ss`). |
| **Skill 2: Chronological Extractor** | Transcript đã gán vai + CRM Context cũ | Phân loại loại giao dịch (`SALE` hoặc `RENT`), theo dõi diễn biến theo **trình tự thời gian** (nếu đổi căn/đổi ý lấy quyết định chốt cuối), quy đổi văn nói tiền tệ (*"3 tỷ rưỡi" → `3500000000`*), gom cam kết miệng vào `special_terms`. | Structured CRM Draft JSON kèm `evidence_quote`, `timestamp`, `confidence`. |
| **Skill 3: Policy & Sanity Checker** | CRM Draft JSON + Knowledge Base | Đối chiếu mã căn, giá niêm yết và mức chiết khấu với Bảng hàng & Chính sách bán hàng. Phát hiện lệch giá bất thường hoặc báo sai chiết khấu. | Danh sách `warnings[]` (cảnh báo vàng/đỏ). |
| **Skill 4: Contract Drafter** | CRM Draft JSON + 2 Templates | Tự chọn mẫu **Phiếu đặt cọc Mua bán** hoặc **HĐ Cho thuê**, điền biến `{{field}}`, gắn thẻ `<missing>` cho các trường bắt buộc chưa có trong hội thoại. | Bản nháp tài liệu sẵn sàng chỉnh sửa & xuất file. |

### 2.2. Agent Tools & Luồng tích hợp CRM Mock (mô phỏng Salesforce)

| Tool / API | Mô tả chức năng | Thời điểm gọi |
|---|---|---|
| `get_customer_profile(customer_id)` | Lấy tên, SĐT, lịch sử trao đổi cũ của khách trên CRM Mock. | Trước khi chạy Extractor (nạp context). |
| `search_inventory_kb(query)` | Tra cứu mã căn, diện tích, giá niêm yết từ Bảng hàng mẫu (hỗ trợ tìm theo tên gọi tắt như *"2 ngủ tòa S2"*). | Trong bước Extractor & Policy Checker. |
| `get_sales_policy(policy_type)` | Tra cứu chiết khấu, tỷ lệ vay và thời gian ân hạn nợ gốc chuẩn. | Trong bước Policy Checker. |
| `save_crm_draft(customer_id, payload)` | Lưu bản nháp trích xuất vào trạng thái `DRAFT` (chưa ghi đè dữ liệu chính thức). | Ngay sau khi AI xử lý xong. |
| `commit_crm_and_export(draft_id, edited_data)` | Lưu chính thức dữ liệu Sales đã duyệt vào CRM Mock, cập nhật pipeline stage và sinh file tải về (PDF/DOCX). | **Chỉ chạy khi Sales bấm nút "Xác nhận"**. |

### 2.3. Knowledge Base mẫu (Dữ liệu giả lập cho Demo)

Giả lập cho 1 dự án mẫu (ví dụ: **VinHomes Demo Park**):
- **Bảng hàng mẫu (`inventory.json` — 15 căn):**
  - 9 căn **Mua bán**: Studio (~1,8 tỷ), 1PN+ (~2,5 tỷ), 2PN (~3,5–4,2 tỷ), 3PN (~5,5 tỷ) thuộc tòa `S1`, `S2`.
  - 6 căn **Cho thuê**: Studio (7–8 triệu/tháng), 1PN+ (9–11 triệu/tháng), 2PN (12–16 triệu/tháng), ghi rõ tình trạng nội thất (*Cơ bản / Full nội thất*) và phí quản lý.
- **Chính sách bán hàng (`policies.json` — 3 gói):**
  1. `TTS_100`: Thanh toán sớm 100% — Chiết khấu **8%**.
  2. `TIEN_DO`: Thanh toán theo tiến độ chuẩn — Chiết khấu **2%**.
  3. `VAY_70`: Vay ngân hàng tối đa **70%** — Hỗ trợ lãi suất 0% & ân hạn nợ gốc **18 tháng**.
- **Từ điển chuẩn hóa văn nói (`normalization_rules`):**
  - *"tỏi / tỷ"* → `× 1.000.000.000`; *"tỷ rưỡi"* → `1.500.000.000`
  - *"củ / chai / triệu"* → `× 1.000.000`; *"mười hai củ rưỡi"* → `12.500.000`
  - *"năm chục / một trăm"* → đối chiếu ngữ cảnh: trong `SALE` cọc = `50.000.000 / 100.000.000 VNĐ`; trong `RENT` = kiểm tra ngưỡng giá thuê trong KB.

---

## 3. Đặc tả Schema Dữ liệu (Data Schemas)

### 3.1. Schema Transcript đầu ra từ ASR + Role Mapper
```json
{
  "session_id": "sess_20261223_001",
  "customer_id": "cus_102",
  "duration_sec": 780,
  "speaker_count": 3,
  "segments": [
    {
      "id": "seg_01",
      "speaker_raw": "SPEAKER_01",
      "speaker_role": "SALES",
      "start_sec": 12.4,
      "end_sec": 18.9,
      "text": "Dạ căn S2.05 tầng 12 hai phòng ngủ giá niêm yết 3 tỷ rưỡi, nếu anh chị thanh toán sớm được chiết khấu 8% ạ."
    },
    {
      "id": "seg_02",
      "speaker_raw": "SPEAKER_02",
      "speaker_role": "CUSTOMER_1",
      "start_sec": 19.2,
      "end_sec": 24.5,
      "text": "Ừ thế chốt căn S2.05 đi em, anh vay ngân hàng 70% chứ không trả thẳng đâu."
    }
  ]
}
```

### 3.2. Schema Kết quả Trích xuất CRM (`crm_draft_payload`)
Mọi trường quan trọng đều bọc trong cấu trúc **Traceable Field** để phục vụ tính năng click-to-evidence và kiểm duyệt:

```json
{
  "transaction_type": "SALE",
  "intent_history_note": "Khách ban đầu hỏi thuê 1 năm, sau chuyển sang mua vay 70%",
  "common_fields": {
    "customer_name": { "value": "Nguyễn Văn Minh", "status": "filled", "confidence": 0.96, "evidence_seg_id": "seg_04" },
    "phone": { "value": "0912345678", "status": "filled", "confidence": 0.99, "evidence_seg_id": "crm_existing" },
    "id_number_cccd": { "value": null, "status": "missing", "confidence": 0.0, "evidence_seg_id": null },
    "unit_code": { "value": "S2.05-1208", "status": "review", "confidence": 0.91, "evidence_seg_id": "seg_02" },
    "considered_units": ["S1.02-0803"],
    "objections": ["Lo ngại lãi suất thả nổi sau 18 tháng"],
    "next_action": "Gửi bảng tính dòng tiền vay ngân hàng trước 20h tối nay",
    "special_terms": ["Hỗ trợ phí công chứng", "Tặng gói tư vấn nội thất"]
  },
  "sale_fields": {
    "listed_price_vnd": { "value": 3500000000, "status": "review", "confidence": 0.92, "evidence_seg_id": "seg_01" },
    "payment_policy": { "value": "VAY_70", "status": "filled", "confidence": 0.95, "evidence_seg_id": "seg_02" },
    "discount_percent": { "value": 0, "status": "filled", "confidence": 0.90, "evidence_seg_id": "kb_policy" },
    "deposit_amount_vnd": { "value": 50000000, "status": "review", "confidence": 0.88, "evidence_seg_id": "seg_15" },
    "expected_sign_date": { "value": null, "status": "missing", "confidence": 0.0, "evidence_seg_id": null }
  },
  "rent_fields": null,
  "policy_warnings": [
    {
      "field": "discount_percent",
      "severity": "warning",
      "message": "Sales có nhắc chiết khấu 8% nhưng khách chọn gói Vay 70% (chính sách VAY_70 không áp dụng chiết khấu 8%). Cần xác nhận lại với khách."
    }
  ]
}
```

> [!TIP]
> Khi `transaction_type` là `"RENT"`, đối tượng `sale_fields` sẽ là `null` và `rent_fields` chứa các trường: `monthly_rent_vnd`, `deposit_months`, `payment_cycle_months`, `lease_duration_months`, `handover_date`, `furniture_status`, `management_fee_payer`.

---

## 4. Đặc tả 2 Mẫu Tài liệu Đầu ra (Templates)

Hệ thống tự động chọn 1 trong 2 template dựa trên `transaction_type`:

| Loại giao dịch | Tên mẫu | Các trường bắt buộc (nếu `null` → tô viền đỏ `<MISSING>`) |
|---|---|---|
| **Mua bán (`SALE`)** | **Phiếu đặt cọc / Thỏa thuận mua bán căn hộ** | Họ tên người đứng tên, SĐT, Số CCCD, Mã căn hộ, Giá bán chốt (bằng số & chữ), Gói chính sách thanh toán, Số tiền đặt cọc, Ngày dự kiến ký HĐMB, Thỏa thuận bổ sung. |
| **Cho thuê (`RENT`)** | **Hợp đồng cho thuê căn hộ** | Họ tên bên thuê, SĐT, Số CCCD, Mã căn hộ, Giá thuê/tháng, Tiền đặt cọc, Kỳ thanh toán, Thời hạn thuê, Ngày bàn giao nhà, Hiện trạng nội thất & bên chịu phí quản lý, Thỏa thuận bổ sung. |

**Quy tắc hiển thị trên bản nháp:**
- Trường đã điền (`filled`): hiển thị chữ thường.
- Trường tài chính/mã căn (`review`): tô nền vàng nhạt để Sales liếc nhanh kiểm tra lại.
- Trường thiếu (`missing`): hiển thị ô input viền đỏ `[Cần bổ sung: Số CCCD]` cho phép Sales gõ trực tiếp ngay trên văn bản.

---

## 5. Đặc tả Chi tiết 3 Màn hình UI/UX (Screen-by-Screen Spec)

### Màn hình 1: Hồ sơ Khách hàng (CRM Profile Mock)
- **Bố cục:** Header hiển thị Tên khách, SĐT, Stage hiện tại (*Mới / Đang tư vấn / Sắp chốt cọc / Đã chốt*).
- **Khu vực chính:**
  - Cùng một ô xác nhận Consent bắt buộc cho ba nguồn audio thật: **Ghi âm gặp trực tiếp (Micro)**, **Họp online trên trình duyệt (âm thanh tab + Micro)** và **Tải bản ghi có sẵn** (Zoom / MS Teams / điện thoại).
  - Luồng Micro và họp online có trạng thái nguồn đang thu, thời lượng, **Tạm dừng / Tiếp tục**, **Dừng & Trích xuất** và **Hủy bỏ**. Hủy bỏ phải loại bỏ các chunk audio, không gửi xử lý.
  - Luồng họp online dùng `getDisplayMedia` để người dùng chọn tab, chỉ trộn track âm thanh tab với Micro vào luồng audio của `MediaRecorder`; track video được dừng ngay, không ghi hay lưu hình ảnh màn hình. Nếu không có track audio, báo rõ cần bật **Chia sẻ âm thanh tab** và gợi ý tải bản ghi lên. Chỉ hỗ trợ các trình duyệt/môi trường cung cấp audio track cho tab; cần kiểm tra thực tế trên từng trình duyệt.
  - File upload chấp nhận audio tối đa **20 MB / 30 phút**, kiểm tra định dạng và thời lượng trước xử lý.
  - Có sẵn 2–3 nút **"Dùng file mẫu (Sample Audio)"** (1 mẫu Mua bán, 1 mẫu Cho thuê) để người chấm bài bấm chạy thử End-to-End trong 1 click không cần tự chuẩn bị file.
  - Danh sách lịch sử các buổi gặp & bản nháp hợp đồng đã lưu trước đó.

### Màn hình 2: Không gian Kiểm duyệt 2 cột (Review Workspace)
- **Thanh trên cùng:** Badge loại giao dịch (có Dropdown cho phép Sales đổi tay `Mua bán` ↔ `Cho thuê`), hộp cảnh báo `policy_warnings` (nếu có), và bộ đếm *"Còn X trường thiếu thông tin"*.
- **Cột trái (45% chiều rộng) — Transcript:**
  - Thanh phát lại audio (Audio Player) đồng bộ mốc thời gian.
  - Danh sách lời thoại gắn tag màu khác nhau cho `SALES` và `CUSTOMER`.
- **Cột phải (55% chiều rộng) — Form CRM:**
  - Chia theo nhóm (*Thông tin chung*, *Chi tiết giao dịch*, *Thỏa thuận bổ sung*, *Next Action*).
  - **Tương tác Traceability:** Click vào icon nguồn (hoặc vào trường bất kỳ) ở cột phải → Cột trái tự cuộn (`scrollIntoView`) và highlight vàng đúng câu thoại gốc `evidence_seg_id`.

### Màn hình 3: Xem nháp Hợp đồng & Xác nhận (Contract Preview & Commit)
- Hiển thị bản xem trước tài liệu định dạng giống văn bản thật (Phiếu đặt cọc / HĐ Thuê).
- Các ô đỏ `missing` cho phép click nhập trực tiếp (đồng bộ ngược lại Form CRM).
- Nút **`Xác nhận lưu CRM & Xuất bản nháp`**:
  - Nếu còn trường bắt buộc bị thiếu → hiện popup nhắc *"Còn X trường chưa điền, bạn vẫn muốn lưu nháp?"*.
  - Khi xác nhận → cập nhật trạng thái lên CRM Mock, hiện thông báo thành công và cho tải file (`.docx` / `.pdf` hoặc in trình duyệt).

---

## 6. Quy tắc Xử lý Lỗi & Edge Cases (Guardrails kỹ thuật)

| Tình huống | Quy tắc xử lý trong hệ thống |
|---|---|
| **Khách đổi ý giữa chừng** | Prompt yêu cầu LLM duyệt transcript từ đầu tới cuối, chỉ giữ quyết định được xác nhận sau cùng cho trường chính; phương án cũ đẩy vào `considered_units` / `intent_history_note`. |
| **Thiếu thông tin bắt buộc** | Bắt buộc trả `value: null`, `status: "missing"`. Không cho phép LLM suy đoán CCCD, ngày ký hay số tiền cọc. |
| **Âm thanh ồn / ASR nhận diện kém** | Nếu `confidence < 0.75` ở các trường số tiền/mã căn → tự động gắn `status: "review"` (tô vàng) yêu cầu Sales nghe lại đoạn audio tương ứng. |
| **Audio dài nhiều tán gẫu** | System prompt hướng dẫn AI bỏ qua hội thoại xã giao (*small talk*) và chỉ trích xuất thực thể liên quan đến giao dịch BĐS. |
| **Khách lỡ đọc số CCCD (PII)** | Bắt buộc tích **Xác nhận đồng ý ghi âm (Consent)** trước khi ghi/tải audio thật. Tự động chạy regex che chuỗi 12 số (CCCD) / 9 số (CMND) trên Transcript dạng `0010******78`, ô CCCD mặc định che dấu sao kèm nút con mắt, và **tự động che/lọc CCCD & `blob:` URL trước khi lưu `localStorage`** (bản Production chuyển API Key & xử lý audio về Backend Proxy + tự xóa audio sau 7–30 ngày). |
| **Đối chiếu nghiệp vụ xác định (Rule Engine)** | Không chỉ dựa vào prompt AI: chạy `policyValidator.ts` real-time trực tiếp trên `knowledgeBase.ts` để **chặn xác nhận** nếu căn đang ở trạng thái *Đang giữ chỗ*, lệch loại giao dịch Bán/Thuê, lệch giá niêm yết (>1%), xung đột chính sách chiết khấu, hoặc sai công thức giá sau chiết khấu. |
| **Phân biệt nguồn chứng cứ & Bản nháp** | Mỗi trường gắn rõ `source_type` & `agreement_status` (*Khách đã chốt* vs. *Sales đề xuất* vs. *AI đối chiếu KB*). Gắn badge `DEMO DỮ LIỆU MẪU` vs. `AI XỬ LÝ AUDIO THẬT` và banner `BẢN NHÁP THAM KHẢO — KHÔNG DÙNG KÝ KẾT GIAO DỊCH` trên màn hình hợp đồng. |
| **Lỗi kết nối / File lỗi** | Kiểm tra dung lượng file (≤ 20 MB cho demo trình duyệt), hiển thị thông báo lỗi thân thiện kèm nút thử lại; giữ nguyên file audio đã chọn. |
| **Họp online / Screen Share** | Chỉ dùng `getDisplayMedia` để lấy audio tab đã được người dùng chọn và trộn với Micro; dừng track video ngay, không lưu hình ảnh. Nếu không có audio track hoặc người dùng chọn nguồn không phải tab (khi trình duyệt cung cấp thông tin này), dừng luồng và hướng dẫn chọn lại / tải bản ghi. Khi người dùng dừng chia sẻ hoặc đổi khách hàng, dừng thu và không lưu âm thanh ngoài ý muốn. |

---

## 7. Đề xuất Tech Stack gọn nhẹ cho Demo (Output 3 — Tuần 3–5)

> [!TIP]
> Ưu tiên **dựng nhanh, ổn định, gửi 1 link là anh lead / Trung / Khôi bấm thử End-to-End được ngay** (đúng yêu cầu không đặt nặng tối ưu hạ tầng).

- **Frontend (CRM Mock + Review Workspace + Contract Preview):** Web app đơn giản bằng **Next.js / React** (hoặc Vite + React + TailwindCSS) — deploy lên Vercel/GitHub Pages hoặc chạy qua Google AI Studio.
- **ASR + AI Agent Pipeline:** Sử dụng API **Gemini Multimodal** (nhận trực tiếp file audio để vừa tạo timestamped transcript tách người nói, vừa chạy Structured Output JSON theo Schema Mục 3.2 kết hợp Knowledge Base JSON trong context) — cực nhanh gọn cho MVP 5 tuần và không phải ghép nhiều dịch vụ rời rạc.
- **Lưu trữ CRM Mock:** JSON / `localStorage` (đã qua bộ lọc `storageSanitizer.ts` che sâu PII & xóa `blob:` URL) để lưu lịch sử khách hàng xuyên suốt buổi demo.

---

## 8. Tiêu chí Nghiệm thu & Kịch bản Kiểm thử (Acceptance Criteria & Test Scenarios)

| ID | Tính năng | Tiêu chí Nghiệm thu (Acceptance Criteria) | Kịch bản kiểm thử (Happy / Failure Path) |
|---|---|---|---|
| **AC-01** | **Thu âm & Consent (`FR-01`)** | Không cho phép Ghi âm Micro, Thu âm Tab họp Online hoặc Tải file khi chưa tích Consent; tự reset Consent khi đổi khách hàng; từ chối file sai định dạng, > 20 MB hoặc > 30 phút. | • *Happy:* Tích Consent → ghi âm/tạm dừng/dừng → chuyển sang Review.<br>• *Failure:* Quên tích chia sẻ âm thanh tab hoặc upload file > 20 MB → hiện báo lỗi rõ ràng, không treo UI. |
| **AC-02** | **ASR & Tách vai (`FR-02`)** | Tạo Transcript có mốc thời gian, tách rõ vai `SALES` vs. `CUSTOMER_*`; click vào câu thoại hoặc nút **Câu gốc** phát đúng giây audio tương ứng. | • *Happy:* Chạy Mẫu 1 (3 người) & Mẫu 2 (2 người) → bấm **Câu gốc** phát đúng đoạn nói giá/mã căn. |
| **AC-03** | **Trích xuất & Đồng thuận (`FR-03`)** | Tự phân loại `SALE`/`RENT`, quy đổi văn nói tiền tệ, không tự gán `agreed` nếu câu chứng cứ là câu hỏi hoặc lời của `SALES`. | • *Auto Test (`npm test` #4):* Câu hỏi khách → `unconfirmed`; nguồn gán nhầm `SALES` → ép về `proposed_by_sales`; câu chốt rõ của khách → `agreed`. |
| **AC-04** | **Bảo vệ PII — CCCD (`FR-05`)** | Tự che 12 số CCCD (liền, dấu cách, dấu gạch) & 9 số CMND trên Transcript; không che nhầm tiền VNĐ; xóa sạch CCCD gốc (`original_value`) và che toàn bộ trường văn bản trước khi lưu `localStorage`. | • *Auto Test (`npm test` #1, #2, #3):* Kiểm tra `maskPiiInText` và `sanitizeCustomersForStorage` thật trên 7 vị trí chuỗi khác nhau. |
| **AC-05** | **KB Rule Engine (`FR-07`)** | Chặn xác nhận ở Màn hình 3 khi căn đang giữ chỗ (`S2.06-0904`), sai loại giao dịch Bán/Thuê, lệch giá niêm yết (>1%), xung đột chiết khấu, hoặc sai công thức giá sau chiết khấu. | • *Auto Test (`npm test` #5–#10):* Xác minh 100% lỗi `error` bị bắt và chặn; mẫu hợp lệ có 0 lỗi chặn. |
| **AC-06** | **Bản nháp & Vòng lặp CRM (`FR-04`, `FR-06`)** | Tự chọn đúng mẫu Mua bán/Thuê, hiển thị banner `BẢN NHÁP — KHÔNG CÓ GIÁ TRỊ PHÁP LÝ`, cho điền trực tiếp ô thiếu, tạo Follow-up Task & ghi Audit Log khi xác nhận. | • *Happy:* Điền nốt CCCD trên bản nháp → bấm Xác nhận → cập nhật Stage CRM, ghi Audit Log & tải được file `.doc`. |
