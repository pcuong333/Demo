import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, Printer, AlertTriangle, ShieldAlert } from 'lucide-react';
import { Customer, ExtractionSession } from '../types';
import { INVENTORY_UNITS, PROJECT_NAME, SALES_POLICIES } from '../data/knowledgeBase';
import { countMissingFields, formatVnd, numberToVietnameseWords } from '../utils/formatters';
import { runDeterministicPolicyChecks } from '../utils/policyValidator';

interface Props {
  session: ExtractionSession;
  customer: Customer;
  onUpdateSession: (updated: ExtractionSession) => void;
  onBackToReview: () => void;
  onCommit: (nextStage: Customer['stage']) => void;
}

const PIPELINE_STAGES: Customer['stage'][] = ['Mới', 'Đang tư vấn', 'Sắp chốt cọc', 'Đã chốt'];

export const ContractPreview: React.FC<Props> = ({
  session,
  customer,
  onUpdateSession,
  onBackToReview,
  onCommit,
}) => {
  const missingFields = countMissingFields(session);
  const blockingErrors = runDeterministicPolicyChecks(session).filter((a) => a.severity === 'error');
  const hasBlockingErrors = blockingErrors.length > 0;
  const c = session.common_fields;
  const s = session.sale_fields;
  const r = session.rent_fields;

  // Giữ danh sách các ô đang được nhập inline để không biến mất sau ký tự đầu tiên
  const [inlineEditableKeys, setInlineEditableKeys] = useState<Record<string, boolean>>({});
  const [selectedStage, setSelectedStage] = useState<Customer['stage']>(() =>
    customer.stage === 'Mới' ? 'Đang tư vấn' : customer.stage
  );

  useEffect(() => {
    setInlineEditableKeys({});
    setSelectedStage(customer.stage === 'Mới' ? 'Đang tư vấn' : customer.stage);
  }, [session.session_id, customer.id]);

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const todayText = `ngày ${dd} tháng ${mm} năm ${yyyy}`;
  const docCode = `${dd}${mm}/${yyyy}/${session.transaction_type === 'SALE' ? 'PĐC' : 'HĐT'}-NHÁP`;
  const salesRepName = customer.assigned_sales || '[Chưa gán chuyên viên]';

  const unitInfo = c.unit_code.value
    ? INVENTORY_UNITS.find((u) => u.code.toUpperCase() === c.unit_code.value?.trim().toUpperCase())
    : undefined;

  const policyObj = SALES_POLICIES.find((p) => p.code === s.payment_policy.value);
  const computedFinalPrice =
    s.final_price_vnd.value ??
    (s.listed_price_vnd.value
      ? Math.round(s.listed_price_vnd.value * (1 - Number(s.discount_percent.value ?? 0) / 100))
      : null);

  const alertBlockingErrors = (actionLabel: string) => {
    alert(
      `Không thể ${actionLabel} vì còn ${blockingErrors.length} lỗi quy tắc nghiệp vụ KB:\n- ${blockingErrors
        .map((e) => e.message)
        .join('\n- ')}\n\nVui lòng quay lại màn Review để điều chỉnh trước.`
    );
  };

  const handleConfirmClick = () => {
    if (hasBlockingErrors) {
      alertBlockingErrors('xác nhận lưu CRM');
      return;
    }
    if (missingFields.length > 0) {
      const ok = window.confirm(
        `Vẫn còn ${missingFields.length} trường bắt buộc chưa điền (${missingFields.join(', ')}).\nBạn vẫn muốn xác nhận lưu bản nháp lên CRM (Pipeline: "${selectedStage}")?`
      );
      if (!ok) return;
    }
    onCommit(selectedStage);
  };

  const handlePrint = () => {
    if (hasBlockingErrors) {
      alertBlockingErrors('in / lưu PDF bản nháp');
      return;
    }
    window.print();
  };

  const handleDownloadWord = () => {
    if (hasBlockingErrors) {
      alertBlockingErrors('tải bản nháp (.doc)');
      return;
    }
    const contentEl = document.getElementById('contract-document-body');
    if (!contentEl) return;
    // Clone DOM để thay thế các <input> inline bằng text thuần khi xuất file Word
    const clonedEl = contentEl.cloneNode(true) as HTMLElement;
    clonedEl.querySelectorAll('input').forEach((inp) => {
      const span = document.createElement('span');
      span.textContent = inp.value.trim() || inp.placeholder || '[Chưa bổ sung]';
      span.style.fontWeight = 'bold';
      inp.replaceWith(span);
    });
    clonedEl.querySelectorAll('.print-only-value').forEach((el) => el.remove());

    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head><meta charset="utf-8"><title>Ban nhap Hop dong</title>
      <style>
        body{font-family:"Times New Roman",serif;font-size:13pt;line-height:1.5;padding:24px;color:#111;}
        table{width:100%;border-collapse:collapse;margin:10px 0;}
        th,td{border:1px solid #999;padding:6px 10px;text-align:left;}
        th{background:#f3f4f6;}
      </style>
      </head><body>${clonedEl.innerHTML}</body></html>`;
    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.transaction_type === 'SALE' ? 'PhieuDatCoc_NHAP' : 'HopDongThue_NHAP'}_${c.unit_code.value || 'Draft'}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const inlineInput = (
    fieldKey: string,
    value: string | null,
    placeholder: string,
    onChange: (val: string) => void
  ) => {
    const isMissing = !value || value.trim() === '';
    const keepInputOpen = isMissing || Boolean(inlineEditableKeys[fieldKey]);

    if (!keepInputOpen) {
      return (
        <span
          onClick={() => setInlineEditableKeys((prev) => ({ ...prev, [fieldKey]: true }))}
          title="Bấm để chỉnh sửa nhanh trực tiếp"
          className="font-semibold text-slate-900 bg-amber-50/80 hover:bg-amber-100 px-1 rounded cursor-pointer transition"
        >
          {value}
        </span>
      );
    }

    return (
      <>
        <input
          type="text"
          value={value ?? ''}
          onFocus={() => setInlineEditableKeys((prev) => ({ ...prev, [fieldKey]: true }))}
          onChange={(e) => {
            setInlineEditableKeys((prev) => ({ ...prev, [fieldKey]: true }));
            onChange(e.target.value);
          }}
          placeholder={`[Cần bổ sung: ${placeholder}]`}
          className={`no-print inline-block min-w-[220px] border text-sm px-2 py-0.5 rounded font-sans focus:outline-none focus:ring-2 ${
            isMissing
              ? 'border-red-400 bg-red-50 text-red-700 placeholder:text-red-500 focus:ring-red-200'
              : 'border-emerald-400 bg-emerald-50/70 text-slate-900 font-semibold focus:ring-emerald-200'
          }`}
        />
        <span className="print-only-value hidden print:inline font-semibold text-slate-900">
          {value?.trim() || `[Chưa bổ sung: ${placeholder}]`}
        </span>
      </>
    );
  };

  return (
    <div className="space-y-4">
      {/* Action Header */}
      <div className="no-print bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBackToReview}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại Review 2 cột
          </button>
          {session.committed && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" /> Đã lưu chính thức lên CRM ({session.committed_at})
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-slate-600">Pipeline CRM:</span>
            <select
              value={selectedStage}
              onChange={(e) => setSelectedStage(e.target.value as Customer['stage'])}
              className="bg-transparent font-bold text-slate-800 focus:outline-none cursor-pointer"
              title="Chọn trạng thái pipeline sẽ cập nhật khi lưu CRM (tách khỏi việc tự động đánh dấu Đã chốt)"
            >
              {PIPELINE_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={hasBlockingErrors}
            onClick={handlePrint}
            title={
              hasBlockingErrors
                ? 'Đang bị chặn do còn lỗi quy tắc nghiệp vụ KB — quay lại Review để sửa trước'
                : 'In hoặc lưu PDF bản nháp'
            }
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-lg transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Printer className="w-4 h-4" /> In / Lưu PDF
          </button>
          <button
            type="button"
            disabled={hasBlockingErrors}
            onClick={handleDownloadWord}
            title={
              hasBlockingErrors
                ? 'Đang bị chặn do còn lỗi quy tắc nghiệp vụ KB — quay lại Review để sửa trước'
                : 'Tải file bản nháp định dạng HTML tương thích Word (.doc)'
            }
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-lg transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" /> Tải bản nháp (.doc)
          </button>
          <button
            type="button"
            disabled={hasBlockingErrors}
            onClick={handleConfirmClick}
            title={
              hasBlockingErrors
                ? 'Đang bị chặn do còn lỗi quy tắc nghiệp vụ KB — quay lại Review để sửa trước'
                : 'Lưu bản nháp lên CRM theo trạng thái Pipeline đã chọn'
            }
            className="inline-flex items-center gap-2 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg shadow-sm transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <CheckCircle2 className="w-4 h-4" />
            {session.committed ? 'Cập nhật lại CRM' : 'Lưu bản nháp vào CRM'}
          </button>
        </div>
      </div>

      {blockingErrors.length > 0 && (
        <div className="no-print bg-red-100 border-2 border-red-400 text-red-900 rounded-xl p-4 text-sm flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong>CHẶN XÁC NHẬN — Có {blockingErrors.length} lỗi quy tắc nghiệp vụ (KB Rule Engine):</strong>
            <ul className="list-disc pl-5 mt-1 space-y-0.5">
              {blockingErrors.map((e, idx) => (
                <li key={idx}>{e.message}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {missingFields.length > 0 && (
        <div className="no-print bg-red-50 border border-red-200 text-red-800 rounded-xl p-3.5 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <strong>Còn {missingFields.length} trường bắt buộc chưa có trong hội thoại:</strong>{' '}
            {missingFields.join(', ')}. Bạn có thể gõ bổ sung trực tiếp vào các ô viền đỏ trên bản nháp dưới đây.
          </div>
        </div>
      )}

      {/* Formal Vietnamese Document Sheet */}
      <div
        id="contract-document-body"
        data-print-blocked={hasBlockingErrors}
        className="print-only-contract bg-white rounded-xl border border-slate-200 shadow-sm max-w-4xl mx-auto p-8 sm:p-12 font-serif text-slate-900 leading-relaxed"
      >
        {/* Prototype Draft Watermark Banner */}
        <div className="mb-6 p-3 rounded-lg bg-amber-50 border-2 border-dashed border-amber-400 text-center font-sans">
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
            BẢN NHÁP THAM KHẢO (PROTOTYPE DEMO) — KHÔNG CÓ GIÁ TRỊ PHÁP LÝ / KHÔNG DÙNG KÝ KẾT GIAO DỊCH
          </p>
          <p className="text-[11px] text-amber-800 mt-0.5">
            Tài liệu chính thức chỉ được phát hành theo biểu mẫu đã được bộ phận Pháp lý / Chủ đầu tư phê duyệt.
          </p>
        </div>

        {/* National Header */}
        <div className="text-center mb-7">
          <p className="text-sm font-bold uppercase tracking-wide">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
          <p className="text-sm font-semibold underline underline-offset-4">Độc lập – Tự do – Hạnh phúc</p>
          <div className="flex items-center justify-between text-xs text-slate-600 mt-4 px-2">
            <span>Số: <strong>{docCode}</strong></span>
            <span className="italic">Hà Nội, {todayText}</span>
          </div>
          <h1 className="text-xl font-bold uppercase mt-5 tracking-wide">
            {session.transaction_type === 'SALE'
              ? 'PHIẾU ĐẶT CỌC & THỎA THUẬN MUA BÁN CĂN HỘ (BẢN NHÁP)'
              : 'HỢP ĐỒNG CHO THUÊ CĂN HỘ CHUNG CƯ (BẢN NHÁP)'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">Dự án: <strong>{PROJECT_NAME}</strong></p>
        </div>

        {/* Legal Basis */}
        <div className="text-xs italic text-slate-600 mb-6 space-y-0.5 border-l-2 border-slate-200 pl-3">
          <p>- Căn cứ Bộ luật Dân sự số 91/2015/QH13 và các văn bản hướng dẫn thi hành;</p>
          <p>- Căn cứ Luật Nhà ở số 27/2023/QH15 và Luật Kinh doanh bất động sản số 29/2023/QH15;</p>
          <p>- Căn cứ nhu cầu, khả năng và thỏa thuận tự nguyện của hai bên tại buổi tư vấn trực tiếp {todayText}.</p>
        </div>

        <div className="space-y-6 text-[14.5px]">
          {/* ĐIỀU 1: THÔNG TIN HAI BÊN */}
          <section>
            <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
              ĐIỀU 1. THÔNG TIN CÁC BÊN THAM GIA GIAO DỊCH
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-slate-50/70 p-3.5 rounded-lg border border-slate-200/80 space-y-1">
                <p className="font-bold text-xs uppercase text-slate-700">
                  BÊN A ({session.transaction_type === 'SALE' ? 'ĐƠN VỊ PHÂN PHỐI / BÊN NHẬN CỌC' : 'BÊN CHO THUÊ / ĐƠN VỊ ĐẠI DIỆN'})
                </p>
                <p>Đơn vị: <strong>Sàn Giao dịch BĐS {PROJECT_NAME}</strong></p>
                <p>Chuyên viên phụ trách: <strong>{salesRepName}</strong></p>
                <p>Vai trò: Tiếp nhận thông tin đặt cọc &amp; chuẩn bị hồ sơ giao dịch</p>
              </div>
              <div className="bg-slate-50/70 p-3.5 rounded-lg border border-slate-200/80 space-y-1.5">
                <p className="font-bold text-xs uppercase text-slate-700">
                  BÊN B ({session.transaction_type === 'SALE' ? 'BÊN MUA / BÊN ĐẶT CỌC' : 'BÊN THUÊ CĂN HỘ'})
                </p>
                <p>
                  Họ và tên:{' '}
                  {inlineInput('customer_name', c.customer_name.value, 'Họ tên khách hàng', (val) =>
                    onUpdateSession({
                      ...session,
                      common_fields: {
                        ...c,
                        customer_name: { ...c.customer_name, value: val.trim() ? val : null, status: val.trim() ? 'filled' : 'missing' },
                      },
                    })
                  )}
                </p>
                <p>
                  Số điện thoại:{' '}
                  {inlineInput('phone', c.phone.value, 'Số điện thoại', (val) =>
                    onUpdateSession({
                      ...session,
                      common_fields: {
                        ...c,
                        phone: { ...c.phone, value: val.trim() ? val : null, status: val.trim() ? 'filled' : 'missing' },
                      },
                    })
                  )}
                </p>
                <p>
                  Số CCCD/CMND:{' '}
                  {inlineInput('id_number_cccd', c.id_number_cccd.value, 'Số CCCD (12 chữ số)', (val) =>
                    onUpdateSession({
                      ...session,
                      common_fields: {
                        ...c,
                        id_number_cccd: { ...c.id_number_cccd, value: val.trim() ? val : null, status: val.trim() ? 'filled' : 'missing' },
                      },
                    })
                  )}
                </p>
                <p>
                  Địa chỉ thường trú:{' '}
                  {inlineInput('address', c.address.value, 'Địa chỉ thường trú', (val) =>
                    onUpdateSession({
                      ...session,
                      common_fields: {
                        ...c,
                        address: { ...c.address, value: val.trim() ? val : null, status: val.trim() ? 'filled' : 'missing' },
                      },
                    })
                  )}
                </p>
              </div>
            </div>
          </section>

          {/* ĐIỀU 2: THÔNG TIN CĂN HỘ (ĐỔ TỪ KNOWLEDGE BASE) */}
          <section>
            <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
              ĐIỀU 2. THÔNG TIN CĂN HỘ {session.transaction_type === 'SALE' ? 'ĐẶT CỌC MUA BÁN' : 'CHO THUÊ'}
            </h2>
            <p className="mb-2">
              Hai bên thống nhất thông tin căn hộ thuộc dự án <strong>{PROJECT_NAME}</strong> (đối chiếu Bảng hàng hệ thống) như sau:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse border border-slate-300">
                <thead className="bg-slate-100 text-xs uppercase">
                  <tr>
                    <th className="border border-slate-300 px-3 py-2 text-left">Mã căn hộ</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">Tòa nhà</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">Loại hình</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">Diện tích</th>
                    <th className="border border-slate-300 px-3 py-2 text-left">Hướng ban công</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2 font-bold bg-amber-50/70">
                      {c.unit_code.value || '[Chưa chốt mã căn]'}
                    </td>
                    <td className="border border-slate-300 px-3 py-2">{unitInfo?.building || 'Theo bảng hàng dự án'}</td>
                    <td className="border border-slate-300 px-3 py-2">{unitInfo?.type || 'Căn hộ chung cư'}</td>
                    <td className="border border-slate-300 px-3 py-2">{unitInfo ? `${unitInfo.area_m2} m²` : 'Theo hồ sơ kỹ thuật'}</td>
                    <td className="border border-slate-300 px-3 py-2">{unitInfo?.direction || 'Theo sơ đồ mặt bằng'}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {session.transaction_type === 'RENT' && (
              <p className="mt-2">
                Hiện trạng nội thất bàn giao:{' '}
                <span className="font-semibold">
                  {r.furniture_status.value || unitInfo?.furniture || 'Theo biên bản kiểm kê bàn giao tài sản đính kèm'}
                </span>.
              </p>
            )}
          </section>

          {/* ĐIỀU 3 & 4: ĐIỀU KHOẢN TÀI CHÍNH CHI TIẾT */}
          {session.transaction_type === 'SALE' ? (
            <>
              <section>
                <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
                  ĐIỀU 3. GIÁ BÁN, CHÍNH SÁCH ƯU ĐÃI &amp; TIỀN ĐẶT CỌC
                </h2>
                <div className="space-y-1.5">
                  <p>
                    <strong>3.1. Giá bán niêm yết:</strong>{' '}
                    <span className="font-bold bg-amber-100/80 px-1.5 py-0.5 rounded">
                      {formatVnd(s.listed_price_vnd.value) || '[Chưa có giá niêm yết]'}
                    </span>{' '}
                    (Bằng chữ: <em>{numberToVietnameseWords(s.listed_price_vnd.value)}</em>).
                  </p>
                  <p>
                    <strong>3.2. Chính sách thanh toán áp dụng:</strong>{' '}
                    <span className="font-semibold">
                      {policyObj ? `${policyObj.name} (${policyObj.code})` : s.payment_policy.value || '[Chưa chọn chính sách]'}
                    </span>
                    {policyObj ? ` — ${policyObj.description}` : ''}
                  </p>
                  <p>
                    <strong>3.3. Mức chiết khấu áp dụng:</strong>{' '}
                    <span className="font-semibold">{s.discount_percent.value ?? 0}%</span>
                  </p>
                  <p>
                    <strong>3.4. Giá bán dự kiến sau chiết khấu:</strong>{' '}
                    <span className="font-bold bg-amber-100/80 px-1.5 py-0.5 rounded">
                      {formatVnd(computedFinalPrice) || '[Chưa xác định]'}
                    </span>{' '}
                    (Bằng chữ: <em>{numberToVietnameseWords(computedFinalPrice)}</em>).
                  </p>
                  <p>
                    <strong>3.5. Số tiền đặt cọc giữ căn:</strong>{' '}
                    <span className="font-bold bg-amber-100/80 px-1.5 py-0.5 rounded">
                      {formatVnd(s.deposit_amount_vnd.value) || '[Chưa có tiền cọc]'}
                    </span>{' '}
                    (Bằng chữ: <em>{numberToVietnameseWords(s.deposit_amount_vnd.value)}</em>). Hình thức: Chuyển khoản vào tài khoản chỉ định của Chủ đầu tư/Đơn vị phân phối.
                  </p>
                </div>
              </section>

              <section>
                <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
                  ĐIỀU 4. TIẾN ĐỘ KÝ HỢP ĐỒNG MUA BÁN &amp; XỬ LÝ TIỀN CỌC
                </h2>
                <div className="space-y-1.5">
                  <p>
                    <strong>4.1. Ngày dự kiến ký Hợp đồng Mua bán (HĐMB):</strong>{' '}
                    {inlineInput('expected_sign_date', s.expected_sign_date.value, 'Ngày ký HĐMB', (val) =>
                      onUpdateSession({
                        ...session,
                        sale_fields: {
                          ...s,
                          expected_sign_date: { ...s.expected_sign_date, value: val.trim() ? val : null, status: val.trim() ? 'filled' : 'missing' },
                        },
                      })
                    )}
                  </p>
                  <p>
                    <strong>4.2. Chuyển đổi tiền cọc:</strong> Ngay khi Bên B ký kết HĐMB chính thức đúng thời hạn, toàn bộ số tiền đặt cọc nêu tại Điều 3.5 sẽ được tự động khấu trừ vào đợt thanh toán đầu tiên của HĐMB.
                  </p>
                  <p>
                    <strong>4.3. Cam kết trách nhiệm:</strong> Trường hợp Bên B đơn phương từ chối ký HĐMB không có lý do bất khả kháng, việc xử lý tiền cọc thực hiện theo quy định tại Thỏa thuận đặt cọc chính thức của Chủ đầu tư. Trường hợp căn hộ không đủ điều kiện giao dịch từ phía Bên A, Bên A có trách nhiệm hoàn trả 100% tiền cọc cho Bên B.
                  </p>
                </div>
              </section>
            </>
          ) : (
            <>
              <section>
                <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
                  ĐIỀU 3. THỜI HẠN THUÊ &amp; BÀN GIAO CĂN HỘ
                </h2>
                <div className="space-y-1.5">
                  <p>
                    <strong>3.1. Thời hạn thuê:</strong>{' '}
                    <span className="font-semibold">{r.lease_duration_months.value || '...'} tháng</span>, tính từ ngày bàn giao căn hộ thực tế.
                  </p>
                  <p>
                    <strong>3.2. Ngày bàn giao nhận nhà:</strong>{' '}
                    {inlineInput('handover_date', r.handover_date.value, 'Ngày bàn giao', (val) =>
                      onUpdateSession({
                        ...session,
                        rent_fields: {
                          ...r,
                          handover_date: { ...r.handover_date, value: val.trim() ? val : null, status: val.trim() ? 'filled' : 'missing' },
                        },
                      })
                    )}
                  </p>
                  <p>
                    <strong>3.3. Gia hạn hợp đồng:</strong> Trước khi hết hạn hợp đồng ít nhất 30 ngày, nếu Bên B có nhu cầu tiếp tục thuê sẽ được ưu tiên gia hạn theo mức giá thỏa thuận tại thời điểm gia hạn.
                  </p>
                </div>
              </section>

              <section>
                <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
                  ĐIỀU 4. GIÁ THUÊ, TIỀN ĐẶT CỌC &amp; CHI PHÍ DỊCH VỤ
                </h2>
                <div className="space-y-1.5">
                  <p>
                    <strong>4.1. Giá thuê căn hộ hàng tháng:</strong>{' '}
                    <span className="font-bold bg-amber-100/80 px-1.5 py-0.5 rounded">
                      {formatVnd(r.monthly_rent_vnd.value) || '[Chưa có giá thuê]'}
                    </span>{' '}
                    (Bằng chữ: <em>{numberToVietnameseWords(r.monthly_rent_vnd.value)}</em>).
                  </p>
                  <p>
                    <strong>4.2. Tiền đặt cọc đảm bảo thực hiện hợp đồng:</strong>{' '}
                    <span className="font-bold bg-amber-100/80 px-1.5 py-0.5 rounded">
                      {formatVnd(r.deposit_amount_vnd.value) || '[Chưa có tiền cọc]'}
                    </span>{' '}
                    {r.deposit_months.value ? `(tương đương ${r.deposit_months.value} tháng tiền thuê)` : ''}. Tiền cọc sẽ được hoàn trả cho Bên B khi kết thúc hợp đồng sau khi đã trừ các chi phí điện, nước, phí quản lý hoặc khấu hao hư hỏng tài sản (nếu có).
                  </p>
                  <p>
                    <strong>4.3. Phương thức &amp; Kỳ thanh toán:</strong> Thanh toán định kỳ{' '}
                    <span className="font-semibold">{r.payment_cycle_months.value || '...'} tháng/lần</span> vào đầu mỗi kỳ (từ ngày 01 đến ngày 05 của kỳ thanh toán).
                  </p>
                  <p>
                    <strong>4.4. Phí quản lý &amp; chi phí tiện ích:</strong>{' '}
                    <span className="font-semibold">
                      {r.management_fee_payer.value || 'Bên thuê tự thanh toán theo hóa đơn Ban Quản lý'}
                    </span>
                    {unitInfo?.management_fee_vnd
                      ? ` (Phí quản lý tham chiếu theo KB: ${formatVnd(unitInfo.management_fee_vnd)}/tháng).`
                      : '.'}
                  </p>
                </div>
              </section>

              <section>
                <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
                  ĐIỀU 5. QUYỀN &amp; NGHĨA VỤ CƠ BẢN CỦA HAI BÊN
                </h2>
                <ul className="list-disc pl-6 space-y-1">
                  <li>Bên A cam kết bàn giao căn hộ đúng thời hạn, đảm bảo quyền sử dụng hợp pháp và các trang thiết bị hoạt động bình thường tại thời điểm nhận nhà.</li>
                  <li>Bên B sử dụng căn hộ đúng mục đích để ở, tuân thủ nội quy khu chung cư, giữ gìn tài sản và không tự ý cho thuê lại khi chưa có sự đồng ý bằng văn bản của Bên A.</li>
                  <li>Trường hợp một bên muốn chấm dứt hợp đồng trước thời hạn phải thông báo bằng văn bản cho bên kia trước ít nhất 30 ngày.</li>
                </ul>
              </section>
            </>
          )}

          {/* THỎA THUẬN BỔ SUNG TỪ HỘI THOẠI */}
          <section>
            <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
              {session.transaction_type === 'SALE'
                ? 'ĐIỀU 5. THỎA THUẬN BỔ SUNG & CAM KẾT ĐẶC BIỆT'
                : 'ĐIỀU 6. THỎA THUẬN BỔ SUNG & CAM KẾT ĐẶC BIỆT'}
            </h2>
            {c.special_terms.length > 0 ? (
              <ul className="list-disc pl-6 space-y-1">
                {c.special_terms.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            ) : (
              <p className="italic text-slate-500">Không có thỏa thuận bổ sung đặc biệt nào ngoài các điều khoản tiêu chuẩn.</p>
            )}
          </section>

          {/* ĐIỀU KHOẢN HIỆU LỰC BẢN NHÁP */}
          <section>
            <h2 className="font-bold uppercase text-sm border-b border-slate-200 pb-1 mb-2.5">
              {session.transaction_type === 'SALE' ? 'ĐIỀU 6. HIỆU LỰC BẢN NHÁP' : 'ĐIỀU 7. HIỆU LỰC BẢN NHÁP'}
            </h2>
            <p className="text-sm text-slate-700">
              Văn bản này được hệ thống <strong>PropVoice AI</strong> tổng hợp tự động từ buổi tư vấn ngày {todayText} dưới dạng <strong>Bản nháp đối chiếu thông tin</strong>. Hai bên cần rà soát kỹ các thông số tài chính, mã căn hộ và ký kết trên biểu mẫu chính thức có xác nhận của Bộ phận Pháp lý / Chủ đầu tư.
            </p>
          </section>

          {/* Signatures */}
          <div className="grid grid-cols-2 gap-8 pt-8 text-center">
            <div>
              <p className="font-bold uppercase text-sm">ĐẠI DIỆN BÊN A</p>
              <p className="text-xs italic text-slate-500">(Ký và ghi rõ họ tên)</p>
              <div className="h-20" />
              <p className="font-semibold">{salesRepName}</p>
            </div>
            <div>
              <p className="font-bold uppercase text-sm">ĐẠI DIỆN BÊN B</p>
              <p className="text-xs italic text-slate-500">(Ký và ghi rõ họ tên)</p>
              <div className="h-20" />
              <p className="font-semibold">{c.customer_name.value || '................................'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
