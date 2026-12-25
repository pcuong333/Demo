import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MonitorUp,
  Pause,
  Play,
  Square,
  Upload,
  Sparkles,
  FileText,
  Clock,
  CheckCircle2,
  User,
  Phone,
  Mail,
  Tag,
  PlayCircle,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { Customer, ExtractionSession } from '../types';
import { formatTime } from '../utils/formatters';

interface Props {
  customer: Customer;
  hasApiKey: boolean;
  isProcessing: boolean;
  processingStep: string;
  errorMsg: string | null;
  onRunSample: (type: 'SALE' | 'RENT' | 'PII') => void;
  onProcessAudio: (blob: Blob, name: string, durationSec: number) => void;
  onOpenSession: (session: ExtractionSession) => void;
  onDeleteSession: (sessionId: string) => void;
  onClearSessions: () => void;
  onOpenSettings: () => void;
}

const STAGE_STYLES: Record<string, string> = {
  'Mới': 'bg-slate-100 text-slate-700 border-slate-200',
  'Đang tư vấn': 'bg-blue-50 text-blue-700 border-blue-200',
  'Sắp chốt cọc': 'bg-amber-50 text-amber-700 border-amber-200',
  'Đã chốt': 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const CustomerProfileScreen: React.FC<Props> = ({
  customer,
  hasApiKey,
  isProcessing,
  processingStep,
  errorMsg,
  onRunSample,
  onProcessAudio,
  onOpenSession,
  onDeleteSession,
  onClearSessions,
  onOpenSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const activeStreamsRef = useRef<MediaStream[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const discardRecordingRef = useRef(false);
  const recordingStartedAt = useRef(0);
  const recordedMs = useRef(0);

  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isStartingRecording, setIsStartingRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'microphone' | 'online' | null>(null);
  const [recordSec, setRecordSec] = useState(0);
  const [consentChecked, setConsentChecked] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  // Reset xác nhận đồng ý ghi âm mỗi khi chuyển sang khách hàng khác
  useEffect(() => {
    setConsentChecked(false);
    setUploadErr(null);
    setIsRecording(false);
    setIsPaused(false);
    setRecordingMode(null);
    return () => {
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        discardRecordingRef.current = true;
        recorder.onstop = null;
        recorder.stop();
      }
      releaseRecordingResources();
      chunksRef.current = [];
      mediaRecorderRef.current = null;
    };
  }, [customer.id]);

  const releaseRecordingResources = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    activeStreamsRef.current.forEach((stream) => {
      stream.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
    });
    activeStreamsRef.current = [];
    const audioContext = audioContextRef.current;
    audioContextRef.current = null;
    if (audioContext && audioContext.state !== 'closed') {
      void audioContext.close();
    }
  };

  const startRecording = async (mode: 'microphone' | 'online') => {
    if (!consentChecked || isStartingRecording || isRecording) return;
    setUploadErr(null);
    setIsStartingRecording(true);
    let recorderStream: MediaStream | null = null;

    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Trình duyệt không hỗ trợ ghi âm. Vui lòng dùng Chrome/Edge mới nhất hoặc tải file ghi âm lên.');
      }

      if (mode === 'online') {
        if (!navigator.mediaDevices.getDisplayMedia) {
          throw new Error('Trình duyệt này chưa hỗ trợ chia sẻ âm thanh tab. Hãy dùng Chrome/Edge trên máy tính hoặc tải file ghi âm cuộc họp lên.');
        }

        const sharedTabStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        });
        activeStreamsRef.current.push(sharedTabStream);
        const tabAudioTracks = sharedTabStream.getAudioTracks();
        const videoTracks = sharedTabStream.getVideoTracks();
        const displaySurface = videoTracks[0]?.getSettings().displaySurface;
        if (displaySurface !== 'browser') {
          throw new Error('Không xác minh được nguồn chia sẻ là tab trình duyệt. Hãy dùng Chrome/Edge trên máy tính và chọn một tab có bật “Chia sẻ âm thanh tab”, hoặc tải file bản ghi lên.');
        }
        videoTracks.forEach((track) => track.stop());

        if (tabAudioTracks.length === 0) {
          throw new Error('Không nhận được âm thanh tab. Hãy bật “Chia sẻ âm thanh tab” trong hộp thoại chia sẻ rồi thử lại, hoặc tải file bản ghi cuộc họp lên.');
        }

        const microphoneStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        activeStreamsRef.current.push(microphoneStream);

        const audioContext = new AudioContext();
        audioContextRef.current = audioContext;
        await audioContext.resume();
        const destination = audioContext.createMediaStreamDestination();
        audioContext.createMediaStreamSource(sharedTabStream).connect(destination);
        audioContext.createMediaStreamSource(microphoneStream).connect(destination);
        recorderStream = destination.stream;

        tabAudioTracks.forEach((track) => {
          track.onended = () => {
            if (mediaRecorderRef.current?.state === 'recording' || mediaRecorderRef.current?.state === 'paused') {
              stopRecording();
            }
          };
        });
      } else {
        recorderStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        activeStreamsRef.current.push(recorderStream);
      }

      const recorder = new MediaRecorder(recorderStream);
      chunksRef.current = [];
      discardRecordingRef.current = false;
      recordedMs.current = 0;
      setRecordSec(0);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const duration = Math.max(1, Math.ceil((recordedMs.current + (recordingStartedAt.current ? performance.now() - recordingStartedAt.current : 0)) / 1000));
        const name = `${mode === 'online' ? 'HopOnline' : 'GhiAm_TrucTiep'}_${new Date()
          .toISOString()
          .slice(11, 19)
          .replace(/:/g, '-')}.webm`;
        releaseRecordingResources();
        chunksRef.current = [];
        mediaRecorderRef.current = null;
        setIsRecording(false);
        setIsPaused(false);
        setRecordingMode(null);
        if (!discardRecordingRef.current && blob.size > 0) {
          onProcessAudio(blob, name, duration);
        }
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      recordingStartedAt.current = performance.now();
      setRecordingMode(mode);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        if (recorder.state === 'recording') {
          setRecordSec(Math.floor((recordedMs.current + performance.now() - recordingStartedAt.current) / 1000));
        }
      }, 1000);
    } catch (err) {
      releaseRecordingResources();
      const errorName = err instanceof Error ? err.name : '';
      const errorMessage = err instanceof Error ? err.message : '';
      if (mode === 'online' && (errorName === 'NotSupportedError' || /not supported/i.test(errorMessage))) {
        setUploadErr('Trình duyệt hoặc môi trường hiện tại không hỗ trợ chia sẻ âm thanh tab. Hãy thử Chrome/Edge trên máy tính; nếu vẫn không được, tải file bản ghi cuộc họp lên.');
      } else if (errorName === 'NotAllowedError') {
        setUploadErr('Bạn đã từ chối quyền chia sẻ tab/Micro hoặc đóng hộp thoại chọn nguồn. Cấp quyền rồi thử lại, hoặc tải file bản ghi lên.');
      } else {
        setUploadErr(
          errorMessage ||
            'Không thể bắt đầu ghi âm. Vui lòng cấp quyền Micro hoặc dùng tính năng tải file / chạy mẫu Demo.'
        );
      }
    } finally {
      setIsStartingRecording(false);
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  };

  const togglePauseRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    if (recorder.state === 'recording') {
      recorder.pause();
      recordedMs.current += performance.now() - recordingStartedAt.current;
      recordingStartedAt.current = 0;
      setIsPaused(true);
    } else if (recorder.state === 'paused') {
      recorder.resume();
      recordingStartedAt.current = performance.now();
      setIsPaused(false);
    }
  };

  const cancelRecording = () => {
    discardRecordingRef.current = true;
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      releaseRecordingResources();
      chunksRef.current = [];
      mediaRecorderRef.current = null;
      setIsRecording(false);
      setIsPaused(false);
      setRecordingMode(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadErr(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedExt = /\.(mp3|wav|m4a|webm|ogg)$/i;
    if (!file.type.startsWith('audio/') && !allowedExt.test(file.name)) {
      setUploadErr('Định dạng không hỗ trợ. Vui lòng chọn file âm thanh (.mp3, .wav, .m4a, .webm, .ogg).');
      e.target.value = '';
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      setUploadErr(`File audio (${(file.size / 1024 / 1024).toFixed(1)} MB) vượt quá giới hạn 20 MB của bản Demo trình duyệt. Vui lòng nén nhỏ hoặc cắt đoạn.`);
      e.target.value = '';
      return;
    }

    // Đọc thời lượng thật của file audio trước khi gửi xử lý
    const tempUrl = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    const processFile = async () => {
      URL.revokeObjectURL(tempUrl);
      let duration = probe.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        try {
          const context = new AudioContext();
          try {
            duration = (await context.decodeAudioData(await file.arrayBuffer())).duration;
          } finally {
            await context.close();
          }
        } catch {
          setUploadErr('Không đọc được thời lượng file. Hãy thử xuất lại file âm thanh.');
          return;
        }
      }
      if (duration > 1800) {
        setUploadErr('File audio dài hơn 30 phút. Vui lòng cắt đoạn trước khi tải lên.');
        return;
      }
      onProcessAudio(file, file.name, Math.ceil(duration));
    };
    probe.onloadedmetadata = processFile;
    probe.onerror = processFile;
    probe.src = tempUrl;
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Customer Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-indigo-600 via-violet-600 to-sky-500" />
        <div className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center text-xl font-bold shadow-md shadow-indigo-200">
              {customer.name.split(' ').slice(-1)[0][0]}
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-xl font-bold text-slate-900">{customer.name}</h2>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    STAGE_STYLES[customer.stage] || STAGE_STYLES['Mới']
                  }`}
                >
                  Pipeline: {customer.stage}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-slate-400" /> {customer.phone}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-slate-400" /> {customer.email}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-slate-400" /> {customer.source}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-4 h-4 text-slate-400" /> {customer.assigned_sales}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Previous Context Notes */}
        {customer.previous_notes.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Lịch sử trao đổi trước đó trên CRM (Context cho AI)
            </p>
            <ul className="space-y-1.5">
              {customer.previous_notes.map((note, idx) => (
                <li key={idx} className="text-sm text-slate-700 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                  {note}
                </li>
              ))}
            </ul>
          </div>
        )}
        </div>
      </div>

      {/* Main Action Panel: Record / Upload / 1-Click Sample */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 relative overflow-hidden">
        {isProcessing && (
          <div className="absolute inset-0 bg-white/95 backdrop-blur-sm z-10 flex flex-col items-center justify-center p-6 text-center">
            <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mb-3" />
            <h3 className="text-base font-bold text-slate-900">PropVoice AI đang xử lý hội thoại...</h3>
            <p className="text-sm text-indigo-600 font-medium mt-1">{processingStep}</p>
            <p className="text-xs text-slate-400 mt-2">
              ASR tách giọng (2–4 người) → Trích xuất CRM & Đối chiếu Knowledge Base → Sinh nháp Hợp đồng
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              Bắt đầu thu âm buổi tư vấn mới
            </h3>
            <p className="text-sm text-slate-500 mt-0.5">
              Ghi âm trực tiếp cuộc gặp 2–4 người, tải file ghi âm thật, hoặc bấm chạy thử 2 kịch bản mẫu End-to-End.
            </p>
          </div>
          {!hasApiKey && (
            <button
              onClick={onOpenSettings}
              className="text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-lg border border-indigo-200 transition"
            >
              + Nhập Gemini API Key để xử lý audio thật
            </button>
          )}
        </div>

        {(errorMsg || uploadErr) && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{uploadErr || errorMsg}</span>
          </div>
        )}

        {/* Mandatory Consent Box */}
        <label className="mb-4 flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer hover:border-indigo-300 transition">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <div className="text-xs text-slate-700 leading-relaxed">
            <span className="font-bold text-slate-900 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Xác nhận đồng ý ghi âm (Bắt buộc trước khi ghi/tải audio thật):
            </span>{' '}
            Tôi đã thông báo và được khách hàng đồng ý ghi âm phục vụ tạo bản nháp CRM/hợp đồng. Không đọc to CCCD/tài khoản (bản Demo chạy trên trình duyệt, không lưu CCCD dạng rõ vào bộ nhớ cục bộ; bản Production sẽ qua Backend Proxy &amp; tự xóa audio sau 7–30 ngày).
          </div>
        </label>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Live Mic Recording */}
          <div className={`rounded-xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition ${
            recordingMode === 'microphone' && isRecording
              ? 'border-red-300 bg-red-50/60'
              : consentChecked
              ? 'border-indigo-200 bg-indigo-50/40'
              : 'border-slate-200 bg-slate-50/50 opacity-70'
          }`}>
            {recordingMode === 'microphone' && isRecording ? (
              <>
                <div className="flex items-end justify-center gap-1 h-5 mt-3">
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-1" />
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-2" />
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-3" />
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-4" />
                </div>
                <p className="font-semibold text-red-700 mt-2">Đang thu: Micro</p>
                <p className="font-bold text-red-600 mt-1 text-lg font-mono">{formatTime(recordSec)}</p>
                <div className="flex flex-wrap justify-center gap-2 mt-3">
                  <button type="button" onClick={togglePauseRecording} className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {isPaused ? 'Tiếp tục' : 'Tạm dừng'}
                  </button>
                  <button type="button" onClick={stopRecording} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                    <Square className="w-3.5 h-3.5" /> Dừng &amp; Trích xuất
                  </button>
                  <button type="button" onClick={cancelRecording} className="inline-flex items-center gap-1 rounded-lg bg-white border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50">
                    <Trash2 className="w-3.5 h-3.5" /> Hủy bỏ
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  disabled={!consentChecked || isRecording || isStartingRecording}
                  onClick={() => startRecording('microphone')}
                  className="w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-md transition active:scale-95"
                >
                  {isStartingRecording ? <Loader2 className="w-6 h-6 animate-spin" /> : <Mic className="w-6 h-6" />}
                </button>
                <p className="font-semibold text-slate-900 mt-3">Ghi âm gặp trực tiếp</p>
                <p className="text-xs text-slate-500 mt-1">Nguồn thu: Micro thiết bị</p>
              </>
            )}
          </div>

          {/* Online meeting tab audio + microphone */}
          <div className={`rounded-xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition ${
            recordingMode === 'online' && isRecording
              ? 'border-red-300 bg-red-50/60'
              : consentChecked
              ? 'border-violet-200 bg-violet-50/40'
              : 'border-slate-200 bg-slate-50/50 opacity-70'
          }`}>
            {recordingMode === 'online' && isRecording ? (
              <>
                <div className="flex items-end justify-center gap-1 h-5 mt-3">
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-1" />
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-2" />
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-3" />
                  <span className="w-1 h-full bg-red-500 rounded-full animate-wave-4" />
                </div>
                <p className="font-semibold text-red-700 mt-2">Đang thu: Âm thanh tab + Micro</p>
                <p className="font-bold text-red-600 mt-1 text-lg font-mono">{formatTime(recordSec)}</p>
                <div className="flex flex-wrap justify-center gap-2 mt-3">
                  <button type="button" onClick={togglePauseRecording} className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {isPaused ? 'Tiếp tục' : 'Tạm dừng'}
                  </button>
                  <button type="button" onClick={stopRecording} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                    <Square className="w-3.5 h-3.5" /> Dừng &amp; Trích xuất
                  </button>
                  <button type="button" onClick={cancelRecording} className="inline-flex items-center gap-1 rounded-lg bg-white border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50">
                    <Trash2 className="w-3.5 h-3.5" /> Hủy bỏ
                  </button>
                </div>
              </>
            ) : (
              <>
                <button
                  disabled={!consentChecked || isRecording || isStartingRecording}
                  onClick={() => startRecording('online')}
                  className="w-14 h-14 rounded-full bg-violet-600 hover:bg-violet-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-md transition active:scale-95"
                >
                  {isStartingRecording ? <Loader2 className="w-6 h-6 animate-spin" /> : <MonitorUp className="w-6 h-6" />}
                </button>
                <p className="font-semibold text-slate-900 mt-3">Họp online trên trình duyệt</p>
                <p className="text-xs text-slate-500 mt-1">Chỉ thu âm tab được chọn + Micro; không lưu hình ảnh màn hình.</p>
              </>
            )}
          </div>

          {/* Upload Audio File */}
          <div className={`rounded-xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center transition ${
            consentChecked && !isRecording && !isStartingRecording
              ? 'border-slate-300 bg-slate-50/60'
              : 'border-slate-200 bg-slate-50/40 opacity-70'
          }`}>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.webm"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              disabled={!consentChecked || isRecording || isStartingRecording}
              onClick={() => fileInputRef.current?.click()}
              className="w-14 h-14 rounded-full bg-white hover:bg-slate-100 disabled:bg-slate-100 disabled:text-slate-300 disabled:cursor-not-allowed text-slate-700 border border-slate-300 flex items-center justify-center shadow-sm transition"
            >
              <Upload className="w-6 h-6" />
            </button>
            <p className="font-semibold text-slate-900 mt-3">Tải file ghi âm lên (.mp3, .wav, .m4a ≤ 20MB)</p>
            <p className="text-xs text-slate-500 mt-1">
              {!consentChecked
                ? 'Vui lòng tích ô xác nhận đồng ý ghi âm phía trên trước.'
                : isRecording || isStartingRecording
                ? 'Dừng hoặc hủy phiên thu âm đang chạy trước khi tải file.'
                : hasApiKey
                ? 'Đã kết nối Gemini API — xử lý audio thật trực tiếp'
                : 'Cần Gemini API Key cho file thật (hoặc dùng 3 mẫu Demo bên dưới)'}
            </p>
          </div>
        </div>

        {/* 1-Click Sample Audio Buttons */}
        <div className="mt-5 pt-5 border-t border-slate-100">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Chạy thử nhanh End-to-End không cần API Key (3 Kịch bản mẫu có sẵn giọng Việt tự nhiên)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <button
              onClick={() => onRunSample('SALE')}
              className="flex items-center gap-3 p-4 rounded-xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/90 to-white hover:shadow-md hover:-translate-y-0.5 text-left transition group"
            >
              <PlayCircle className="w-9 h-9 text-indigo-600 shrink-0 group-hover:scale-105 transition" />
              <div>
                <p className="text-sm font-bold text-indigo-950">Mẫu 1: Mua bán S2.05-1208</p>
                <p className="text-xs text-indigo-700/90 mt-0.5">
                  3 người • Có đổi ý Thuê → Mua &amp; cảnh báo chính sách KB
                </p>
              </div>
            </button>

            <button
              onClick={() => onRunSample('RENT')}
              className="flex items-center gap-3 p-4 rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-white hover:shadow-md hover:-translate-y-0.5 text-left transition group"
            >
              <PlayCircle className="w-9 h-9 text-emerald-600 shrink-0 group-hover:scale-105 transition" />
              <div>
                <p className="text-sm font-bold text-emerald-950">Mẫu 2: Cho thuê S1.03-0902</p>
                <p className="text-xs text-emerald-700/90 mt-0.5">
                  2 người • Quy đổi &ldquo;12 củ rưỡi&rdquo; &amp; sửa điều hòa
                </p>
              </div>
            </button>

            <button
              onClick={() => onRunSample('PII')}
              className="flex items-center gap-3 p-4 rounded-xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-white hover:shadow-md hover:-translate-y-0.5 text-left transition group"
            >
              <PlayCircle className="w-9 h-9 text-amber-600 shrink-0 group-hover:scale-105 transition" />
              <div>
                <p className="text-sm font-bold text-amber-950">Mẫu 3: Khách lỡ đọc CCCD</p>
                <p className="text-xs text-amber-800/90 mt-0.5">
                  Demo PII Masking • Tự che 12 số CCCD &amp; nút Ẩn/Hiện
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Saved Sessions History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-slate-500" />
            Lịch sử phiên ghi âm &amp; Bản nháp hợp đồng ({customer.sessions.length})
          </h3>
          {customer.sessions.length > 0 && (
            <button
              type="button"
              onClick={onClearSessions}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-2.5 py-1 rounded-lg transition"
            >
              <Trash2 className="w-3.5 h-3.5" /> Xóa tất cả
            </button>
          )}
        </div>
        {customer.sessions.length === 0 ? (
          <p className="text-sm text-slate-400 italic py-4 text-center">
            Chưa có phiên tư vấn nào cho khách hàng này. Hãy ghi âm mới hoặc bấm chạy thử 1 trong 3 kịch bản mẫu phía trên.
          </p>
        ) : (
          <div className="space-y-2.5">
            {customer.sessions.map((sess) => (
              <div
                key={sess.session_id}
                onClick={() => onOpenSession(sess)}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-slate-50 cursor-pointer transition group"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded ${
                        sess.transaction_type === 'SALE'
                          ? 'bg-indigo-100 text-indigo-700'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {sess.transaction_type === 'SALE' ? 'MUA BÁN' : 'CHO THUÊ'}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                        sess.origin === 'REAL_AI'
                          ? 'bg-sky-50 text-sky-700 border-sky-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {sess.origin === 'REAL_AI' ? 'AI XỬ LÝ THẬT' : 'DEMO DỮ LIỆU MẪU'}
                    </span>
                    <span className="font-semibold text-sm text-slate-900">{sess.title}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {sess.created_at} ({formatTime(sess.duration_sec)})
                    </span>
                    <span>• Mã căn: {sess.common_fields.unit_code.value || 'Chưa chốt'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {sess.committed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Đã lưu CRM
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                      Bản nháp (Chưa duyệt)
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(sess.session_id);
                    }}
                    title="Xóa phiên này"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
