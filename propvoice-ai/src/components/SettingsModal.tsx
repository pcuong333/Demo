import React, { useState } from 'react';
import { KeyRound, X } from 'lucide-react';

interface Props {
  open: boolean;
  apiKey: string;
  onSave: (key: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({ open, apiKey, onSave, onClose }) => {
  const [val, setVal] = useState(apiKey);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-indigo-600" />
            Cấu hình Gemini API Key (Tùy chọn)
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed mb-4">
          Bạn có thể dùng <strong>2 kịch bản mẫu End-to-End</strong> mà không cần API key. Nếu muốn{' '}
          <strong>ghi âm trực tiếp hoặc tải file audio thật</strong> để AI tự động tách giọng &amp; trích xuất CRM,
          hãy dán Gemini API Key (lấy miễn phí từ Google AI Studio). Key chỉ lưu cục bộ trên trình duyệt của bạn.
        </p>
        <input
          type="password"
          value={val}
          onChange={(e) => setVal(e.target.value)}
          placeholder="AIzaSy..."
          className="w-full text-sm px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-200 mb-4"
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="text-sm font-medium text-slate-600 hover:bg-slate-100 px-3.5 py-2 rounded-lg"
          >
            Hủy
          </button>
          <button
            onClick={() => {
              onSave(val.trim());
              onClose();
            }}
            className="text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg"
          >
            Lưu cấu hình
          </button>
        </div>
      </div>
    </div>
  );
};
