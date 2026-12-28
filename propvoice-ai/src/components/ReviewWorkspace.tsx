import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSignature,
  History,
  Link2,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  Info,
} from 'lucide-react';
import { AuditLogEntry, ExtractionSession, FieldStatus, FollowUpTask, TraceableField, TransactionType } from '../types';
import { SALES_POLICIES } from '../data/knowledgeBase';
import { countMissingFields, formatTime, formatVnd, maskPiiInText } from '../utils/formatters';
import { runDeterministicPolicyChecks } from '../utils/policyValidator';
import { generateNaturalSessionAudio } from '../services/geminiTts';

interface Props {
  session: ExtractionSession;
  apiKey: string;
  salesRepName: string;
  onUpdateSession: (updated: ExtractionSession) => void;
  onBack: () => void;
  onGoContract: () => void;
  onOpenSettings: () => void;
}

function StatusBadge({ status }: { status: FieldStatus }) {
  if (status === 'filled') {
    return (
      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
        Tự tin
      </span>
    );
  }
  if (status === 'review') {
    return (
      <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
        Cần kiểm tra
      </span>
    );
  }
  return (
    <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
      Thiếu thông tin
    </span>
  );
}

export const ReviewWorkspace: React.FC<Props> = ({
  session,
  apiKey,
  salesRepName,
  onUpdateSession,
  onBack,
  onGoContract,
  onOpenSettings,
}) => {
  const [highlightedSegId, setHighlightedSegId] = useState<string | null>(null);
  const [newSpecialTerm, setNewSpecialTerm] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('2026-12-23T20:00');
  const [newTaskAssignee, setNewTaskAssignee] = useState(salesRepName);
  const [currentAudioSec, setCurrentAudioSec] = useState<number>(-1);
  const [isGeneratingTts, setIsGeneratingTts] = useState(false);
  const [ttsProgress, setTtsProgress] = useState('');
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [maskPii, setMaskPii] = useState(true);
  const [showCccd, setShowCccd] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const nowStamp = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  const prependAudit = (
    action: AuditLogEntry['action'],
    fieldLabel: string,
    oldVal: unknown,
    newVal: unknown
  ): AuditLogEntry[] => {
    const entry: AuditLogEntry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowStamp(),
      actor: salesRepName,
      action,
      field_label: fieldLabel,
      old_value: oldVal === null || oldVal === undefined || oldVal === '' ? '(Trống)' : String(oldVal),
      new_value: newVal === null || newVal === undefined || newVal === '' ? '(Trống)' : String(newVal),
    };
    return [entry, ...(session.audit_logs || [])].slice(0, 30);
  };

  const addFollowUpTask = (titleOverride?: string) => {
    const title = (titleOverride ?? newTaskTitle).trim();
    if (!title) return;
    const task: FollowUpTask = {
      id: `task_${Date.now()}`,
      title,
      due_datetime: newTaskDue.replace('T', ' '),
      assignee: newTaskAssignee.trim() || salesRepName,
      status: 'pending',
    };
    onUpdateSession({
      ...session,
      follow_up_tasks: [task, ...(session.follow_up_tasks || [])],
      audit_logs: prependAudit('status_change', 'Follow-up Task', '(Mới)', `${title} (${task.due_datetime})`),
    });
    if (!titleOverride) setNewTaskTitle('');
  };

  const toggleTaskStatus = (taskId: string) => {
    const tasks = session.follow_up_tasks || [];
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    const nextStatus = target.status === 'done' ? 'pending' : 'done';
    onUpdateSession({
      ...session,
      follow_up_tasks: tasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
      audit_logs: prependAudit(
        'status_change',
        `Task: ${target.title.slice(0, 32)}`,
        target.status === 'done' ? 'Hoàn thành' : 'Chờ xử lý',
        nextStatus === 'done' ? 'Hoàn thành' : 'Chờ xử lý'
      ),
    });
  };

  const removeTask = (taskId: string) => {
    onUpdateSession({
      ...session,
      follow_up_tasks: (session.follow_up_tasks || []).filter((t) => t.id !== taskId),
    });
  };

  const hasPiiInTranscript = session.segments.some((s) => maskPiiInText(s.text).hasPii);

  const handleUpgradeVoice = async () => {
    setTtsError(null);
    // Bảo vệ audio ghi âm thật: tuyệt đối không ghi đè audio gốc của phiên REAL_AI bằng giọng TTS tổng hợp
    if (session.origin !== 'SAMPLE_MOCK') {
      return;
    }
    if (!apiKey.trim()) {
      onOpenSettings();
      return;
    }
    try {
      setIsGeneratingTts(true);
      const updated = await generateNaturalSessionAudio({
        apiKey,
        session,
        onProgress: (cur, tot) => setTtsProgress(`Đang tạo giọng câu ${cur}/${tot}...`),
      });
      onUpdateSession(updated);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'Lỗi tạo giọng AI.');
    } finally {
      setIsGeneratingTts(false);
      setTtsProgress('');
    }
  };

  const missingFields = countMissingFields(session);
  const deterministicAlerts = runDeterministicPolicyChecks(session);
  const allAlerts = [...deterministicAlerts, ...session.policy_warnings];
  const blockingErrors = allAlerts.filter((a) => a.severity === 'error');

  const playFromTime = (startSec: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = startSec;
    audioRef.current.play().catch(() => {});
  };

  const jumpToEvidence = (segId: string | null) => {
    if (!segId) return;
    setHighlightedSegId(null);
    const seg = session.segments.find((s) => s.id === segId);
    if (seg) {
      playFromTime(seg.start_sec);
    }
    requestAnimationFrame(() => {
      setHighlightedSegId(segId);
      const el = document.getElementById(`transcript-${segId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const updateCommonField = <K extends 'customer_name' | 'phone' | 'id_number_cccd' | 'address' | 'unit_code'>(
    key: K,
    val: string
  ) => {
    const clean = val.trim() === '' ? null : val;
    const prev = session.common_fields[key];
    onUpdateSession({
      ...session,
      common_fields: {
        ...session.common_fields,
        [key]: {
          ...prev,
          original_value: prev.original_value !== undefined ? prev.original_value : prev.value,
          value: clean,
          status: clean ? 'filled' : 'missing',
          source_type: 'manual_edit',
        },
      },
    });
  };

  const restoreCommonField = <K extends 'customer_name' | 'phone' | 'id_number_cccd' | 'address' | 'unit_code'>(
    key: K
  ) => {
    const prev = session.common_fields[key];
    if (prev.original_value === undefined) return;
    onUpdateSession({
      ...session,
      common_fields: {
        ...session.common_fields,
        [key]: {
          ...prev,
          value: prev.original_value,
          status: prev.original_value ? 'review' : 'missing',
          source_type: undefined,
        },
      },
      audit_logs: prependAudit('restore', `Trường ${key}`, prev.value, prev.original_value),
    });
  };

  const updateSaleNumber = (
    key: 'listed_price_vnd' | 'discount_percent' | 'final_price_vnd' | 'deposit_amount_vnd',
    raw: string
  ) => {
    const num = raw.trim() === '' ? null : Number(raw.replace(/[^\d.]/g, ''));
    const prev = session.sale_fields[key];
    const nextVal = num !== null && !Number.isNaN(num) ? num : null;
    onUpdateSession({
      ...session,
      sale_fields: {
        ...session.sale_fields,
        [key]: {
          ...prev,
          original_value: prev.original_value !== undefined ? prev.original_value : prev.value,
          value: nextVal,
          status: nextVal !== null ? 'filled' : 'missing',
          source_type: 'manual_edit',
        },
      },
    });
  };

  const restoreSaleField = <K extends keyof ExtractionSession['sale_fields']>(key: K) => {
    const prev = session.sale_fields[key];
    if (prev.original_value === undefined) return;
    onUpdateSession({
      ...session,
      sale_fields: {
        ...session.sale_fields,
        [key]: {
          ...prev,
          value: prev.original_value,
          status: prev.original_value !== null ? 'review' : 'missing',
          source_type: undefined,
        },
      },
    });
  };

  const updateSaleString = (key: 'payment_policy' | 'expected_sign_date', val: string) => {
    const clean = val.trim() === '' ? null : val;
    const prev = session.sale_fields[key];
    onUpdateSession({
      ...session,
      sale_fields: {
        ...session.sale_fields,
        [key]: {
          ...prev,
          original_value: prev.original_value !== undefined ? prev.original_value : prev.value,
          value: clean,
          status: clean ? 'filled' : 'missing',
          source_type: 'manual_edit',
        },
      },
    });
  };

  const updateRentNumber = (
    key: 'monthly_rent_vnd' | 'deposit_months' | 'deposit_amount_vnd' | 'payment_cycle_months' | 'lease_duration_months',
    raw: string
  ) => {
    const num = raw.trim() === '' ? null : Number(raw.replace(/[^\d.]/g, ''));
    const prev = session.rent_fields[key];
    const nextVal = num !== null && !Number.isNaN(num) ? num : null;
    onUpdateSession({
      ...session,
      rent_fields: {
        ...session.rent_fields,
        [key]: {
          ...prev,
          original_value: prev.original_value !== undefined ? prev.original_value : prev.value,
          value: nextVal,
          status: nextVal !== null ? 'filled' : 'missing',
          source_type: 'manual_edit',
        },
      },
    });
  };

  const restoreRentField = <K extends keyof ExtractionSession['rent_fields']>(key: K) => {
    const prev = session.rent_fields[key];
    if (prev.original_value === undefined) return;
    onUpdateSession({
      ...session,
      rent_fields: {
        ...session.rent_fields,
        [key]: {
          ...prev,
          value: prev.original_value,
          status: prev.original_value !== null ? 'review' : 'missing',
          source_type: undefined,
        },
      },
    });
  };

  const updateRentString = (key: 'handover_date' | 'furniture_status' | 'management_fee_payer', val: string) => {
    const clean = val.trim() === '' ? null : val;
    const prev = session.rent_fields[key];
    onUpdateSession({
      ...session,
      rent_fields: {
        ...session.rent_fields,
        [key]: {
          ...prev,
          original_value: prev.original_value !== undefined ? prev.original_value : prev.value,
          value: clean,
          status: clean ? 'filled' : 'missing',
          source_type: 'manual_edit',
        },
      },
    });
  };

  const addSpecialTerm = () => {
    if (!newSpecialTerm.trim()) return;
    onUpdateSession({
      ...session,
      common_fields: {
        ...session.common_fields,
        special_terms: [...session.common_fields.special_terms, newSpecialTerm.trim()],
      },
    });
    setNewSpecialTerm('');
  };

  const removeSpecialTerm = (idx: number) => {
    onUpdateSession({
      ...session,
      common_fields: {
        ...session.common_fields,
        special_terms: session.common_fields.special_terms.filter((_, i) => i !== idx),
      },
    });
  };

  const renderSourceBadge = (field: TraceableField<unknown>) => {
    if (field.status === 'missing') return null;
    if (field.source_type === 'kb_inferred') {
      return (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
          AI đối chiếu KB
        </span>
      );
    }
    if (field.agreement_status === 'proposed_by_sales' || field.source_type === 'transcript_sales_only') {
      return (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200">
          Sales đề xuất
        </span>
      );
    }
    if (field.agreement_status === 'agreed' && field.source_type === 'transcript_customer_confirmed') {
      return (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
          Khách đã chốt
        </span>
      );
    }
    if (field.source_type === 'crm_existing') {
      return (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
          Từ CRM cũ
        </span>
      );
    }
    if (field.source_type === 'manual_edit') {
      return (
        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 border border-slate-300">
          Sales đã sửa
        </span>
      );
    }
    return null;
  };

  const renderFieldHeader = (
    label: string,
    field: TraceableField<unknown>,
    required = false,
    onRestore?: () => void
  ) => {
    const canRestore =
      onRestore &&
      field.original_value !== undefined &&
      field.value !== field.original_value;
    return (
      <div className="flex items-center justify-between gap-2 mb-1 flex-wrap">
        <label className="text-xs font-semibold text-slate-700">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        <div className="flex items-center gap-1 flex-wrap">
          {renderSourceBadge(field)}
          <StatusBadge status={field.status} />
          {canRestore && (
            <button
              type="button"
              onClick={onRestore}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded transition"
              title={`Khôi phục về giá trị AI gốc: ${field.original_value ?? '(Trống)'}`}
            >
              <RotateCcw className="w-3 h-3" /> Khôi phục
            </button>
          )}
          {field.evidence_seg_id && (
            <button
              type="button"
              onClick={() => jumpToEvidence(field.evidence_seg_id)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-1.5 py-0.5 rounded transition"
              title="Nhảy tới câu thoại gốc trong Transcript"
            >
              <Link2 className="w-3 h-3" /> Câu gốc
            </button>
          )}
        </div>
      </div>
    );
  };

  const inputClass = (status: FieldStatus) =>
    `w-full text-sm px-3 py-2 rounded-lg border transition focus:outline-none focus:ring-2 ${
      status === 'missing'
        ? 'border-red-300 bg-red-50/40 focus:ring-red-200 placeholder:text-red-400'
        : status === 'review'
        ? 'border-amber-300 bg-amber-50/30 focus:ring-amber-200'
        : 'border-slate-200 bg-white focus:ring-indigo-200'
    }`;

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Hồ sơ khách
          </button>
          <div className="h-5 w-px bg-slate-200" />
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              session.origin === 'REAL_AI'
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : 'bg-slate-100 text-slate-700 border-slate-300'
            }`}
          >
            {session.origin === 'REAL_AI' ? 'AI XỬ LÝ AUDIO THẬT' : 'DEMO DỮ LIỆU MẪU'}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Loại giao dịch:</span>
            <select
              value={session.transaction_type}
              onChange={(e) =>
                onUpdateSession({ ...session, transaction_type: e.target.value as TransactionType })
              }
              className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border cursor-pointer focus:outline-none ${
                session.transaction_type === 'SALE'
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
            >
              <option value="SALE">MUA BÁN CĂN HỘ</option>
              <option value="RENT">CHO THUÊ CĂN HỘ</option>
            </select>
          </div>
          {missingFields.length > 0 ? (
            <span className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">
              Còn {missingFields.length} trường bắt buộc thiếu thông tin
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
              <CheckCircle2 className="w-3.5 h-3.5" /> Đủ thông tin bắt buộc
            </span>
          )}
        </div>

        <button
          onClick={onGoContract}
          className="inline-flex items-center gap-2 text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-sm transition"
        >
          <FileSignature className="w-4 h-4" />
          Xem nháp {session.transaction_type === 'SALE' ? 'Phiếu đặt cọc' : 'Hợp đồng thuê'} →
        </button>
      </div>

      {/* Deterministic Rule Engine + AI Warnings Banner */}
      {allAlerts.length > 0 && (
        <div className="space-y-2">
          {allAlerts.map((w, i) => {
            const isErr = w.severity === 'error';
            return (
              <div
                key={i}
                className={`rounded-xl p-3.5 flex items-start gap-2.5 text-sm border ${
                  isErr
                    ? 'bg-red-50 border-red-300 text-red-900'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                <AlertTriangle
                  className={`w-5 h-5 shrink-0 mt-0.5 ${isErr ? 'text-red-600' : 'text-amber-600'}`}
                />
                <div>
                  <p className={`font-bold ${isErr ? 'text-red-950' : 'text-amber-950'}`}>
                    {w.deterministic
                      ? isErr
                        ? `Lỗi quy tắc nghiệp vụ KB [${w.rule_code}] — Cần sửa trước khi xuất bản nháp`
                        : `Kiểm tra nghiệp vụ KB [${w.rule_code}]`
                      : 'Cảnh báo đối chiếu từ AI Agent'}
                  </p>
                  <p className="mt-0.5">{w.message}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {blockingErrors.length > 0 && (
        <p className="text-xs font-semibold text-red-600 px-1">
          * Hiện có {blockingErrors.length} lỗi nghiệp vụ nghiêm trọng từ Rule Engine — hệ thống sẽ cảnh báo chặn khi xuất giấy tờ nếu chưa điều chỉnh.
        </p>
      )}

      {/* 2-Column Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (45% -> 5 cols): Transcript */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col max-h-[78vh]">
          <div className="p-4 border-b border-slate-100">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-indigo-600" />
                Transcript tách người nói (ASR)
              </h3>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMaskPii((v) => !v)}
                  title="Bật/tắt tự động che số CCCD 12 chữ số trong Transcript"
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border transition ${
                    maskPii
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {maskPii ? 'PII: Đang che CCCD' : 'PII: Đang hiện rõ'}
                </button>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  <Users className="w-3.5 h-3.5" /> {session.speaker_count} người
                </span>
              </div>
            </div>
            {hasPiiInTranscript && (
              <div className="mt-2.5 p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Phát hiện dữ liệu nhạy cảm (CCCD):</strong> Hệ thống đã tự động che ẩn số CCCD trong bản ghi thoại (Nghị định 13/2023/NĐ-CP).
                </span>
              </div>
            )}
            {session.audio_url && (
              <div className="mt-3">
                <audio
                  ref={audioRef}
                  controls
                  src={session.audio_url}
                  onTimeUpdate={(e) => setCurrentAudioSec(e.currentTarget.currentTime)}
                  onEnded={() => setCurrentAudioSec(-1)}
                  className="w-full h-9"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                  {session.origin === 'SAMPLE_MOCK' ? (
                    <button
                      type="button"
                      disabled={isGeneratingTts}
                      onClick={handleUpgradeVoice}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-2.5 py-1 rounded-lg transition disabled:opacity-60"
                    >
                      {isGeneratingTts ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" /> {ttsProgress || 'Đang tạo...'}
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" /> Nâng cấp giọng mẫu (Gemini TTS)
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      <ShieldCheck className="w-3.5 h-3.5" /> Audio ghi âm gốc (bảo toàn để đối chiếu)
                    </span>
                  )}
                  {session.audio_url.startsWith('blob:') && (
                    <a
                      href={session.audio_url}
                      download={session.audio_name || 'propvoice_natural.wav'}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                    >
                      <Download className="w-3 h-3" /> Tải file .wav
                    </a>
                  )}
                </div>
                {ttsError && <p className="text-[11px] text-red-600 mt-1">{ttsError}</p>}
                <p className="text-[11px] text-slate-400 mt-1">
                  Bấm nút <strong>Câu gốc</strong> ở form bên phải hoặc bấm vào từng đoạn thoại để nghe đối chiếu đúng giây.
                </p>
              </div>
            )}
            {session.intent_history_note && (
              <div className="mt-3 p-2.5 rounded-lg bg-blue-50/70 border border-blue-100 text-xs text-blue-900 flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Diễn biến ý định:</strong> {session.intent_history_note}
                </span>
              </div>
            )}
          </div>

          <div className="p-4 overflow-y-auto space-y-3 flex-1">
            {session.segments.map((seg) => {
              const isSales = seg.speaker_role === 'SALES';
              const isHighlighted = highlightedSegId === seg.id;
              const isPlayingNow =
                currentAudioSec >= seg.start_sec && currentAudioSec < seg.end_sec;
              return (
                <div
                  id={`transcript-${seg.id}`}
                  key={seg.id}
                  onClick={() => session.audio_url && playFromTime(seg.start_sec)}
                  className={`p-3 rounded-xl border transition ${
                    session.audio_url ? 'cursor-pointer hover:border-indigo-300' : ''
                  } ${
                    isHighlighted
                      ? 'evidence-highlight'
                      : isPlayingNow
                      ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-200'
                      : isSales
                      ? 'bg-indigo-50/40 border-indigo-100'
                      : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span
                      className={`font-bold px-2 py-0.5 rounded ${
                        isSales
                          ? 'bg-indigo-600 text-white'
                          : seg.speaker_role === 'CUSTOMER_2'
                          ? 'bg-purple-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      {seg.speaker_label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500 font-mono">
                      {session.audio_url && <Play className="w-3 h-3 text-indigo-600 fill-indigo-600" />}
                      {formatTime(seg.start_sec)} – {formatTime(seg.end_sec)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {maskPii ? maskPiiInText(seg.text).masked : seg.text}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN (55% -> 7 cols): Structured CRM Form */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6 max-h-[78vh] overflow-y-auto">
          {/* Group 1: Common Info */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              1. Thông tin chung &amp; Định danh khách hàng
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                {renderFieldHeader('Họ tên người đứng tên HĐ', session.common_fields.customer_name, true, () => restoreCommonField('customer_name'))}
                <input
                  type="text"
                  value={session.common_fields.customer_name.value || ''}
                  onChange={(e) => updateCommonField('customer_name', e.target.value)}
                  placeholder="Chưa có trong hội thoại..."
                  className={inputClass(session.common_fields.customer_name.status)}
                />
              </div>
              <div>
                {renderFieldHeader('Số điện thoại', session.common_fields.phone, true, () => restoreCommonField('phone'))}
                <input
                  type="text"
                  value={session.common_fields.phone.value || ''}
                  onChange={(e) => updateCommonField('phone', e.target.value)}
                  placeholder="Nhập số điện thoại..."
                  className={inputClass(session.common_fields.phone.status)}
                />
              </div>
              <div>
                {renderFieldHeader('Số CCCD / CMND', session.common_fields.id_number_cccd, true, () => restoreCommonField('id_number_cccd'))}
                <div className="relative">
                  <input
                    type={showCccd || !session.common_fields.id_number_cccd.value ? 'text' : 'password'}
                    value={session.common_fields.id_number_cccd.value || ''}
                    onChange={(e) => updateCommonField('id_number_cccd', e.target.value)}
                    placeholder="Thiếu thông tin — cần hỏi bổ sung"
                    className={`${inputClass(session.common_fields.id_number_cccd.status)} pr-16`}
                  />
                  {session.common_fields.id_number_cccd.value && (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setShowCccd((v) => !v)}
                        title={showCccd ? 'Ẩn số CCCD' : 'Hiện số CCCD để đối chiếu'}
                        className="p-1 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-800"
                      >
                        {showCccd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCommonField('id_number_cccd', '')}
                        title="Xóa số CCCD khỏi bản nháp"
                        className="p-1 rounded hover:bg-red-100 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {session.common_fields.id_number_cccd.note && (
                  <p className="text-[11px] text-slate-500 mt-1">{session.common_fields.id_number_cccd.note}</p>
                )}
              </div>
              <div>
                {renderFieldHeader('Mã căn hộ chốt', session.common_fields.unit_code, true, () => restoreCommonField('unit_code'))}
                <input
                  type="text"
                  value={session.common_fields.unit_code.value || ''}
                  onChange={(e) => updateCommonField('unit_code', e.target.value)}
                  placeholder="VD: S2.05-1208"
                  className={inputClass(session.common_fields.unit_code.status)}
                />
              </div>
              <div className="sm:col-span-2">
                {renderFieldHeader('Địa chỉ thường trú', session.common_fields.address, false, () => restoreCommonField('address'))}
                <input
                  type="text"
                  value={session.common_fields.address.value || ''}
                  onChange={(e) => updateCommonField('address', e.target.value)}
                  placeholder="Chưa nhắc tới trong cuộc gặp..."
                  className={inputClass(session.common_fields.address.status)}
                />
              </div>
            </div>
          </div>

          {/* Group 2: Transaction Specific Fields */}
          {session.transaction_type === 'SALE' ? (
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-500 mb-3">
                2. Chi tiết giao dịch MUA BÁN
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  {renderFieldHeader('Giá bán niêm yết (VNĐ)', session.sale_fields.listed_price_vnd, true, () => restoreSaleField('listed_price_vnd'))}
                  <input
                    type="number"
                    value={session.sale_fields.listed_price_vnd.value ?? ''}
                    onChange={(e) => updateSaleNumber('listed_price_vnd', e.target.value)}
                    placeholder="VD: 3500000000"
                    className={inputClass(session.sale_fields.listed_price_vnd.status)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {formatVnd(session.sale_fields.listed_price_vnd.value)}
                    {session.sale_fields.listed_price_vnd.note ? ` • ${session.sale_fields.listed_price_vnd.note}` : ''}
                  </p>
                </div>

                <div>
                  {renderFieldHeader('Chính sách thanh toán', session.sale_fields.payment_policy, true, () => restoreSaleField('payment_policy'))}
                  <select
                    value={session.sale_fields.payment_policy.value || ''}
                    onChange={(e) => updateSaleString('payment_policy', e.target.value)}
                    className={inputClass(session.sale_fields.payment_policy.status)}
                  >
                    <option value="">-- Chọn chính sách --</option>
                    {SALES_POLICIES.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  {renderFieldHeader('Chiết khấu áp dụng (%)', session.sale_fields.discount_percent, false, () => restoreSaleField('discount_percent'))}
                  <input
                    type="number"
                    value={session.sale_fields.discount_percent.value ?? ''}
                    onChange={(e) => updateSaleNumber('discount_percent', e.target.value)}
                    placeholder="0"
                    className={inputClass(session.sale_fields.discount_percent.status)}
                  />
                </div>

                <div>
                  {renderFieldHeader('Giá sau chiết khấu (VNĐ)', session.sale_fields.final_price_vnd, false, () => restoreSaleField('final_price_vnd'))}
                  <input
                    type="number"
                    value={session.sale_fields.final_price_vnd.value ?? ''}
                    onChange={(e) => updateSaleNumber('final_price_vnd', e.target.value)}
                    placeholder="Tự đối chiếu theo công thức"
                    className={inputClass(session.sale_fields.final_price_vnd.status)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {formatVnd(session.sale_fields.final_price_vnd.value)}
                  </p>
                </div>

                <div>
                  {renderFieldHeader('Số tiền đặt cọc (VNĐ)', session.sale_fields.deposit_amount_vnd, true, () => restoreSaleField('deposit_amount_vnd'))}
                  <input
                    type="number"
                    value={session.sale_fields.deposit_amount_vnd.value ?? ''}
                    onChange={(e) => updateSaleNumber('deposit_amount_vnd', e.target.value)}
                    placeholder="VD: 50000000"
                    className={inputClass(session.sale_fields.deposit_amount_vnd.status)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {formatVnd(session.sale_fields.deposit_amount_vnd.value)}
                    {session.sale_fields.deposit_amount_vnd.note ? ` • ${session.sale_fields.deposit_amount_vnd.note}` : ''}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  {renderFieldHeader('Ngày dự kiến ký HĐMB', session.sale_fields.expected_sign_date, true)}
                  <input
                    type="text"
                    value={session.sale_fields.expected_sign_date.value || ''}
                    onChange={(e) => updateSaleString('expected_sign_date', e.target.value)}
                    placeholder="VD: 30/12/2026 (Thiếu thông tin — cần chốt lại)"
                    className={inputClass(session.sale_fields.expected_sign_date.status)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 mb-3">
                2. Chi tiết giao dịch CHO THUÊ
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  {renderFieldHeader('Giá thuê / tháng (VNĐ)', session.rent_fields.monthly_rent_vnd, true, () => restoreRentField('monthly_rent_vnd'))}
                  <input
                    type="number"
                    value={session.rent_fields.monthly_rent_vnd.value ?? ''}
                    onChange={(e) => updateRentNumber('monthly_rent_vnd', e.target.value)}
                    placeholder="VD: 12500000"
                    className={inputClass(session.rent_fields.monthly_rent_vnd.status)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {formatVnd(session.rent_fields.monthly_rent_vnd.value)}
                    {session.rent_fields.monthly_rent_vnd.note ? ` • ${session.rent_fields.monthly_rent_vnd.note}` : ''}
                  </p>
                </div>

                <div>
                  {renderFieldHeader('Tiền đặt cọc (VNĐ)', session.rent_fields.deposit_amount_vnd, true, () => restoreRentField('deposit_amount_vnd'))}
                  <input
                    type="number"
                    value={session.rent_fields.deposit_amount_vnd.value ?? ''}
                    onChange={(e) => updateRentNumber('deposit_amount_vnd', e.target.value)}
                    placeholder="VD: 12500000"
                    className={inputClass(session.rent_fields.deposit_amount_vnd.status)}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {formatVnd(session.rent_fields.deposit_amount_vnd.value)}
                  </p>
                </div>

                <div>
                  {renderFieldHeader('Kỳ thanh toán (tháng/lần)', session.rent_fields.payment_cycle_months)}
                  <input
                    type="number"
                    value={session.rent_fields.payment_cycle_months.value ?? ''}
                    onChange={(e) => updateRentNumber('payment_cycle_months', e.target.value)}
                    placeholder="VD: 3"
                    className={inputClass(session.rent_fields.payment_cycle_months.status)}
                  />
                </div>

                <div>
                  {renderFieldHeader('Thời hạn thuê (tháng)', session.rent_fields.lease_duration_months, true)}
                  <input
                    type="number"
                    value={session.rent_fields.lease_duration_months.value ?? ''}
                    onChange={(e) => updateRentNumber('lease_duration_months', e.target.value)}
                    placeholder="VD: 12"
                    className={inputClass(session.rent_fields.lease_duration_months.status)}
                  />
                </div>

                <div>
                  {renderFieldHeader('Ngày bàn giao nhận nhà', session.rent_fields.handover_date, true)}
                  <input
                    type="text"
                    value={session.rent_fields.handover_date.value || ''}
                    onChange={(e) => updateRentString('handover_date', e.target.value)}
                    placeholder="VD: 01/01/2027"
                    className={inputClass(session.rent_fields.handover_date.status)}
                  />
                </div>

                <div>
                  {renderFieldHeader('Bên chịu phí quản lý', session.rent_fields.management_fee_payer)}
                  <input
                    type="text"
                    value={session.rent_fields.management_fee_payer.value || ''}
                    onChange={(e) => updateRentString('management_fee_payer', e.target.value)}
                    placeholder="Bên thuê / Chủ nhà"
                    className={inputClass(session.rent_fields.management_fee_payer.status)}
                  />
                </div>

                <div className="sm:col-span-2">
                  {renderFieldHeader('Hiện trạng nội thất bàn giao', session.rent_fields.furniture_status)}
                  <input
                    type="text"
                    value={session.rent_fields.furniture_status.value || ''}
                    onChange={(e) => updateRentString('furniture_status', e.target.value)}
                    placeholder="Full nội thất / Cơ bản..."
                    className={inputClass(session.rent_fields.furniture_status.status)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Group 3: Special Terms & Next Action */}
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              3. Thỏa thuận bổ sung, Điểm lăn tăn &amp; Next Action
            </h4>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                Thỏa thuận bổ sung / Quà tặng miệng (đưa thẳng vào Hợp đồng)
              </label>
              <div className="space-y-1.5 mb-2">
                {session.common_fields.special_terms.map((term, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-sm bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg"
                  >
                    <span>• {term}</span>
                    <button
                      onClick={() => removeSpecialTerm(idx)}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSpecialTerm}
                  onChange={(e) => setNewSpecialTerm(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addSpecialTerm()}
                  placeholder="Thêm thỏa thuận bổ sung..."
                  className="flex-1 text-sm px-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <button
                  onClick={addSpecialTerm}
                  className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm
                </button>
              </div>
            </div>

            {session.common_fields.objections.length > 0 && (
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Điểm khách còn lăn tăn (Objections)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {session.common_fields.objections.map((obj, idx) => (
                    <span
                      key={idx}
                      className="text-xs bg-orange-50 text-orange-800 border border-orange-200 px-2.5 py-1 rounded-full"
                    >
                      {obj}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Hành động tiếp theo (Next Action trên CRM)
                </label>
                {session.common_fields.next_action && (
                  <button
                    type="button"
                    onClick={() => addFollowUpTask(session.common_fields.next_action)}
                    className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded transition"
                  >
                    + Tạo Follow-up Task từ dòng này
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                value={session.common_fields.next_action}
                onChange={(e) =>
                  onUpdateSession({
                    ...session,
                    common_fields: { ...session.common_fields, next_action: e.target.value },
                  })
                }
                className="w-full text-sm px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200"
              />
            </div>

            {/* Section 4: Follow-up Tasks */}
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-indigo-500" />
                4. Vòng lặp Follow-up CRM ({(session.follow_up_tasks || []).length})
              </h4>
              <div className="space-y-2 mb-3">
                {(session.follow_up_tasks || []).length === 0 ? (
                  <p className="text-xs text-slate-400 italic">
                    Chưa có lịch hẹn follow-up. Tạo nhanh từ Next Action phía trên hoặc thêm mới bên dưới.
                  </p>
                ) : (
                  (session.follow_up_tasks || []).map((t) => (
                    <div
                      key={t.id}
                      className={`flex items-start justify-between gap-2 p-2.5 rounded-lg border text-xs ${
                        t.status === 'done'
                          ? 'bg-emerald-50/50 border-emerald-200 text-slate-500 line-through'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <label className="flex items-start gap-2 cursor-pointer flex-1">
                        <input
                          type="checkbox"
                          checked={t.status === 'done'}
                          onChange={() => toggleTaskStatus(t.id)}
                          className="mt-0.5 rounded border-slate-300 text-emerald-600"
                        />
                        <div>
                          <p className="font-semibold">{t.title}</p>
                          <p className="text-[11px] text-slate-500 no-underline mt-0.5">
                            Hạn: <strong>{t.due_datetime}</strong> • Phụ trách: <strong>{t.assignee}</strong>
                          </p>
                        </div>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeTask(t.id)}
                        className="text-slate-400 hover:text-red-600 p-0.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Nội dung việc cần follow-up..."
                  className="sm:col-span-5 text-xs px-2.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <input
                  type="datetime-local"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  className="sm:col-span-3 text-xs px-2 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <input
                  type="text"
                  value={newTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                  placeholder="Người phụ trách"
                  className="sm:col-span-2 text-xs px-2.5 py-2 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
                <button
                  type="button"
                  onClick={() => addFollowUpTask()}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-2 rounded-lg transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm việc
                </button>
              </div>
            </div>

            {/* Section 5: Audit Log */}
            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <History className="w-4 h-4 text-slate-500" />
                5. Lịch sử chỉnh sửa &amp; Xác nhận (Audit Log — {(session.audit_logs || []).length})
              </h4>
              {(session.audit_logs || []).length === 0 ? (
                <p className="text-xs text-slate-400 italic">
                  Chưa có thao tác khôi phục, tạo task hay xác nhận lưu CRM nào được ghi nhận.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {(session.audit_logs || []).map((log) => (
                    <div
                      key={log.id}
                      className="text-[11px] bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1"
                    >
                      <span>
                        <strong className="text-slate-800">{log.actor}</strong> •{' '}
                        <span className="text-indigo-700 font-semibold">{log.field_label}</span>:{' '}
                        <span className="text-slate-500">{log.old_value}</span> →{' '}
                        <strong className="text-slate-900">{log.new_value}</strong>
                      </span>
                      <span className="text-slate-400 font-mono">{log.timestamp}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
