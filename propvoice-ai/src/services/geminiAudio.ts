import { maskPiiInText } from '../utils/formatters';
import { AgreementStatus, Customer, ExtractionSession, FieldSourceType, TraceableField, TranscriptSegment } from '../types';
import { INVENTORY_UNITS, NORMALIZATION_RULES_TEXT, PROJECT_NAME, SALES_POLICIES } from '../data/knowledgeBase';

const VALID_SOURCES: FieldSourceType[] = [
  'transcript_customer_confirmed',
  'transcript_sales_only',
  'kb_inferred',
  'crm_existing',
  'manual_edit',
];

const VALID_AGREEMENTS: AgreementStatus[] = [
  'agreed',
  'proposed_by_sales',
  'customer_request',
  'unconfirmed',
];

const CONFIRMATION_CUE_REGEX = /(chốt|đồng ý|nhất trí|ok\b|okay|được đấy|lấy căn|đặt cọc|ký luôn|đứng tên)/i;
const NEGATION_OR_HESITATION_REGEX = /(chưa|không|chẳng|đừng|khoan|tạm thời chưa|chưa chắc|để.{0,20}(suy nghĩ|xem lại|hỏi lại|bàn lại|bàn thêm))/i;
const QUESTION_CUE_REGEX = /(\?|\b(à|hả|phải không|được không|có được không|bao nhiêu|thế nào|nhỉ|chứ)\s*\??$)/i;

/**
 * Chuẩn hóa nguồn chứng cứ & mức đồng thuận cho kết quả trích xuất từ AI thật.
 * Nguyên tắc bảo thủ:
 * - Xác minh speaker_role thực tế của câu chứng cứ trong segments (nếu là SALES thì KHÔNG bao giờ cho phép "agreed").
 * - Chỉ cho phép "agreed" khi câu chứng cứ thuộc về khách hàng (CUSTOMER_*) và không phải câu hỏi đơn thuần chưa xác nhận.
 */
export function normalizeExtractedField<T>(
  field: TraceableField<T> | undefined,
  segById: Map<string, TranscriptSegment>
): TraceableField<T> {
  if (!field || field.value === null || field.value === undefined || field.value === '') {
    return {
      value: null as T,
      status: 'missing',
      confidence: 0,
      evidence_seg_id: field?.evidence_seg_id || null,
    };
  }

  const seg = field.evidence_seg_id ? segById.get(field.evidence_seg_id) : undefined;
  const isSalesEvidence = Boolean(seg && seg.speaker_role === 'SALES');
  const isCustomerEvidence = Boolean(seg && /^CUSTOMER_[1-3]$/.test(seg.speaker_role));

  let inferredSource: FieldSourceType =
    field.source_type && VALID_SOURCES.includes(field.source_type)
      ? field.source_type
      : isSalesEvidence
      ? 'transcript_sales_only'
      : isCustomerEvidence
      ? 'transcript_customer_confirmed'
      : 'kb_inferred';

  // Nếu câu chứng cứ thực tế thuộc về SALES, ép nguồn về transcript_sales_only (chống gán nhầm nguồn khách)
  if (isSalesEvidence && inferredSource === 'transcript_customer_confirmed') {
    inferredSource = 'transcript_sales_only';
  }

  let inferredAgreement: AgreementStatus =
    field.agreement_status && VALID_AGREEMENTS.includes(field.agreement_status)
      ? field.agreement_status
      : inferredSource === 'transcript_sales_only'
      ? 'proposed_by_sales'
      : 'unconfirmed';

  // Nếu nguồn hoặc câu chứng cứ thực tế là lời Sales nói, không bao giờ cho phép trạng thái "agreed"
  if (inferredSource === 'transcript_sales_only' || isSalesEvidence) {
    if (inferredAgreement === 'agreed') {
      inferredAgreement = 'proposed_by_sales';
    }
  } else if (inferredAgreement === 'agreed') {
    // Chỉ cho phép "agreed" khi có câu chứng cứ thực sự của khách, có tín hiệu xác nhận,
    // KHÔNG chứa phủ định/do dự và KHÔNG phải câu hỏi (kể cả câu hỏi có từ "chốt")
    const text = seg?.text.trim() || '';
    const hasNegation = NEGATION_OR_HESITATION_REGEX.test(text);
    const isQuestion = text.endsWith('?') || QUESTION_CUE_REGEX.test(text);
    const hasConfirmCue = CONFIRMATION_CUE_REGEX.test(text);
    if (!isCustomerEvidence || hasNegation || isQuestion || !hasConfirmCue) {
      inferredAgreement = 'unconfirmed';
    }
  }

  return {
    ...field,
    source_type: inferredSource,
    agreement_status: inferredAgreement,
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function validateTranscript(segments: TranscriptSegment[], durationSec: number): void {
  if (!segments.length || segments.every(segment => !segment?.text?.trim())) {
    throw new Error('Không nhận diện được lời nói rõ ràng. Hãy kiểm tra micro và ghi âm lại.');
  }
  for (const segment of segments) {
    if (!segment?.text?.trim() || !Number.isFinite(segment.start_sec) || !Number.isFinite(segment.end_sec)
      || segment.start_sec < 0 || segment.end_sec <= segment.start_sec || segment.end_sec > durationSec) {
      throw new Error(`Mốc thời gian AI trả về không khớp với bản ghi ${durationSec} giây. Đã bỏ kết quả này, chưa tạo bản nháp CRM.`);
    }
  }
}

type GeminiPart = { text: string } | { inline_data: { mime_type: string; data: string } };

async function requestJson(apiKey: string, parts: GeminiPart[]) {
  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-2.5-flash-lite',
    'gemini-3.0-flash',
    'gemini-2.5-flash',
  ];

  const requestBody = JSON.stringify({
    contents: [{ parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  });

  let res: Response | null = null;
  let lastErr = '';

  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const attempt = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: requestBody,
    });
    if (attempt.ok) {
      res = attempt;
      break;
    }
    lastErr = `(${attempt.status} - ${model}): ${(await attempt.text()).slice(0, 220)}`;
    if (attempt.status !== 404) {
      throw new Error(`Gemini API lỗi ${lastErr}`);
    }
  }

  if (!res) {
    throw new Error(`Gemini API lỗi ${lastErr}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Không nhận được dữ liệu JSON từ Gemini API.');
  }

  return JSON.parse(rawText);
}

export function hasAudibleSignal(samples: Float32Array, sampleRate: number): boolean {
  // Ignore isolated clicks. This is a quiet-signal filter, not a speech classifier.
  const frame = Math.max(1, Math.round(sampleRate * 0.02));
  let consecutive = 0;
  for (let start = 0; start + frame <= samples.length; start += frame) {
    let energy = 0;
    for (let i = start; i < start + frame; i++) energy += samples[i] * samples[i];
    consecutive = energy / frame > 0.000001 ? consecutive + 1 : 0;
    if (consecutive >= 3) return true;
  }
  return false;
}

export interface ConsultationNoteDraft {
  transaction_type: 'UNKNOWN';
  customer_id: string;
  text: string;
}

export function makeConsultationNote(customerId: string, segments: TranscriptSegment[]): ConsultationNoteDraft {
  return {
    transaction_type: 'UNKNOWN',
    customer_id: customerId,
    text: segments.map(segment => maskPiiInText(segment.text).masked).join('\n'),
  };
}

export async function processAudioWithGemini(params: {
  apiKey: string;
  audioBlob: Blob;
  audioName: string;
  customer: Customer;
  durationSec: number;
}): Promise<ExtractionSession | ConsultationNoteDraft> {
  const { apiKey, audioBlob, audioName, customer } = params;
  const decoder = new OfflineAudioContext(1, 1, 16000);
  let decoded: AudioBuffer;
  try {
    decoded = await decoder.decodeAudioData(await audioBlob.arrayBuffer());
  } catch {
    throw new Error('Không đọc được âm thanh để kiểm tra bản ghi. Hãy ghi lại hoặc tải file WAV.');
  }
  const audible = Array.from({ length: decoded.numberOfChannels }, (_, ch) => decoded.getChannelData(ch))
    .some(channel => hasAudibleSignal(channel, decoded.sampleRate));
  if (!audible) throw new Error('Bản ghi im lặng hoặc âm thanh quá nhỏ. Chưa tạo bản nháp CRM.');

  const audioDuration = Math.ceil(decoded.duration);
  const transcription = await requestJson(apiKey, [
    { text: `Chép nguyên văn lời nói nghe rõ trong bản ghi dài tối đa ${audioDuration} giây.
Nếu chỉ có tiếng nền, tiếng động, nhạc hoặc im lặng, trả {"segments":[]}. Không đoán nội dung.
Trả JSON với segments gồm id, speaker_raw, speaker_role (SALES hoặc CUSTOMER_1, CUSTOMER_2...),
speaker_label, start_sec, end_sec và text. Chỉ tạo đoạn có lời nói nghe rõ.` },
    { inline_data: { mime_type: audioBlob.type || 'audio/mp3', data: await blobToBase64(audioBlob) } },
  ]);
  const segments: TranscriptSegment[] = Array.isArray(transcription?.segments) ? transcription.segments : [];
  validateTranscript(segments, audioDuration);

  const systemPrompt = `Trích xuất dữ liệu CRM cho dự án ${PROJECT_NAME} từ các câu thoại sau:
${JSON.stringify(segments)}
Phân loại SALE, RENT hoặc UNKNOWN nếu chưa có bằng chứng giao dịch. Chỉ lấy nội dung được nói.
3. Chuẩn hóa văn nói tiền tệ tiếng Việt theo quy tắc:
${NORMALIZATION_RULES_TEXT}
4. Đối chiếu Knowledge Base dưới đây để chuẩn hóa mã căn, giá niêm yết và phát hiện sai lệch chính sách (đưa vào policy_warnings):
- BẢNG HÀNG MẪU: ${JSON.stringify(INVENTORY_UNITS)}
- CHÍNH SÁCH BÁN HÀNG: ${JSON.stringify(SALES_POLICIES)}
- HỒ SƠ KHÁCH HÀNG CŨ TRÊN CRM: Tên="${customer.name}", SĐT="${customer.phone}", Ghi chú cũ=${JSON.stringify(customer.previous_notes)}
5. NGUYÊN TẮC ANTI-HALLUCINATION & PHÂN BIỆT ĐỒNG THUẬN:
- Trường nào KHÔNG được nhắc tới trong audio (như CCCD, địa chỉ, ngày ký...) BẮT BUỘC trả value=null, status="missing", confidence=0. Tuyệt đối không tự bịa.
- Phân biệt rõ "source_type" ("transcript_customer_confirmed" | "transcript_sales_only" | "kb_inferred" | "crm_existing") và "agreement_status" ("agreed" | "proposed_by_sales" | "customer_request" | "unconfirmed"). TUYỆT ĐỐI KHÔNG biến điều chỉ do Sales nói thành "agreed" nếu khách chưa xác nhận đồng ý.
6. Với trường tiền tệ và mã căn đã trích xuất, đặt status="review" để Sales kiểm tra lại; gắn đúng evidence_seg_id trỏ tới id của segment trong mảng segments.

CHỈ TRẢ VỀ JSON HỢP LỆ theo đúng cấu trúc sau:
{
  "title": "Tiêu đề ngắn gọn cho buổi tư vấn",
  "speaker_count": 2,
  "environment": "Mô tả môi trường âm thanh (vd: Phòng kín / Có tiếng ồn nền)",
  "transaction_type": "SALE, RENT hoặc UNKNOWN",
  "intent_history_note": "Tóm tắt diễn biến ý định của khách",
  "common_fields": {
    "customer_name": { "value": "string|null", "status": "filled|review|missing", "confidence": 0.95, "evidence_seg_id": "seg_1|null", "source_type": "transcript_customer_confirmed|transcript_sales_only|kb_inferred|crm_existing", "agreement_status": "agreed|proposed_by_sales|customer_request|unconfirmed" },
    "phone": { "value": "string|null", "status": "filled|review|missing", "confidence": 0.95, "evidence_seg_id": "seg_1|null", "source_type": "crm_existing|transcript_customer_confirmed", "agreement_status": "agreed|unconfirmed" },
    "id_number_cccd": { "value": "string|null", "status": "filled|review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed", "agreement_status": "agreed|unconfirmed" },
    "address": { "value": "string|null", "status": "filled|review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed", "agreement_status": "agreed|unconfirmed" },
    "unit_code": { "value": "string|null", "status": "review|missing", "confidence": 0.9, "evidence_seg_id": "seg_1|null", "source_type": "transcript_customer_confirmed|transcript_sales_only|kb_inferred", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "considered_units": [],
    "objections": [],
    "next_action": "string",
    "special_terms": []
  },
  "sale_fields": {
    "listed_price_vnd": { "value": "number|null", "status": "review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_sales_only|kb_inferred|transcript_customer_confirmed", "agreement_status": "proposed_by_sales|agreed|unconfirmed" },
    "payment_policy": { "value": "TTS_100|TIEN_DO|VAY_70|string|null", "status": "filled|review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "discount_percent": { "value": "number|null", "status": "filled|review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "kb_inferred|transcript_sales_only", "agreement_status": "unconfirmed|proposed_by_sales|agreed" },
    "final_price_vnd": { "value": "number|null", "status": "review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "kb_inferred|transcript_sales_only", "agreement_status": "unconfirmed|proposed_by_sales|agreed" },
    "deposit_amount_vnd": { "value": "number|null", "status": "review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "expected_sign_date": { "value": "string|null", "status": "filled|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" }
  },
  "rent_fields": {
    "monthly_rent_vnd": { "value": "number|null", "status": "review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "deposit_months": { "value": "number|null", "status": "filled|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "deposit_amount_vnd": { "value": "number|null", "status": "review|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "kb_inferred|transcript_customer_confirmed", "agreement_status": "agreed|unconfirmed" },
    "payment_cycle_months": { "value": "number|null", "status": "filled|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "lease_duration_months": { "value": "number|null", "status": "filled|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "handover_date": { "value": "string|null", "status": "filled|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_customer_confirmed|transcript_sales_only", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "furniture_status": { "value": "string|null", "status": "filled|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_sales_only|kb_inferred", "agreement_status": "agreed|proposed_by_sales|unconfirmed" },
    "management_fee_payer": { "value": "string|null", "status": "filled|missing", "confidence": 0, "evidence_seg_id": null, "source_type": "transcript_sales_only|transcript_customer_confirmed", "agreement_status": "agreed|proposed_by_sales|unconfirmed" }
  },
  "policy_warnings": [
    { "field": "string", "severity": "warning", "message": "string" }
  ]
}`;

  const parsed = await requestJson(apiKey, [{ text: systemPrompt }]);
  if (parsed.transaction_type === 'UNKNOWN') return makeConsultationNote(customer.id, segments);
  if (!['SALE', 'RENT'].includes(parsed.transaction_type)) {
    throw new Error('AI trả về loại giao dịch không hợp lệ. Vui lòng thử lại.');
  }
  const segById = new Map(segments.map((s) => [s.id, s]));

  const normCommon = {
    ...parsed.common_fields,
    customer_name: normalizeExtractedField<string | null>(parsed.common_fields?.customer_name, segById),
    phone: normalizeExtractedField<string | null>(parsed.common_fields?.phone, segById),
    id_number_cccd: normalizeExtractedField<string | null>(parsed.common_fields?.id_number_cccd, segById),
    address: normalizeExtractedField<string | null>(parsed.common_fields?.address, segById),
    unit_code: normalizeExtractedField<string | null>(parsed.common_fields?.unit_code, segById),
    considered_units: Array.isArray(parsed.common_fields?.considered_units) ? parsed.common_fields.considered_units : [],
    objections: Array.isArray(parsed.common_fields?.objections) ? parsed.common_fields.objections : [],
    next_action: parsed.common_fields?.next_action || '',
    special_terms: Array.isArray(parsed.common_fields?.special_terms) ? parsed.common_fields.special_terms : [],
  };

  const normSale = {
    listed_price_vnd: normalizeExtractedField<number | null>(parsed.sale_fields?.listed_price_vnd, segById),
    payment_policy: normalizeExtractedField<string | null>(parsed.sale_fields?.payment_policy, segById),
    discount_percent: normalizeExtractedField<number | null>(parsed.sale_fields?.discount_percent, segById),
    final_price_vnd: normalizeExtractedField<number | null>(parsed.sale_fields?.final_price_vnd, segById),
    deposit_amount_vnd: normalizeExtractedField<number | null>(parsed.sale_fields?.deposit_amount_vnd, segById),
    expected_sign_date: normalizeExtractedField<string | null>(parsed.sale_fields?.expected_sign_date, segById),
  };

  const normRent = {
    monthly_rent_vnd: normalizeExtractedField<number | null>(parsed.rent_fields?.monthly_rent_vnd, segById),
    deposit_months: normalizeExtractedField<number | null>(parsed.rent_fields?.deposit_months, segById),
    deposit_amount_vnd: normalizeExtractedField<number | null>(parsed.rent_fields?.deposit_amount_vnd, segById),
    payment_cycle_months: normalizeExtractedField<number | null>(parsed.rent_fields?.payment_cycle_months, segById),
    lease_duration_months: normalizeExtractedField<number | null>(parsed.rent_fields?.lease_duration_months, segById),
    handover_date: normalizeExtractedField<string | null>(parsed.rent_fields?.handover_date, segById),
    furniture_status: normalizeExtractedField<string | null>(parsed.rent_fields?.furniture_status, segById),
    management_fee_payer: normalizeExtractedField<string | null>(parsed.rent_fields?.management_fee_payer, segById),
  };

  const now = new Date();
  const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  return {
    session_id: `sess_${Date.now()}`,
    customer_id: customer.id,
    title: parsed.title || `Buổi tư vấn (${audioName})`,
    created_at: createdAt,
    duration_sec: audioDuration,
    speaker_count: parsed.speaker_count || 2,
    environment: parsed.environment || 'Ghi âm trực tiếp',
    audio_url: URL.createObjectURL(audioBlob),
    audio_name: audioName,
    origin: 'REAL_AI',
    consent_confirmed: true,
    committed: false,
    transaction_type: parsed.transaction_type === 'RENT' ? 'RENT' : 'SALE',
    intent_history_note: parsed.intent_history_note || '',
    segments,
    common_fields: normCommon,
    sale_fields: normSale,
    rent_fields: normRent,
    policy_warnings: Array.isArray(parsed.policy_warnings) ? parsed.policy_warnings : [],
  };
}
