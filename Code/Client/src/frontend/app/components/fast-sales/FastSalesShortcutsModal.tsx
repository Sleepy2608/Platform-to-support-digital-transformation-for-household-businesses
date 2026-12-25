'use client';

import React from 'react';
import { Keyboard, X } from 'lucide-react';
import { useI18n } from '@/app/lib/i18n';

interface FastSalesShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function FastSalesShortcutsModal({
  isOpen,
  onClose,
}: FastSalesShortcutsModalProps) {
  const { tx } = useI18n();

  if (!isOpen) return null;

  const shortcuts = [
    { key: 'F1', label: tx('Mở hướng dẫn phím tắt này', 'Open this shortcuts guide') },
    { key: 'F2', label: tx('Focus vào ô tìm kiếm sản phẩm', 'Focus product search bar') },
    { key: 'F4', label: tx('Chọn / Đổi thông tin khách hàng', 'Select / change customer') },
    { key: 'F8', label: tx('Xóa toàn bộ giỏ hàng (kèm xác nhận)', 'Clear cart (with confirmation)') },
    { key: 'F9 / Ctrl+Enter', label: tx('Tạo và xác nhận đơn hàng', 'Create and confirm order') },
    { key: 'Esc', label: tx('Đóng các modal / Hủy tìm kiếm', 'Close modals / clear search') },
    {
      key: '/',
      label: tx(
        'Tìm nhanh sản phẩm (khi không trong ô nhập text)',
        'Quick product search (outside text inputs)'
      ),
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-2xl p-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-slate-900 text-white rounded-xl">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                {tx('Danh sách phím tắt POS', 'POS Keyboard Shortcuts')}
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {tx('Tối ưu thao tác bán hàng tốc độ cao', 'Speed up point-of-sale operations')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('Đóng', 'Close')}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
          {shortcuts.map((item, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200/70 rounded-xl text-xs"
            >
              <span className="font-medium text-slate-700">{item.label}</span>
              <kbd className="px-2 py-1 bg-white border border-slate-300 rounded-lg shadow-2xs font-mono font-extrabold text-[11px] text-slate-900 shrink-0">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            {tx('Đã hiểu (Esc)', 'Got it (Esc)')}
          </button>
        </div>
      </div>
    </div>
  );
}
