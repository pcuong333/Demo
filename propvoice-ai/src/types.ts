export type TransactionType = 'SALE' | 'RENT';

export type FieldStatus = 'filled' | 'review' | 'missing';

export type FieldSourceType =
  | 'transcript_customer_confirmed'
  | 'transcript_sales_only'
  | 'kb_inferred'
  | 'crm_existing'
  | 'manual_edit';

export type AgreementStatus =
  | 'agreed'
  | 'proposed_by_sales'
  | 'customer_request'
  | 'unconfirmed';

export type SessionOrigin = 'SAMPLE_MOCK' | 'REAL_AI';

export interface TraceableField<T = string | number | null> {
  value: T;
  original_value?: T;
  status: FieldStatus;
  confidence: number;
  evidence_seg_id: string | null;
  source_type?: FieldSourceType;
  agreement_status?: AgreementStatus;
  note?: string;
}

export interface TranscriptSegment {
  id: string;
  speaker_raw: string;
  speaker_role: 'SALES' | 'CUSTOMER_1' | 'CUSTOMER_2' | 'CUSTOMER_3';
  speaker_label: string;
  start_sec: number;
  end_sec: number;
  text: string;
}

export interface PolicyWarning {
  field: string;
  severity: 'warning' | 'error';
  message: string;
  rule_code?: string;
  deterministic?: boolean;
}

export interface FollowUpTask {
  id: string;
  title: string;
  due_datetime: string;
  assignee: string;
  status: 'pending' | 'done';
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: 'edit' | 'restore' | 'commit' | 'status_change';
  field_label: string;
  old_value: string;
  new_value: string;
}

export interface CommonFields {
  customer_name: TraceableField<string | null>;
  phone: TraceableField<string | null>;
  id_number_cccd: TraceableField<string | null>;
  address: TraceableField<string | null>;
  unit_code: TraceableField<string | null>;
  considered_units: string[];
  objections: string[];
  next_action: string;
  special_terms: string[];
}

export interface SaleFields {
  listed_price_vnd: TraceableField<number | null>;
  payment_policy: TraceableField<string | null>;
  discount_percent: TraceableField<number | null>;
  final_price_vnd: TraceableField<number | null>;
  deposit_amount_vnd: TraceableField<number | null>;
  expected_sign_date: TraceableField<string | null>;
}

export interface RentFields {
  monthly_rent_vnd: TraceableField<number | null>;
  deposit_months: TraceableField<number | null>;
  deposit_amount_vnd: TraceableField<number | null>;
  payment_cycle_months: TraceableField<number | null>;
  lease_duration_months: TraceableField<number | null>;
  handover_date: TraceableField<string | null>;
  furniture_status: TraceableField<string | null>;
  management_fee_payer: TraceableField<string | null>;
}

export interface ExtractionSession {
  session_id: string;
  customer_id: string;
  title: string;
  created_at: string;
  duration_sec: number;
  speaker_count: number;
  environment: string;
  audio_url?: string;
  audio_name?: string;
  origin?: SessionOrigin;
  consent_confirmed?: boolean;
  committed: boolean;
  committed_at?: string;
  committed_by?: string;
  transaction_type: TransactionType;
  intent_history_note: string;
  segments: TranscriptSegment[];
  common_fields: CommonFields;
  sale_fields: SaleFields;
  rent_fields: RentFields;
  policy_warnings: PolicyWarning[];
  follow_up_tasks?: FollowUpTask[];
  audit_logs?: AuditLogEntry[];
}

export type PipelineStage = 'Mới' | 'Đang tư vấn' | 'Sắp chốt cọc' | 'Đã chốt';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  stage: PipelineStage;
  source: string;
  assigned_sales: string;
  previous_notes: string[];
  sessions: ExtractionSession[];
}

export interface InventoryUnit {
  code: string;
  building: string;
  type: 'Studio' | '1PN+' | '2PN' | '3PN';
  area_m2: number;
  direction: string;
  transaction: TransactionType;
  price_vnd: number;
  furniture?: string;
  management_fee_vnd?: number;
  status: 'Còn hàng' | 'Đang giữ chỗ';
}

export interface SalesPolicy {
  code: string;
  name: string;
  discount_percent: number;
  loan_percent: number;
  grace_period_months: number;
  description: string;
}
