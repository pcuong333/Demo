# Kịch bản Thuyết trình Tuần 1 & Q&A Dự phòng — PropVoice AI

> **Bối cảnh:** Review Gate Tuần 1 — Chương trình **AI Thực chiến Batch 5 (AI 20K)** tại **VSF**  
> **Mục tiêu:** Chốt **Use Case Proposal & PRD (Output 1)** với Mentor trước khi hoàn thiện đặc tả và chạy đánh giá thực nghiệm.  
> **Thời lượng đề xuất:** **10–12 phút trình bày** + **5–10 phút Q&A & chốt phạm vi**.  
> **File trình chiếu đi kèm:** [PropVoice_AI_Slide_Tuan1_ReviewGate_ChinhSua.pptx](file:///C:/Users/Admin/OneDrive/Desktop/Demo/docs/PropVoice_AI_Slide_Tuan1_ReviewGate_ChinhSua.pptx)

---

## 1. Phân bổ thời gian gợi ý

| Phần | Slide | Thời lượng | Mục tiêu chính |
|---|---|---|---|
| Mở đầu | Slide 1 | ~0,5 phút | Giới thiệu tên dự án, vai trò PM Intern & mục tiêu buổi Review Gate |
| Bối cảnh & Bài toán | Slide 2–3 | ~2,5 phút | Chứng minh nhu cầu thật, nêu rõ 2 Persona & 3 Pain Points |
| Giải pháp & UX Flow | Slide 4–5 | ~2,5 phút | Làm rõ vì sao cần Voice AI (4/5 năng lực) & 3 màn hình End-to-End |
| Phạm vi & Rào chắn | Slide 6–7 | ~2,5 phút | Khóa chặt In/Out-of-Scope & 6 Guardrails bảo mật/nghiệp vụ |
| Metrics & Lộ trình | Slide 8–9 | ~2 phút | Trình bày cơ sở chọn ngưỡng KPI & tiến độ 5 tuần minh bạch |
| Xin chốt Review Gate | Slide 10 | ~1 phút | Hỏi 3 điểm cụ thể để Mentor xác nhận |

---

## 2. Dàn ý & lời dẫn thuyết trình từng Slide

### Slide 1 — Trang bìa (~30 giây)
- **Ý chính:** Chào Mentor, giới thiệu dự án cá nhân **PropVoice AI** và mục tiêu chốt **Use Case Proposal & PRD (Output 1)**.
- **Lời dẫn gợi ý:**  
  *"Chào anh/chị Mentor. Hôm nay em xin trình bày đề xuất dự án cá nhân **PropVoice AI** — Trợ lý Voice AI ghi âm tư vấn Bất động sản và tự động hóa CRM cùng bản nháp hợp đồng. Mục tiêu buổi Review Gate Tuần 1 là thống nhất bài toán thực tế, giá trị Voice AI, phạm vi MVP 5–6 tuần và bộ chỉ số đánh giá trước khi em bước sang giai đoạn hoàn thiện đặc tả và kiểm thử thực tế."*

### Slide 2 — Bối cảnh kinh doanh & Cơ hội (~1 phút)
- **Ý chính:** Quy mô tư vấn lớn ở Vingroup/VinHomes; cơ hội kéo thời gian nhập CRM & soạn nháp từ **15–30 phút xuống < 3 phút**, tiết kiệm **1–1,5 giờ/ngày/Sales**.
- **Lời dẫn gợi ý:**  
  *"Trong hệ sinh thái Vingroup/VinHomes, đội ngũ Sales và đại lý tư vấn hàng chục nghìn lượt mỗi tuần tại nhà mẫu, sàn giao dịch và thực địa. Sau mỗi buổi gặp 30–60 phút, Sales thường tốn thêm 15–30 phút để nhớ lại, gõ CRM và lên nháp phiếu cọc. Nếu rút thao tác này xuống dưới 3 phút, mỗi Sales tiết kiệm trung bình 1–1,5 giờ mỗi ngày để tập trung chốt khách mới, đồng thời giúp pipeline CRM sạch và giảm hồ sơ bị trả lại."*

### Slide 3 — Bài toán thực tế & User Personas (~1,5 phút)
- **Ý chính:** Nhấn mạnh **Minh Anh (Sales Executive — Primary)** và **Hoàng Hà (Sales Admin — Secondary)** cùng 3 hệ quả thực tế.
- **Lời dẫn gợi ý:**  
  *"Em chọn 2 chân dung người dùng sát thực tế nhất: Primary User là bạn Minh Anh, Sales di chuyển liên tục, gặp 3–5 khách/ngày nên không thể vừa tư vấn vừa gõ máy; Secondary User là chị Hoàng Hà, Sales Admin cần hồ sơ đủ thông tin và đúng chính sách để duyệt cọc. Ba nỗi đau lớn nhất là: (1) nhập tay mất thời gian và dễ sót cam kết miệng, (2) sai thông số nhạy cảm như mã căn, giá, CCCD khiến phải sửa nhiều vòng, và (3) CRM thiếu ngữ cảnh nên quản lý khó dự báo doanh số."*

### Slide 4 — Giải pháp Voice AI & Giá trị so với cách làm cũ (~1,5 phút)
- **Ý chính:** So sánh trực diện thủ công vs. PropVoice AI; chỉ ra **4/5 năng lực Voice AI** theo khung VSF.
- **Lời dẫn gợi ý:**  
  *"So với biểu mẫu hay ghi chú tay truyền thống, PropVoice AI giải quyết thẳng từ nguồn dữ liệu là cuộc hội thoại thực tế. Sales chỉ cần tư vấn tự nhiên, hệ thống sẽ kết hợp 4 năng lực Voice AI theo khung của VSF: STT để chuyển thoại và tách vai 2–4 người, Voice Understanding để hiểu ý định Mua/Thuê và văn nói tiền tệ, Speech Analytics để bóc trường CRM gắn bằng chứng, và TTS để sinh audio mẫu tự nhiên khi demo mà không đụng dữ liệu thật."*

### Slide 5 — Luồng trải nghiệm End-to-End & 3 màn hình UX (~1 phút)
- **Ý chính:** 6 bước nghiệp vụ gói gọn trong **3 màn hình** để Sales hoàn tất nhanh trong **≤ 3 bước chính**.
- **Lời dẫn gợi ý:**  
  *"Trải nghiệm 6 bước được gói gọn trong 3 màn hình. Màn hình 1 là Hồ sơ CRM có xác nhận Consent ghi âm. Điểm nhấn nằm ở Màn hình 2 — Review Workspace 2 cột: bên trái là Transcript có audio để tua nghe đối chiếu, bên phải là Form CRM tô màu độ tin cậy Xanh–Vàng–Đỏ; bấm nút 'Câu gốc' là nhảy thẳng tới đúng giây thoại. Màn hình 3 tự đổ vào bản nháp Phiếu cọc hoặc HĐ Thuê, tô đỏ ô thiếu để bổ sung trước khi bấm 1-click xác nhận."*

### Slide 6 — Yêu cầu chức năng (FR-01 → FR-07) & Phạm vi MVP (~1,5 phút)
- **Ý chính:** Rõ ưu tiên **P0 (`FR-01..06`)** vs. **P1 (`FR-07`)**; khóa cứng **In-Scope** và **Out-of-Scope**.
- **Lời dẫn gợi ý:**  
  *"Bám sát nguyên tắc MVP-focused, em tách 6 tính năng P0 bắt buộc để khép kín luồng End-to-End và FR-07 đối chiếu Knowledge Base là P1. Phần Out-of-Scope em cắt dứt khoát: chưa tích hợp tổng đài VoIP, không nối API Salesforce production nội bộ, không tối ưu streaming real-time hay ký số pháp lý trong 5–6 tuần này để dồn lực làm chắc trải nghiệm lõi trên dữ liệu giả lập."*

### Slide 7 — An toàn, Bảo mật & Edge Cases (~1 phút)
- **Ý chính:** 6 rào chắn từ PRD; minh bạch rõ prototype dùng dữ liệu giả lập và chưa thay thế backend bảo mật production.
- **Lời dẫn gợi ý:**  
  *"Vì BĐS liên quan trực tiếp đến tiền tỷ và thông tin cá nhân, em thiết kế sẵn 6 rào chắn ngay từ PRD: xác nhận Consent theo từng khách; tự động che số CCCD 12 số (kể cả có dấu cách) theo tinh thần Nghị định 13/2023; tách rõ nhãn 'Khách đã chốt' với 'Sales đề xuất'; xử lý khách đổi ý và văn nói tiền tệ; kiểm tra bảng hàng bằng quy tắc xác định; và giữ Human-in-the-loop với nhãn Bản nháp. Em cũng nói rõ: bản prototype hiện gọi API từ trình duyệt để kiểm chứng UX — khi triển khai thật bắt buộc cần backend bảo mật."*

### Slide 8 — Tiêu chí thành công (Success Metrics) (~1 phút)
- **Ý chính:** Đưa ra ngưỡng KPI kèm **cơ sở giải trình**, nhấn mạnh đây là mục tiêu sơ bộ sẽ đo kiểm trên hội thoại thật ở Tuần 5.
- **Lời dẫn gợi ý:**  
  *"Em đề xuất 4 nhóm chỉ số kèm lý do chọn ngưỡng: thời gian nhập CRM & soạn nháp dưới 3 phút để đủ nhanh dùng tại hiện trường; độ chính xác phân tầng — trường tài chính và mã căn đặt ≥90–95% vì rủi ro cao; tỷ lệ bịa thông tin dưới 5% với nguyên tắc thà để trống báo đỏ còn hơn đoán sai; và độ chuẩn tách vai để không biến lời chào giá thành cam kết chốt. Các con số này sẽ được kiểm chứng cụ thể trên ~10 đoạn hội thoại thật ở Output 4."*

### Slide 9 — Lộ trình 5–6 tuần & Tiến độ hiện tại (~1 phút)
- **Ý chính:** Bám sát 2 Sprint VSF; minh bạch tiến độ đã dựng sớm bản Prototype dùng dữ liệu giả.
- **Lời dẫn gợi ý:**  
  *"Lộ trình bám đúng 5 tuần và 2 Sprint thực chiến của AI 20K. Hiện tại em đã xong Use Case Proposal và PRD cho Review Gate Tuần 1, đồng thời chủ động làm trước bản Spec v1 và Prototype Web Demo bằng dữ liệu giả để anh/chị dễ hình dung luồng hoạt động. Trọng tâm ở Sprint 2 là thu thập khoảng 10 đoạn hội thoại thật có tiếng ồn và tình huống khó để đánh giá khách quan trong Evaluation Report."*

### Slide 10 — Review Gate Tuần 1 & Xin ý kiến Mentor (~1 phút)
- **Ý chính:** Đọc thẳng 3 câu hỏi cần chốt để buổi họp ra quyết định cụ thể.
- **Lời dẫn gợi ý:**  
  *"Em xin chốt bằng 3 câu hỏi nhờ anh/chị Mentor xác nhận để khóa PRD: (1) Phạm vi 2 luồng Mua bán/Cho thuê, gặp trực tiếp 2–4 người và danh sách Out-of-Scope đã hợp lý chưa? (2) Bộ tính năng P0/P1 cùng cơ chế che CCCD và KB giả lập đã đủ sát thực tế chưa? (3) Anh/chị góp ý thêm kịch bản khó hoặc ngưỡng chỉ số nào cho bộ ~10 hội thoại kiểm thử ở Tuần 4–5 ạ?"*

---

## 3. Bộ 5 câu hỏi Mentor hay hỏi vặn & hướng trả lời

### Q1: *"Tại sao khách hàng và Sales lại đồng ý ghi âm buổi tư vấn? Nếu khách từ chối thì sao?"*
- **Hướng trả lời:**  
  - Không ép ghi âm ngay từ đầu buổi chào hỏi; Sales chỉ xin phép bật ở **giai đoạn chốt thông tin/điều khoản cuối** với lý do minh bạch để bảo vệ quyền lợi hai bên (không sót quà tặng, lãi suất, điều kiện cọc).
  - Trong giao diện, Consent là checkbox bắt buộc gắn theo từng hồ sơ/phiên. Nếu khách từ chối, Sales vẫn dùng quy trình nhập tay bình thường — công cụ không chặn giao dịch.

### Q2: *"Ngoài thực tế 2–4 người (ví dụ vợ chồng + Sales + môi giới) ngồi ở nhà mẫu ồn ào, nói chen nhau thì AI có tách nhầm không?"*
- **Hướng trả lời:**  
  - Em đã chủ động giảm độ phức tạp bài toán thay vì định danh từng người thân: hệ thống tập trung tách đúng **2 nhóm vai chính là Sales vs. Phía khách hàng**, còn người đứng tên hợp đồng sẽ trích xuất từ câu chốt rõ ràng.
  - Vì vẫn có rủi ro trong môi trường ồn, mỗi trường tài chính đều gắn **nút nghe lại câu thoại gốc** và cờ cảnh báo để Sales tự kiểm chứng trước khi lưu. Em sẽ đưa các ca ồn/nói chồng lấn vào bộ ~10 kịch bản test thật ở Tuần 4–5 để đo chính xác thay vì chỉ dự đoán.

### Q3: *"Nếu AI nghe nhầm giá từ 3,5 tỷ thành 3,2 tỷ hoặc gán nhầm câu hỏi của khách thành đã đồng ý chốt thì xử lý thế nào?"*
- **Hướng trả lời:**  
  - Em đặt **3 lớp chặn**: (1) *Chống gán nhầm đồng thuận* — tách rõ nhãn **Khách đã chốt** vs. **Sales đề xuất**; câu hỏi hay ý kiến của khách mặc định giữ `unconfirmed`. (2) *Rule Engine xác định* — đối chiếu chéo với bảng hàng & chính sách KB để chặn/cảnh báo nếu lệch giá, sai chiết khấu hoặc căn đang giữ chỗ. (3) *Human-in-the-loop* — mọi tài liệu đều mang nhãn **Bản nháp**, bắt buộc Sales rà soát và xác nhận trước khi xuất.

### Q4: *"Cơ sở nào em đặt mục tiêu ≥90–95% cho trường tài chính, ≥80–85% cho nhu cầu và <5% hallucination?"*
- **Hướng trả lời:**  
  - Phân tầng theo **mức rủi ro nghiệp vụ**: trường mô tả nhu cầu sai nhẹ Sales sửa nhanh trong vài giây, còn mã căn/giá/chiết khấu sai có thể dẫn tới hủy cọc hoặc tranh chấp nên phải đặt ngưỡng cao hơn (≥90–95%).
  - Hallucination phải giữ **<5%** vì nguyên tắc cốt lõi là *"thà để trống báo đỏ để Sales hỏi lại, tuyệt đối không để AI tự điền số"*. Các con số này sẽ được kiểm định bằng đo đạc thực nghiệm từng trường trên bộ ~10 file thật ở Tuần 5 chứ không lấy cảm tính.

### Q5: *"Hiện tại dự án xử lý bảo mật dữ liệu khách hàng thế nào? Đã dùng được cho khách thật chưa?"*
- **Hướng trả lời:**  
  - **Trả lời thẳng thắn:** **Chưa** — hiện tại nên xem là **prototype/demo**, chỉ sử dụng dữ liệu giả lập (bảng hàng mẫu, thông tin khách giả, audio TTS/giả lập).
  - Dù đã có Consent theo hồ sơ, che CCCD trong Transcript và làm sạch bộ nhớ cục bộ (`localStorage`), prototype vẫn đang gọi API trực tiếp từ trình duyệt. Khi chuyển sang pilot với dữ liệu thật, bắt buộc cần **lớp backend bảo mật giữ API key**, chính sách lưu/xóa audio rõ ràng và phê duyệt từ bộ phận Pháp lý/An ninh thông tin (tuân thủ Nghị định 13/2023/NĐ-CP).
