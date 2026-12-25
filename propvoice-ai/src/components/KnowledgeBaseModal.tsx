import React, { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { INVENTORY_UNITS, PROJECT_NAME, SALES_POLICIES } from '../data/knowledgeBase';
import { formatVnd } from '../utils/formatters';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const KnowledgeBaseModal: React.FC<Props> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'SALE' | 'RENT' | 'POLICY'>('SALE');
  if (!open) return null;

  const filteredUnits = INVENTORY_UNITS.filter((u) => u.transaction === tab);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-indigo-600" />
            <div>
              <h3 className="font-bold text-slate-900">Knowledge Base — {PROJECT_NAME}</h3>
              <p className="text-xs text-slate-500">Dữ liệu bảng hàng &amp; chính sách bán hàng để AI Agent đối chiếu</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 pt-3 border-b border-slate-100 flex gap-2">
          <button
            onClick={() => setTab('SALE')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition ${
              tab === 'SALE' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Bảng hàng Mua bán (9 căn)
          </button>
          <button
            onClick={() => setTab('RENT')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition ${
              tab === 'RENT' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Bảng hàng Cho thuê (6 căn)
          </button>
          <button
            onClick={() => setTab('POLICY')}
            className={`px-3 py-2 text-xs font-bold border-b-2 transition ${
              tab === 'POLICY' ? 'border-amber-600 text-amber-600' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Chính sách bán hàng (3 gói)
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          {tab === 'POLICY' ? (
            <div className="space-y-3">
              {SALES_POLICIES.map((p) => (
                <div key={p.code} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-900">{p.name}</span>
                    <span className="text-xs font-mono font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
                      {p.code}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 mt-1.5">{p.description}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 bg-slate-50 border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Mã căn</th>
                    <th className="py-2.5 px-3">Loại</th>
                    <th className="py-2.5 px-3">Diện tích</th>
                    <th className="py-2.5 px-3">Hướng</th>
                    <th className="py-2.5 px-3">{tab === 'SALE' ? 'Giá niêm yết' : 'Giá thuê / tháng'}</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUnits.map((u) => (
                    <tr key={u.code} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{u.code}</td>
                      <td className="py-2.5 px-3">{u.type}</td>
                      <td className="py-2.5 px-3">{u.area_m2} m²</td>
                      <td className="py-2.5 px-3 text-slate-600">{u.direction}</td>
                      <td className="py-2.5 px-3 font-semibold text-indigo-700">{formatVnd(u.price_vnd)}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            u.status === 'Còn hàng'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
