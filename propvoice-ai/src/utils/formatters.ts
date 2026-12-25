import { ExtractionSession } from '../types';

export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '';
  return new Intl.NumberFormat('vi-VN').format(amount) + ' VNĐ';
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function countMissingFields(session: ExtractionSession): string[] {
  const missing: string[] = [];
  const c = session.common_fields;
  if (!c.customer_name.value) missing.push('Họ tên khách hàng');
  if (!c.phone.value) missing.push('Số điện thoại');
  if (!c.id_number_cccd.value) missing.push('Số CCCD');
  if (!c.unit_code.value) missing.push('Mã căn hộ');

  if (session.transaction_type === 'SALE') {
    const s = session.sale_fields;
    if (!s.listed_price_vnd.value) missing.push('Giá bán');
    if (!s.payment_policy.value) missing.push('Chính sách thanh toán');
    if (!s.deposit_amount_vnd.value) missing.push('Số tiền đặt cọc');
    if (!s.expected_sign_date.value) missing.push('Ngày dự kiến ký HĐMB');
  } else {
    const r = session.rent_fields;
    if (!r.monthly_rent_vnd.value) missing.push('Giá thuê/tháng');
    if (!r.deposit_amount_vnd.value) missing.push('Tiền đặt cọc');
    if (!r.lease_duration_months.value) missing.push('Thời hạn thuê');
    if (!r.handover_date.value) missing.push('Ngày bàn giao');
  }

  return missing;
}

export function numberToVietnameseWords(num: number | null | undefined): string {
  if (!num || num <= 0) return '................................................';
  if (num >= 1_000_000_000) {
    const ty = Math.floor(num / 1_000_000_000);
    const trieu = Math.floor((num % 1_000_000_000) / 1_000_000);
    return `${ty} tỷ${trieu > 0 ? ` ${trieu} triệu` : ''} đồng chẵn`;
  }
  if (num >= 1_000_000) {
    const trieu = Math.floor(num / 1_000_000);
    const nghin = Math.floor((num % 1_000_000) / 1_000);
    return `${trieu} triệu${nghin > 0 ? ` ${nghin} nghìn` : ''} đồng chẵn`;
  }
  return `${new Intl.NumberFormat('vi-VN').format(num)} đồng`;
}

/**
 * Phát hiện và che ẩn số CCCD (12 chữ số, có hoặc không có dấu cách/dấu gạch) hoặc CMND cũ (9 chữ số liền nhau).
 * Không che nhầm số tiền VNĐ định dạng dấu chấm hàng nghìn (vd: 3.500.000.000).
 * Ví dụ: "001092045678" hoặc "001 092 045 678" hoặc "0010-9204-5678" -> "0010******78"
 */
export function maskPiiInText(text: string): { masked: string; hasPii: boolean } {
  let hasPii = false;
  // 1. Khớp CCCD 12 chữ số có dấu cách hoặc dấu gạch ngang (vd: 001 092 045 678, 0010-9204-5678, 0010 9204 5678)
  let masked = text.replace(/\b(?:\d[\s-]?){11}\d\b/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length === 12) {
      hasPii = true;
      return `${digits.slice(0, 4)}******${digits.slice(-2)}`;
    }
    return match;
  });
  // 2. Khớp CMND 9 chữ số liền nhau (vd: 012345678)
  masked = masked.replace(/\b(\d{3})\d{4}(\d{2})\b/g, (_match, a9, b9) => {
    hasPii = true;
    return `${a9}****${b9}`;
  });
  return { masked, hasPii };
}

