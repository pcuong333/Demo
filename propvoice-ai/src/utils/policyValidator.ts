import { ExtractionSession, PolicyWarning } from '../types';
import { INVENTORY_UNITS, SALES_POLICIES } from '../data/knowledgeBase';
import { formatVnd } from './formatters';

/**
 * Rule Engine kiểm tra nghiệp vụ xác định (Deterministic) trực tiếp trên Knowledge Base.
 * Không phụ thuộc vào prompt AI — chạy real-time mỗi khi dữ liệu thay đổi.
 */
export function runDeterministicPolicyChecks(session: ExtractionSession): PolicyWarning[] {
  const alerts: PolicyWarning[] = [];
  const c = session.common_fields;
  const s = session.sale_fields;
  const r = session.rent_fields;

  const rawCode = c.unit_code.value?.trim().toUpperCase();
  const unit = rawCode
    ? INVENTORY_UNITS.find((u) => u.code.toUpperCase() === rawCode)
    : undefined;

  // Rule 1: Kiểm tra mã căn tồn tại trong bảng hàng
  if (rawCode && !unit) {
    alerts.push({
      rule_code: 'KB_UNIT_NOT_FOUND',
      field: 'unit_code',
      severity: 'warning',
      deterministic: true,
      message: `Mã căn "${rawCode}" không có trong Bảng hàng mẫu (${INVENTORY_UNITS.length} căn). Cần kiểm tra lại mã căn chính xác.`,
    });
  }

  if (unit) {
    // Rule 2: Căn đang giữ chỗ -> Chặn (Error)
    if (unit.status === 'Đang giữ chỗ') {
      alerts.push({
        rule_code: 'KB_UNIT_RESERVED',
        field: 'unit_code',
        severity: 'error',
        deterministic: true,
        message: `Căn ${unit.code} hiện đang ở trạng thái "Đang giữ chỗ" trên Bảng hàng — không được xuất phiếu cọc khi chưa xác nhận mở lại quỹ căn.`,
      });
    }

    // Rule 3: Loại giao dịch không khớp quỹ căn (Bán vs Cho thuê) -> Chặn (Error)
    if (unit.transaction !== session.transaction_type) {
      alerts.push({
        rule_code: 'KB_TRANSACTION_MISMATCH',
        field: 'transaction_type',
        severity: 'error',
        deterministic: true,
        message: `Căn ${unit.code} thuộc quỹ ${
          unit.transaction === 'SALE' ? 'MUA BÁN' : 'CHO THUÊ'
        }, nhưng phiên đang chọn ${
          session.transaction_type === 'SALE' ? 'MUA BÁN' : 'CHO THUÊ'
        }. Vui lòng kiểm tra lại.`,
      });
    }
  }

  if (session.transaction_type === 'SALE') {
    // Rule 4: Giá niêm yết lệch so với Bảng hàng (>1%)
    if (unit && unit.transaction === 'SALE' && s.listed_price_vnd.value) {
      const diffRatio = Math.abs(s.listed_price_vnd.value - unit.price_vnd) / unit.price_vnd;
      if (diffRatio > 0.01) {
        alerts.push({
          rule_code: 'KB_LISTED_PRICE_MISMATCH',
          field: 'listed_price_vnd',
          severity: 'error',
          deterministic: true,
          message: `Giá niêm yết nhập (${formatVnd(s.listed_price_vnd.value)}) không khớp Bảng hàng KB cho căn ${unit.code} (${formatVnd(unit.price_vnd)}).`,
        });
      }
    }

    // Rule 5: Chính sách thanh toán vs Chiết khấu
    const policyCode = s.payment_policy.value?.trim();
    const policy = policyCode ? SALES_POLICIES.find((p) => p.code === policyCode) : undefined;
    if (policy && s.discount_percent.value !== null && s.discount_percent.value !== undefined) {
      if (Number(s.discount_percent.value) !== policy.discount_percent) {
        alerts.push({
          rule_code: 'KB_DISCOUNT_POLICY_CONFLICT',
          field: 'discount_percent',
          severity: 'error',
          deterministic: true,
          message: `Chính sách ${policy.code} (${policy.name}) quy định chiết khấu chuẩn là ${policy.discount_percent}%, nhưng đang nhập ${s.discount_percent.value}%.`,
        });
      }
    }

    // Rule 6: Giá sau chiết khấu không khớp công thức listed * (1 - discount/100)
    if (s.listed_price_vnd.value && s.final_price_vnd.value) {
      const disc = Number(s.discount_percent.value ?? 0);
      const expectedFinal = Math.round(s.listed_price_vnd.value * (1 - disc / 100));
      if (Math.abs(s.final_price_vnd.value - expectedFinal) > 100000) {
        alerts.push({
          rule_code: 'KB_FINAL_PRICE_CALC_ERROR',
          field: 'final_price_vnd',
          severity: 'error',
          deterministic: true,
          message: `Giá sau chiết khấu (${formatVnd(s.final_price_vnd.value)}) không khớp công thức tính (${formatVnd(s.listed_price_vnd.value)} - ${disc}% = ${formatVnd(expectedFinal)}).`,
        });
      }
    }

    // Rule 7: Trường tài chính chỉ do Sales đề xuất, chưa được khách xác nhận
    const unconfirmedFields: string[] = [];
    if (s.listed_price_vnd.agreement_status === 'proposed_by_sales') unconfirmedFields.push('Giá niêm yết');
    if (s.deposit_amount_vnd.agreement_status === 'proposed_by_sales') unconfirmedFields.push('Tiền đặt cọc');
    if (c.unit_code.agreement_status === 'proposed_by_sales') unconfirmedFields.push('Mã căn');
    if (unconfirmedFields.length > 0) {
      alerts.push({
        rule_code: 'AGREEMENT_UNCONFIRMED',
        field: 'agreement',
        severity: 'warning',
        deterministic: true,
        message: `Các trường sau mới là đề xuất từ Sales, chưa có câu xác nhận đồng ý rõ ràng từ khách: ${unconfirmedFields.join(', ')}.`,
      });
    }
  } else {
    // RENT checks
    if (unit && unit.transaction === 'RENT' && r.monthly_rent_vnd.value) {
      const diffRatio = Math.abs(r.monthly_rent_vnd.value - unit.price_vnd) / unit.price_vnd;
      if (diffRatio > 0.1) {
        alerts.push({
          rule_code: 'KB_RENT_PRICE_MISMATCH',
          field: 'monthly_rent_vnd',
          severity: 'warning',
          deterministic: true,
          message: `Giá thuê (${formatVnd(r.monthly_rent_vnd.value)}/tháng) chênh lệch >10% so với giá tham chiếu bảng hàng (${formatVnd(unit.price_vnd)}/tháng).`,
        });
      }
    }
  }

  return alerts;
}
