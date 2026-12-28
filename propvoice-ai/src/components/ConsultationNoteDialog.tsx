import { useEffect, useRef, useState } from 'react';
import type { ConsultationNoteDraft } from '../services/geminiAudio';

interface Props {
  draft: ConsultationNoteDraft;
  customerName: string;
  onCancel: () => void;
  onSave: (text: string) => void;
}

export function ConsultationNoteDialog({ draft, customerName, onCancel, onSave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(draft.text);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} onCancel={onCancel} aria-labelledby="note-title"
      className="m-auto w-full max-w-lg rounded-xl p-6 shadow-xl backdrop:bg-slate-900/40">
      <h2 id="note-title" className="font-bold text-lg">Ghi chú tư vấn · {customerName}</h2>
      <p className="my-3 text-sm">Chưa xác định mua hay thuê. Kiểm tra nội dung trước khi lưu vào lịch sử khách hàng.</p>
      <textarea aria-label="Nội dung ghi chú" rows={7} className="w-full border rounded p-2"
        value={text} onChange={event => setText(event.target.value)} />
      <div className="mt-3 flex justify-end gap-4">
        <button onClick={onCancel}>Bỏ qua</button>
        <button disabled={!text.trim()} className="bg-indigo-600 text-white rounded px-3 py-2 disabled:opacity-50"
          onClick={() => onSave(text)}>Lưu ghi chú</button>
      </div>
    </dialog>
  );
}
