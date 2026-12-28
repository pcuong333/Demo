import test from 'node:test';
import assert from 'node:assert/strict';
import { maskPiiInText } from '../src/utils/formatters';
import { runDeterministicPolicyChecks } from '../src/utils/policyValidator';
import { sanitizeCustomersForStorage } from '../src/utils/storageSanitizer';
import { makeConsultationNote, hasAudibleSignal, normalizeExtractedField, validateTranscript } from '../src/services/geminiAudio';
import { SAMPLE_PII_SESSION, SAMPLE_RENT_SESSION, SAMPLE_SALE_SESSION } from '../src/data/sampleSessions';
import { ExtractionSession, TranscriptSegment } from '../src/types';

function cloneSession(s: ExtractionSession): ExtractionSession {
  return JSON.parse(JSON.stringify(s));
}

test('PII Masking: che CCCD 12 số liền nhau, có dấu cách và có dấu gạch ngang', () => {
  assert.equal(maskPiiInText('Số CCCD của anh là 001092045678 nhé').masked, 'Số CCCD của anh là 0010******78 nhé');
  assert.equal(maskPiiInText('CCCD: 001 092 045 678').masked, 'CCCD: 0010******78');
  assert.equal(maskPiiInText('CCCD: 0010-9204-5678').masked, 'CCCD: 0010******78');
  assert.equal(maskPiiInText('CMND cũ 012345678').masked, 'CMND cũ 012****78');
});

test('PII Masking: không che nhầm số tiền VNĐ có dấu chấm hàng nghìn', () => {
  const res = maskPiiInText('Giá căn hộ là 3.500.000.000 VNĐ, cọc 50.000.000 VNĐ');
  assert.equal(res.hasPii, false);
  assert.equal(res.masked, 'Giá căn hộ là 3.500.000.000 VNĐ, cọc 50.000.000 VNĐ');
});

test('Storage Sanitizer (thật): xóa CCCD gốc, che toàn bộ trường văn bản (ghi chú/điều khoản/cảnh báo/task/audit) và xóa blob URL', () => {
  const sess = cloneSession(SAMPLE_PII_SESSION);
  sess.audio_url = 'blob:http://localhost:5173/temp-audio';
  sess.common_fields.id_number_cccd.original_value = '001092045678';
  sess.common_fields.id_number_cccd.value = '001 092 045 679';
  sess.common_fields.next_action = 'Đối chiếu CCCD 001092045680 trước khi ký';
  sess.common_fields.special_terms = ['Ghi nhận CCCD 0010-9204-5681'];
  sess.policy_warnings = [
    { field: 'id_number_cccd', severity: 'warning', message: 'Phát hiện 001092045682' },
  ];
  sess.follow_up_tasks = [
    { id: 't1', title: 'Xác minh 001092045683', due_datetime: '2026-12-23 20:00', assignee: 'Minh Anh', status: 'pending' },
  ];
  sess.audit_logs = [
    {
      id: 'l1',
      timestamp: '10:00',
      actor: 'Minh Anh',
      action: 'edit',
      field_label: 'CCCD',
      old_value: '001092045678',
      new_value: '001 092 045 679',
    },
  ];

  const sanitized = sanitizeCustomersForStorage([
    {
      id: 'c1',
      name: 'Test',
      phone: '0900',
      email: 'a@b.c',
      stage: 'Mới',
      source: 'Test',
      assigned_sales: 'Minh Anh',
      previous_notes: ['Khách gửi CCCD 001092045684 từ hôm qua'],
      sessions: [sess],
    },
  ]);

  const out = sanitized[0].sessions[0];
  assert.equal(out.audio_url, undefined);
  assert.equal(out.common_fields.id_number_cccd.value, '0010******79');
  assert.equal(out.common_fields.id_number_cccd.original_value, undefined);
  assert.equal(out.audit_logs?.[0].old_value, '0010******78');
  assert.equal(out.audit_logs?.[0].new_value, '0010******79');
  assert.equal(out.common_fields.next_action, 'Đối chiếu CCCD 0010******80 trước khi ký');
  assert.equal(out.common_fields.special_terms[0], 'Ghi nhận CCCD 0010******81');
  assert.equal(out.policy_warnings[0].message, 'Phát hiện 0010******82');
  assert.equal(out.follow_up_tasks?.[0].title, 'Xác minh 0010******83');
  assert.equal(sanitized[0].previous_notes[0], 'Khách gửi CCCD 0010******84 từ hôm qua');

  const serialized = JSON.stringify(sanitized);
  for (const raw of ['001092045678', '001 092 045 679', '001092045680', '0010-9204-5681', '001092045682', '001092045683', '001092045684']) {
    assert.ok(!serialized.includes(raw), `Không được còn CCCD gốc: ${raw}`);
  }
});

test('Agreement Normalization: xác minh speaker_role, hạ câu hỏi/lời Sales xuống unconfirmed/proposed_by_sales, chỉ giữ agreed khi khách chốt rõ', () => {
  const segs: TranscriptSegment[] = [
    { id: 's_cust_q', speaker_raw: 'SPK_2', speaker_role: 'CUSTOMER_1', speaker_label: 'Khách', start_sec: 0, end_sec: 5, text: 'Căn này 3 tỷ rưỡi à em?' },
    { id: 's_sales', speaker_raw: 'SPK_1', speaker_role: 'SALES', speaker_label: 'Sales', start_sec: 6, end_sec: 10, text: 'Dạ 3 tỷ rưỡi anh ạ.' },
    { id: 's_cust_ok', speaker_raw: 'SPK_2', speaker_role: 'CUSTOMER_1', speaker_label: 'Khách', start_sec: 11, end_sec: 16, text: 'Ừ ok em, chốt mua căn S2.05-1208 luôn nhé.' },
  ];
  const segById = new Map(segs.map((s) => [s.id, s]));

  // 1. Khách hỏi và AI bỏ trống agreement_status -> unconfirmed
  const f1 = normalizeExtractedField({ value: 3500000000, status: 'review', confidence: 0.9, evidence_seg_id: 's_cust_q' }, segById);
  assert.equal(f1.agreement_status, 'unconfirmed');

  // 2. Khách chỉ đặt câu hỏi nhưng AI gán nhầm agreed -> vẫn bị hạ xuống unconfirmed
  const f2 = normalizeExtractedField({ value: 3500000000, status: 'review', confidence: 0.9, evidence_seg_id: 's_cust_q', source_type: 'transcript_customer_confirmed', agreement_status: 'agreed' }, segById);
  assert.equal(f2.agreement_status, 'unconfirmed');

  // 3. AI gán nhầm source_type là khách + agreed nhưng evidence_seg_id thực tế lại là lời SALES -> sửa về transcript_sales_only & proposed_by_sales
  const f3 = normalizeExtractedField({ value: 3500000000, status: 'review', confidence: 0.9, evidence_seg_id: 's_sales', source_type: 'transcript_customer_confirmed', agreement_status: 'agreed' }, segById);
  assert.equal(f3.source_type, 'transcript_sales_only');
  assert.equal(f3.agreement_status, 'proposed_by_sales');

  // 4. AI trả agreed nhưng evidence_seg_id không tồn tại -> hạ xuống unconfirmed
  const f4 = normalizeExtractedField({ value: 'S2.05-1208', status: 'review', confidence: 0.9, evidence_seg_id: 'non_existent', agreement_status: 'agreed' }, segById);
  assert.equal(f4.agreement_status, 'unconfirmed');
  const existing = normalizeExtractedField({ ...f4, source_type: 'crm_existing', agreement_status: 'agreed' }, segById);
  assert.equal(existing.agreement_status, 'unconfirmed');

  // 5. Khách xác nhận rõ ràng (CUSTOMER_1 + câu chốt) + có evidence_seg_id hợp lệ -> giữ agreed
  const f5 = normalizeExtractedField({ value: 'S2.05-1208', status: 'review', confidence: 0.95, evidence_seg_id: 's_cust_ok', source_type: 'transcript_customer_confirmed', agreement_status: 'agreed' }, segById);
  assert.equal(f5.source_type, 'transcript_customer_confirmed');
  assert.equal(f5.agreement_status, 'agreed');
});

test('Agreement Normalization: chặn câu phủ định và câu hỏi có chứa từ "chốt" không bị gán nhầm agreed', () => {
  const segs: TranscriptSegment[] = [
    { id: 's_neg_chot', speaker_raw: 'SPK_2', speaker_role: 'CUSTOMER_1', speaker_label: 'Khách', start_sec: 0, end_sec: 5, text: 'Anh chưa chốt căn này đâu, để về bàn thêm với vợ.' },
    { id: 's_neg_agree', speaker_raw: 'SPK_2', speaker_role: 'CUSTOMER_1', speaker_label: 'Khách', start_sec: 6, end_sec: 10, text: 'Không đồng ý mức giá 3 tỷ rưỡi này nhé.' },
    { id: 's_q_chot', speaker_raw: 'SPK_2', speaker_role: 'CUSTOMER_1', speaker_label: 'Khách', start_sec: 11, end_sec: 16, text: 'Căn này chốt luôn hôm nay có được không em?' },
    { id: 's_q_no_mark', speaker_raw: 'SPK_2', speaker_role: 'CUSTOMER_1', speaker_label: 'Khách', start_sec: 17, end_sec: 21, text: 'Chốt giá này thì có chiết khấu thêm được không' },
    { id: 's_neutral', speaker_raw: 'SPK_2', speaker_role: 'CUSTOMER_1', speaker_label: 'Khách', start_sec: 22, end_sec: 26, text: 'Anh thấy căn S2.05-1208 cũng tạm.' },
  ];
  const segById = new Map(segs.map((s) => [s.id, s]));

  for (const id of ['s_neg_chot', 's_neg_agree', 's_q_chot', 's_q_no_mark', 's_neutral']) {
    const res = normalizeExtractedField(
      {
        value: 'S2.05-1208',
        status: 'review',
        confidence: 0.9,
        evidence_seg_id: id,
        source_type: 'transcript_customer_confirmed',
        agreement_status: 'agreed',
      },
      segById
    );
    assert.equal(res.agreement_status, 'unconfirmed', `Phải hạ ${id} xuống unconfirmed`);
  }
});

test('Rule Engine: chặn (error) khi căn đang ở trạng thái "Đang giữ chỗ" (S2.06-0904)', () => {
  const sess = cloneSession(SAMPLE_SALE_SESSION);
  sess.common_fields.unit_code.value = 'S2.06-0904';
  sess.sale_fields.listed_price_vnd.value = 2680000000;
  sess.sale_fields.final_price_vnd.value = 2680000000;
  const alerts = runDeterministicPolicyChecks(sess);
  const reserved = alerts.find((a) => a.rule_code === 'KB_UNIT_RESERVED');
  assert.ok(reserved);
  assert.equal(reserved.severity, 'error');
});

test('Rule Engine: chặn (error) khi loại giao dịch không khớp quỹ căn (căn bán nhưng chọn RENT)', () => {
  const sess = cloneSession(SAMPLE_SALE_SESSION);
  sess.transaction_type = 'RENT';
  const alerts = runDeterministicPolicyChecks(sess);
  const mismatch = alerts.find((a) => a.rule_code === 'KB_TRANSACTION_MISMATCH');
  assert.ok(mismatch);
  assert.equal(mismatch.severity, 'error');
});

test('Rule Engine: chặn (error) khi giá niêm yết lệch bảng hàng KB > 1%', () => {
  const sess = cloneSession(SAMPLE_SALE_SESSION);
  sess.sale_fields.listed_price_vnd.value = 3800000000;
  const alerts = runDeterministicPolicyChecks(sess);
  const priceErr = alerts.find((a) => a.rule_code === 'KB_LISTED_PRICE_MISMATCH');
  assert.ok(priceErr);
  assert.equal(priceErr.severity, 'error');
});

test('Rule Engine: chặn (error) khi chính sách VAY_70 nhưng nhập chiết khấu 8% và sai giá sau chiết khấu', () => {
  const sess = cloneSession(SAMPLE_SALE_SESSION);
  sess.sale_fields.payment_policy.value = 'VAY_70';
  sess.sale_fields.discount_percent.value = 8;
  const alerts = runDeterministicPolicyChecks(sess);
  assert.ok(alerts.some((a) => a.rule_code === 'KB_DISCOUNT_POLICY_CONFLICT' && a.severity === 'error'));
  assert.ok(alerts.some((a) => a.rule_code === 'KB_FINAL_PRICE_CALC_ERROR' && a.severity === 'error'));
});

test('Rule Engine: cảnh báo (warning) khi mã căn không tồn tại trong KB và khi trường mới do Sales đề xuất', () => {
  const sess = cloneSession(SAMPLE_SALE_SESSION);
  sess.common_fields.unit_code.value = 'S9.99-9999';
  const alerts = runDeterministicPolicyChecks(sess);
  assert.ok(alerts.some((a) => a.rule_code === 'KB_UNIT_NOT_FOUND' && a.severity === 'warning'));
  assert.ok(alerts.some((a) => a.rule_code === 'AGREEMENT_UNCONFIRMED' && a.severity === 'warning'));
});

test('Rule Engine: Mẫu Cho thuê hợp lệ không có lỗi chặn (0 blocking errors)', () => {
  const sess = cloneSession(SAMPLE_RENT_SESSION);
  const errors = runDeterministicPolicyChecks(sess).filter((a) => a.severity === 'error');
  assert.equal(errors.length, 0);
});

test('Kiểm tra lời thoại trước khi tạo phiên từ bản ghi 3 giây', () => {
  const segment = { ...SAMPLE_RENT_SESSION.segments[0], start_sec: 0, end_sec: 3, text: 'Xin chào' };
  assert.doesNotThrow(() => validateTranscript([segment], 3));
  assert.throws(() => validateTranscript([segment, { ...segment, start_sec: 3, end_sec: 12 }], 3), /không khớp/);
  assert.throws(() => validateTranscript([], 3), /Không nhận diện/);
});

test('Ba giây im lặng, nền rất nhỏ hoặc một tiếng click chưa đủ để gửi ASR', () => {
  const samples = new Float32Array(3 * 16000);
  assert.equal(hasAudibleSignal(samples, 16000), false);
  samples.fill(0.0001);
  samples[1000] = 0.8;
  assert.equal(hasAudibleSignal(samples, 16000), false);
  for (let i = 0; i < 3200; i++) samples[i] = 0.02 * Math.sin(i / 10);
  assert.equal(hasAudibleSignal(samples, 16000), true);
});

test('UNKNOWN giữ lời thoại đúng thứ tự và che CCCD trước khi duyệt ghi chú', () => {
  const segment = SAMPLE_RENT_SESSION.segments[0];
  const draft = makeConsultationNote('c1', [
    { ...segment, text: 'Tôi cần hai phòng ngủ.' },
    { ...segment, text: 'CCCD 001092045678. Cuối tuần gọi lại.' },
  ]);
  assert.deepEqual(draft, { customer_id: 'c1', transaction_type: 'UNKNOWN',
    text: 'Tôi cần hai phòng ngủ.\nCCCD 0010******78. Cuối tuần gọi lại.' });
});
