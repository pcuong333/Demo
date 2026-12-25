import { Customer } from '../types';
import { maskPiiInText } from './formatters';

function deepMaskStrings<T>(input: T): T {
  if (typeof input === 'string') {
    return maskPiiInText(input).masked as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => deepMaskStrings(item)) as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      out[k] = deepMaskStrings(v);
    }
    return out as T;
  }
  return input;
}

/**
 * Làm sạch toàn bộ dữ liệu CRM trước khi lưu xuống localStorage:
 * 1. Xóa blob: URL tạm (hỏng sau khi tải lại trang).
 * 2. Xóa original_value của id_number_cccd để không lọt CCCD gốc.
 * 3. Che ẩn mọi số CCCD/CMND ở TẤT CẢ các trường chuỗi (transcript, CCCD, ghi chú,
 *    điều khoản bổ sung, next_action, policy_warnings, follow_up_tasks, audit_logs...).
 */
export function sanitizeCustomersForStorage(list: Customer[]): Customer[] {
  return list.map((c) => {
    const maskedCustomer = deepMaskStrings(c);
    return {
      ...maskedCustomer,
      sessions: maskedCustomer.sessions.map((s) => ({
        ...s,
        audio_url: s.audio_url?.startsWith('blob:') ? undefined : s.audio_url,
        common_fields: {
          ...s.common_fields,
          id_number_cccd: {
            ...s.common_fields.id_number_cccd,
            original_value: undefined,
            note: s.common_fields.id_number_cccd.value
              ? 'Đã che ẩn CCCD khi lưu cục bộ để bảo vệ PII'
              : s.common_fields.id_number_cccd.note,
          },
        },
      })),
    };
  });
}
