import React, { useEffect, useState } from 'react';
import { BookOpen, Building2, KeyRound, RotateCcw, Users } from 'lucide-react';
import { Customer, ExtractionSession } from './types';
import { INITIAL_CUSTOMERS, SAMPLE_PII_SESSION, SAMPLE_RENT_SESSION, SAMPLE_SALE_SESSION } from './data/sampleSessions';
import { CustomerProfileScreen } from './components/CustomerProfileScreen';
import { ReviewWorkspace } from './components/ReviewWorkspace';
import { ContractPreview } from './components/ContractPreview';
import { KnowledgeBaseModal } from './components/KnowledgeBaseModal';
import { SettingsModal } from './components/SettingsModal';
import { ConsultationNoteDialog } from './components/ConsultationNoteDialog';
import { maskPiiInText } from './utils/formatters';
import { ConsultationNoteDraft, processAudioWithGemini } from './services/geminiAudio';
import { sanitizeCustomersForStorage } from './utils/storageSanitizer';

type Screen = 'PROFILE' | 'REVIEW' | 'CONTRACT';

const STORAGE_CUSTOMERS_KEY = 'propvoice_crm_customers_v1';
const STORAGE_APIKEY_KEY = 'propvoice_gemini_api_key';

export default function App() {
  const [customers, setCustomers] = useState<Customer[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CUSTOMERS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return INITIAL_CUSTOMERS;
  });

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(INITIAL_CUSTOMERS[0].id);
  const [screen, setScreen] = useState<Screen>('PROFILE');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  const [note, setNote] = useState<ConsultationNoteDraft | null>(null);
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem(STORAGE_APIKEY_KEY) || '');
  const [kbOpen, setKbOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const sanitized = sanitizeCustomersForStorage(customers);
      localStorage.setItem(STORAGE_CUSTOMERS_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore quota errors
    }
  }, [customers]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || customers[0];
  const activeSession = selectedCustomer.sessions.find((s) => s.session_id === activeSessionId) || null;

  const upsertSession = (customerId: string, sess: ExtractionSession) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== customerId) return c;
        const exists = c.sessions.some((s) => s.session_id === sess.session_id);
        return {
          ...c,
          sessions: exists
            ? c.sessions.map((s) => (s.session_id === sess.session_id ? sess : s))
            : [sess, ...c.sessions],
        };
      })
    );
  };

  const handleRunSample = async (type: 'SALE' | 'RENT' | 'PII') => {
    setErrorMsg(null);
    setIsProcessing(true);
    setProcessingStep('Bước 1/3: Chạy ASR & Tách người nói (Sales vs. Khách hàng)...');
    await new Promise((r) => setTimeout(r, 650));
    setProcessingStep(
      type === 'PII'
        ? 'Bước 2/3: Phát hiện & Che ẩn dữ liệu nhạy cảm (PII Masking CCCD) + Đối chiếu KB...'
        : 'Bước 2/3: Trích xuất CRM & Đối chiếu Knowledge Base...'
    );
    await new Promise((r) => setTimeout(r, 650));
    setProcessingStep('Bước 3/3: Sinh bản nháp Phiếu đặt cọc / Hợp đồng...');
    await new Promise((r) => setTimeout(r, 450));

    const template =
      type === 'SALE'
        ? SAMPLE_SALE_SESSION
        : type === 'RENT'
        ? SAMPLE_RENT_SESSION
        : SAMPLE_PII_SESSION;
    const cloned: ExtractionSession = JSON.parse(JSON.stringify(template));
    cloned.session_id = `sample_${type.toLowerCase()}_${Date.now()}`;
    cloned.customer_id = selectedCustomer.id;

    upsertSession(selectedCustomer.id, cloned);
    setActiveSessionId(cloned.session_id);
    setIsProcessing(false);
    setScreen('REVIEW');
  };

  const handleProcessAudio = async (blob: Blob, name: string, durationSec: number) => {
    setErrorMsg(null);
    if (!apiKey.trim()) {
      setErrorMsg(
        'Chưa có Gemini API Key để xử lý file audio thật. Hãy bấm nút "API Key" trên thanh menu để dán key miễn phí từ Google AI Studio, hoặc bấm 1 trong 2 nút "Chạy thử nhanh" bên dưới!'
      );
      return;
    }

    try {
      setIsProcessing(true);
      setProcessingStep('Đang gửi audio tới Gemini Multimodal (ASR + Tách giọng + Trích xuất CRM)...');
      const result = await processAudioWithGemini({
        apiKey,
        audioBlob: blob,
        audioName: name,
        customer: selectedCustomer,
        durationSec,
      });
      if (result.transaction_type === 'UNKNOWN') {
        setNote(result);
        return;
      }
      upsertSession(selectedCustomer.id, result);
      setActiveSessionId(result.session_id);
      setScreen('REVIEW');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi không xác định khi xử lý audio.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCommitSession = (nextStage?: Customer['stage']) => {
    if (!activeSession) return;
    const targetStage: Customer['stage'] =
      nextStage || (selectedCustomer.stage === 'Mới' ? 'Đang tư vấn' : selectedCustomer.stage);
    const now = new Date();
    const committedAt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} ${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    const updatedSess: ExtractionSession = {
      ...activeSession,
      committed: true,
      committed_at: committedAt,
      committed_by: selectedCustomer.assigned_sales,
      audit_logs: [
        {
          id: `log_${Date.now()}`,
          timestamp: committedAt,
          actor: selectedCustomer.assigned_sales,
          action: 'commit',
          field_label: 'Lưu bản nháp vào CRM',
          old_value: `Pipeline: ${selectedCustomer.stage}`,
          new_value: `Đã lưu CRM (Pipeline: ${targetStage})`,
        },
        ...(activeSession.audit_logs || []),
      ],
    };

    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== selectedCustomer.id) return c;
        return {
          ...c,
          stage: targetStage,
          sessions: c.sessions.map((s) => (s.session_id === updatedSess.session_id ? updatedSess : s)),
        };
      })
    );
    showToast(`Đã lưu bản nháp vào CRM (Pipeline: "${targetStage}")!`);
  };

  const handleDeleteSession = (sessionId: string) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id !== selectedCustomer.id) return c;
        return {
          ...c,
          sessions: c.sessions.filter((s) => s.session_id !== sessionId),
        };
      })
    );
    if (activeSessionId === sessionId) {
      setActiveSessionId(null);
    }
    showToast('Đã xóa phiên khỏi lịch sử.');
  };

  const handleClearSessions = () => {
    if (!window.confirm(`Xóa toàn bộ ${selectedCustomer.sessions.length} phiên ghi âm trong lịch sử của ${selectedCustomer.name}?`)) {
      return;
    }
    setCustomers((prev) =>
      prev.map((c) => (c.id === selectedCustomer.id ? { ...c, sessions: [] } : c))
    );
    setActiveSessionId(null);
    showToast('Đã xóa toàn bộ lịch sử phiên ghi âm.');
  };

  const handleResetDemo = () => {
    if (!window.confirm('Đặt lại toàn bộ dữ liệu CRM Mock về trạng thái ban đầu?')) return;
    localStorage.removeItem(STORAGE_CUSTOMERS_KEY);
    setCustomers(INITIAL_CUSTOMERS);
    setSelectedCustomerId(INITIAL_CUSTOMERS[0].id);
    setActiveSessionId(null);
    setScreen('PROFILE');
    showToast('Đã đặt lại dữ liệu Demo.');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar — Frosted Glass */}
      <header className="no-print sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 shadow-xs px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            setScreen('PROFILE');
            setErrorMsg(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          title="Về trang đầu (Hồ sơ CRM)"
          className="flex items-center gap-3 text-left group focus:outline-none cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 group-hover:from-indigo-700 group-hover:to-violet-700 text-white flex items-center justify-center shadow-md shadow-indigo-200 transition">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 group-hover:text-indigo-700 tracking-tight transition text-[15px]">PropVoice AI</span>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2 py-0.5 rounded-full">
                CRM Demo
              </span>
            </div>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              Trợ lý Ghi âm Tư vấn BĐS &amp; Tự động hóa CRM / Hợp đồng
            </p>
          </div>
        </button>

        {/* 3-Step Flow Indicator — Connected Pill Stepper */}
        <div className="hidden md:flex items-center bg-slate-100/90 p-1 rounded-full border border-slate-200/80 text-xs font-semibold">
          <button
            onClick={() => setScreen('PROFILE')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition ${
              screen === 'PROFILE'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
            }`}
          >
            <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${screen === 'PROFILE' ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-600'}`}>1</span>
            Hồ sơ CRM
          </button>
          <button
            disabled={!activeSession}
            onClick={() => activeSession && setScreen('REVIEW')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition ${
              screen === 'REVIEW'
                ? 'bg-indigo-600 text-white shadow-sm'
                : activeSession
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                : 'text-slate-400 cursor-not-allowed'
            }`}
          >
            <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${screen === 'REVIEW' ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-500'}`}>2</span>
            Review 2 cột
          </button>
          <button
            disabled={!activeSession}
            onClick={() => activeSession && setScreen('CONTRACT')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition ${
              screen === 'CONTRACT'
                ? 'bg-indigo-600 text-white shadow-sm'
                : activeSession
                ? 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                : 'text-slate-400 cursor-not-allowed'
            }`}
          >
            <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${screen === 'CONTRACT' ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-500'}`}>3</span>
            Nháp Hợp đồng
          </button>
        </div>

        {/* Utility Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setKbOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-lg transition"
          >
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span className="hidden sm:inline">Knowledge Base</span>
          </button>
          <button
            onClick={() => setSettingsOpen(true)}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition ${
              apiKey
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span className="hidden sm:inline">{apiKey ? 'API Key: Đã lưu' : 'API Key'}</span>
          </button>
          <button
            onClick={handleResetDemo}
            title="Đặt lại dữ liệu Demo"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 flex gap-6">
        {/* Left CRM Customers Sidebar (visible on Profile screen) */}
        {screen === 'PROFILE' && (
          <aside className="no-print hidden lg:block w-72 shrink-0 space-y-3">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                <Users className="w-4 h-4" /> Danh sách Khách hàng CRM
              </h2>
              <div className="space-y-2">
                {customers.map((c) => {
                  const active = c.id === selectedCustomer.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => {
                        setSelectedCustomerId(c.id);
                        setActiveSessionId(null);
                        setErrorMsg(null);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition ${
                        active
                          ? 'bg-indigo-50 border-indigo-300 shadow-xs'
                          : 'bg-white border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-sm font-bold ${active ? 'text-indigo-950' : 'text-slate-800'}`}>
                          {c.name}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                          {c.stage}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{c.phone}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">{c.source}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>
        )}

        {/* Active Screen */}
        <main className="flex-1 min-w-0">
          {screen === 'PROFILE' && (
            <CustomerProfileScreen
              customer={selectedCustomer}
              hasApiKey={Boolean(apiKey)}
              isProcessing={isProcessing}
              processingStep={processingStep}
              errorMsg={errorMsg}
              onRunSample={handleRunSample}
              onProcessAudio={handleProcessAudio}
              onOpenSession={(sess) => {
                setActiveSessionId(sess.session_id);
                setScreen('REVIEW');
              }}
              onDeleteSession={handleDeleteSession}
              onClearSessions={handleClearSessions}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {screen === 'REVIEW' && activeSession && (
            <ReviewWorkspace
              session={activeSession}
              apiKey={apiKey}
              salesRepName={selectedCustomer.assigned_sales}
              onUpdateSession={(updated) => upsertSession(selectedCustomer.id, updated)}
              onBack={() => setScreen('PROFILE')}
              onGoContract={() => setScreen('CONTRACT')}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {screen === 'CONTRACT' && activeSession && (
            <ContractPreview
              session={activeSession}
              customer={selectedCustomer}
              onUpdateSession={(updated) => upsertSession(selectedCustomer.id, updated)}
              onBackToReview={() => setScreen('REVIEW')}
              onCommit={handleCommitSession}
            />
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className="no-print fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-sm font-medium px-4 py-3 rounded-xl shadow-lg">
          {toastMsg}
        </div>
      )}

      {note && (
        <ConsultationNoteDialog
          draft={note}
          customerName={customers.find(c => c.id === note.customer_id)?.name || ''}
          onCancel={() => setNote(null)}
          onSave={(text) => {
            const saved = maskPiiInText(text.trim()).masked;
            if (!saved) return;
            setCustomers(prev => prev.map(c => c.id === note.customer_id
              ? { ...c, previous_notes: [saved, ...c.previous_notes] } : c));
            setSelectedCustomerId(note.customer_id);
            setActiveSessionId(null);
            setScreen('PROFILE');
            setNote(null);
            showToast('Đã lưu ghi chú vào hồ sơ khách hàng.');
          }}
        />
      )}
      {/* Modals */}
      <KnowledgeBaseModal open={kbOpen} onClose={() => setKbOpen(false)} />
      <SettingsModal
        open={settingsOpen}
        apiKey={apiKey}
        onSave={(k) => {
          setApiKey(k);
          localStorage.setItem(STORAGE_APIKEY_KEY, k);
          showToast(k ? 'Đã lưu Gemini API Key!' : 'Đã xóa API Key.');
        }}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
