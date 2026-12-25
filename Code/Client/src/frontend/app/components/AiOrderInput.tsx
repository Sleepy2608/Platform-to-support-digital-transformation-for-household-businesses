'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { apiClient } from '@/app/lib/apiClient';
import { useI18n } from '@/app/lib/i18n';
import type { CartResolvedPrice, CartUnit } from './OrderCartDrawer';

export interface AiOrderProposal {
  draftId: number | null;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | null;
  createdAt: string | null;
  provider: string;
  readyToApply: boolean;
  customerName: string | null;
  customer: { id: number; customerCode: string; customerName: string; phone?: string } | null;
  customerNeedsCreation: boolean;
  paymentType: 'CASH' | 'TRANSFER' | 'DEBT' | 'UNKNOWN';
  items: {
    requestedProductName: string;
    quantity: number | null;
    requestedUnit: string | null;
    product: {
      id: number; productCode: string; productName: string;
      imageUrl?: string; baseUnitName?: string; quantityOnHand?: number;
    } | null;
    units: CartUnit[];
    price: CartResolvedPrice | null;
    issues: string[];
  }[];
  ambiguities: string[];
  message: string;
}

export function AiOrderInput({ onApply, cartHasItems }: {
  onApply: (proposal: AiOrderProposal) => Promise<void>;
  cartHasItems: boolean;
}) {
  const { tx, intlLocale } = useI18n();
  const [text, setText] = useState('');
  const [proposal, setProposal] = useState<AiOrderProposal | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<AiOrderProposal[]>([]);
  const revision = useRef(0);

  const loadDrafts = async () => {
    try {
      setDrafts(await apiClient.get<AiOrderProposal[]>('/api/ai/drafts'));
    } catch {
      // Parsing errors remain the primary feedback; the queue can be retried on refresh.
    }
  };

  useEffect(() => {
    let active = true;
    void apiClient.get<AiOrderProposal[]>('/api/ai/drafts')
      .then((items) => { if (active) setDrafts(items); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const parse = async () => {
    const requestRevision = ++revision.current;
    setLoading(true);
    setError('');
    setProposal(null);
    try {
      const result = await apiClient.post<AiOrderProposal>('/api/ai/parse-order', { text: text.trim() });
      if (revision.current === requestRevision) {
        setProposal(result);
        if (result.draftId) setDrafts((current) => [result, ...current.filter((item) => item.draftId !== result.draftId)]);
      }
    } catch (err) {
      if (revision.current === requestRevision) {
        setError(
          err instanceof Error
            ? err.message
            : tx(
                'Chưa thể xử lý câu đặt hàng. Bạn có thể tạo đơn thủ công.',
                'Unable to parse order text. You can create the order manually.'
              )
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!proposal) return;
    setApplying(true);
    setError('');
    try {
      await onApply(proposal);
      setProposal(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tx('Không thể đưa gợi ý vào giỏ hàng.', 'Unable to apply proposal to cart.')
      );
    } finally {
      setApplying(false);
    }
  };

  const reject = async (draft: AiOrderProposal) => {
    if (!draft.draftId) return;
    const reason = window.prompt(
      tx('Nhập lý do từ chối đơn nháp AI:', 'Enter reason for rejecting AI draft:')
    );
    if (!reason?.trim()) return;
    try {
      await apiClient.post(`/api/ai/drafts/${draft.draftId}/reject`, { reason: reason.trim() });
      setDrafts((current) => current.filter((item) => item.draftId !== draft.draftId));
      if (proposal?.draftId === draft.draftId) setProposal(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tx('Không thể từ chối đơn nháp AI.', 'Unable to reject AI draft.')
      );
    }
  };

  return (
    <section className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5">
      <div className="flex items-center gap-2 font-bold text-slate-900">
        <Sparkles className="h-5 w-5 text-indigo-600" />{' '}
        {tx('Nhập đơn bằng câu tiếng Việt', 'AI Natural Language Order')}
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {tx(
          'Mô tả đơn hàng, kiểm tra gợi ý rồi đưa vào giỏ để chỉnh sửa và xác nhận.',
          'Describe the order, review the proposal, then add to cart to edit and confirm.'
        )}
      </p>
      <label htmlFor="ai-order-text" className="sr-only">
        {tx('Câu đặt hàng', 'Order prompt')}
      </label>
      <textarea id="ai-order-text" value={text} maxLength={4000} rows={3}
        onChange={(event) => { revision.current++; setText(event.target.value); setProposal(null); setError(''); }}
        placeholder={tx(
          'Ví dụ: Lấy 5 bao xi măng Hà Tiên cho anh Ba, ghi nợ',
          'e.g., 5 bags of Ha Tien cement for Mr. Ba, on credit'
        )}
        className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500" />
      <button type="button" disabled={loading || !text.trim()} onClick={() => void parse()}
        className="mt-2 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {loading
          ? tx('Đang đọc câu đặt hàng…', 'Parsing order…')
          : tx('Xem gợi ý đơn hàng', 'Preview AI order')}
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      {proposal && (
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4" aria-live="polite">
          <p className="text-sm text-slate-700">
            {tx('Khách:', 'Customer:')}{' '}
            <strong>{proposal.customer?.customerName || proposal.customerName || tx('Khách lẻ', 'Walk-in')}</strong>
            {' · '}
            {tx('Thanh toán:', 'Payment:')}{' '}
            <strong>
              {({
                CASH: tx('Tiền mặt', 'Cash'),
                TRANSFER: tx('Chuyển khoản', 'Bank transfer'),
                DEBT: tx('Ghi nợ', 'Debt'),
                UNKNOWN: tx('Chưa rõ', 'Unknown'),
              })[proposal.paymentType]}
            </strong>
          </p>
          {proposal.customerNeedsCreation && proposal.customerName && (
            <p className="rounded-lg bg-blue-50 p-2 text-sm font-semibold text-blue-800">
              {tx(
                `Khách hàng “${proposal.customerName}” chưa tồn tại và sẽ được tạo khi đưa đơn vào giỏ.`,
                `Customer "${proposal.customerName}" does not exist yet and will be created when added to cart.`
              )}
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {proposal.items.map((item, index) => (
              <li key={index} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span>
                  {item.product?.productName || item.requestedProductName} — {item.quantity ?? '?'}{' '}
                  {item.price?.unitName || item.requestedUnit || tx('(chưa rõ đơn vị)', '(unit unclear)')}
                </span>
                <strong>
                  {item.price
                    ? Number(item.price.lineTotal).toLocaleString(intlLocale) + ' ₫'
                    : tx('Cần kiểm tra', 'Needs review')}
                </strong>
              </li>
            ))}
          </ul>
          {proposal.ambiguities.length > 0 && (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-bold">
                {tx('Cần làm rõ trước khi đưa vào giỏ:', 'Needs clarification before adding to cart:')}
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5">{proposal.ambiguities.map((issue, index) => <li key={index}>{issue}</li>)}</ul>
              <p className="mt-2">
                {tx(
                  'Bạn có thể sửa câu phía trên và thử lại, hoặc chọn sản phẩm thủ công bên dưới.',
                  'You can edit the text above and retry, or select products manually below.'
                )}
              </p>
            </div>
          )}
          <p className="text-xs text-slate-500">{proposal.message}</p>
          {cartHasItems && (
            <p className="text-sm text-amber-800">
              {tx(
                'Giỏ đang có hàng. Hoàn tất hoặc xóa giỏ hiện tại trước khi dùng gợi ý này.',
                'Cart is not empty. Complete or clear the current cart before applying this proposal.'
              )}
            </p>
          )}
          <button type="button" disabled={!proposal.readyToApply || cartHasItems || applying}
            onClick={() => void apply()}
            className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
            {applying
              ? tx('Đang chuẩn bị giỏ hàng…', 'Preparing cart…')
              : tx('Đưa vào giỏ để kiểm tra', 'Add to cart to review')}
          </button>
        </div>
      )}
      {drafts.length > 0 && (
        <div className="mt-4 rounded-xl border border-indigo-100 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-slate-900">
              {tx(
                `Đơn nháp đang chờ duyệt (${drafts.length})`,
                `Pending AI drafts (${drafts.length})`
              )}
            </p>
            <button type="button" onClick={() => void loadDrafts()} className="text-xs font-bold text-indigo-700">
              {tx('Làm mới', 'Refresh')}
            </button>
          </div>
          <ul className="mt-2 divide-y divide-slate-100">
            {drafts.map((draft) => (
              <li key={draft.draftId} className="flex items-center justify-between gap-3 py-3">
                <button type="button" onClick={() => setProposal(draft)} className="min-w-0 text-left text-sm">
                  <span className="font-bold text-slate-800">
                    #{draft.draftId} · {draft.customer?.customerName || draft.customerName || tx('Khách lẻ', 'Walk-in')}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">{draft.items.map((item) => `${item.quantity ?? '?'} ${item.product?.productName || item.requestedProductName}`).join(', ')}</span>
                </button>
                <button type="button" title={tx('Từ chối', 'Reject')} aria-label={tx('Từ chối', 'Reject')} onClick={() => void reject(draft)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><X className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
