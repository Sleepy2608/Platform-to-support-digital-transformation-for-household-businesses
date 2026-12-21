'use client';

import { useEffect } from 'react';
import { X, FileText, Check, Download, ExternalLink } from 'lucide-react';
import type { LegalDoc, LegalDocKey, LegalSection } from '@/app/lib/legal-content';
import { useI18n } from '@/app/lib/i18n';

interface PolicyModalProps {
  /** Doc đang mở; null/undefined = đóng modal. */
  docKey: LegalDocKey | null;
  doc: LegalDoc | null;
  onClose: () => void;
  /** Khi người dùng bấm "Tôi đã đọc và đồng ý". */
  onAccept: (docKey: LegalDocKey) => void;
  /** Nhãn nút đồng ý (mặc định). */
  acceptLabel?: string;
}

function SectionBlock({ section }: { section: LegalSection }) {
  return (
    <section className="mb-6">
      <h3 className="text-sm font-bold text-zinc-100 mb-2">{section.heading}</h3>
      {section.body && (
        <p className="text-sm text-zinc-300 leading-relaxed mb-2">{section.body}</p>
      )}
      {section.bullets && section.bullets.length > 0 && (
        <ul className="space-y-1.5 pl-1">
          {section.bullets.map((b, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-zinc-300 leading-relaxed">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-white/40 flex-shrink-0" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      )}
      {section.subSections && section.subSections.length > 0 && (
        <div className="space-y-3 mt-1">
          {section.subSections.map((sub, i) => (
            <div key={i} className="pl-3 border-l-2 border-zinc-700">
              <h4 className="text-sm font-semibold text-zinc-200 mb-1.5">{sub.heading}</h4>
              <ul className="space-y-1.5">
                {sub.bullets.map((b, j) => (
                  <li key={j} className="flex items-start gap-2 text-sm text-zinc-300 leading-relaxed">
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-white/30 flex-shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function PolicyModal({
  docKey,
  doc,
  onClose,
  onAccept,
  acceptLabel,
}: PolicyModalProps) {
  const { tx } = useI18n();
  const resolvedAcceptLabel = acceptLabel ?? tx('Tôi đã đọc và đồng ý', 'I Have Read & Agree');
  // Đóng bằng phím Escape + khóa scroll nền khi mở
  useEffect(() => {
    if (!doc) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prev;
    };
  }, [doc, onClose]);

  if (!doc || !docKey) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Modal */}
      <div className="relative w-full max-w-2xl max-h-[88vh] flex flex-col bg-zinc-900 border border-zinc-700 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-zinc-700 bg-zinc-900/95 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-xl border border-zinc-600 flex-shrink-0">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white leading-tight">{doc.title}</h2>
              {doc.version && (
                <p className="text-[11px] text-zinc-400 font-medium mt-0.5">
                  {tx('Phiên bản', 'Version')} {doc.version}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer flex-shrink-0"
            aria-label={tx('Đóng', 'Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {docKey === 'circular88' && (
            <div className="mb-5 p-3.5 bg-blue-950/50 border border-blue-800/60 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="text-xs text-blue-200">
                <span className="font-semibold text-white block">
                  {tx(
                    'Tài liệu văn bản gốc Thông tư 88/2021/TT-BTC',
                    'Original Circular 88/2021/TT-BTC Document',
                  )}
                </span>
                <span>
                  {tx(
                    'Tải hoặc đọc trực tiếp định dạng PDF của Bộ Tài chính',
                    'Download or view the official Ministry of Finance PDF',
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/docs/88-btc.pdf"
                  download="Thong-tu-88-2021-TT-BTC.pdf"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-semibold rounded-lg shadow transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tx('Tải PDF', 'Download PDF')}</span>
                </a>
                <a
                  href="/docs/88-btc.pdf"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white/10 hover:bg-white/20 active:scale-95 text-zinc-200 hover:text-white text-xs font-medium rounded-lg border border-white/10 transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{tx('Xem', 'View')}</span>
                </a>
              </div>
            </div>
          )}

          {doc.intro && (
            <p className="text-sm text-zinc-300 leading-relaxed mb-6 border-l-2 border-l-white/30 pl-3">
              {doc.intro}
            </p>
          )}
          {doc.sections.map((section, i) => (
            <SectionBlock key={i} section={section} />
          ))}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-700 bg-zinc-900/95 sticky bottom-0 flex flex-col sm:flex-row gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {tx('Đóng', 'Close')}
          </button>
          <button
            type="button"
            onClick={() => onAccept(docKey)}
            className="px-6 py-2.5 bg-white text-zinc-950 rounded-xl text-sm font-bold hover:bg-zinc-200 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" /> {resolvedAcceptLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
