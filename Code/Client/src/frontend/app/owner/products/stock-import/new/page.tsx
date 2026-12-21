'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Check, Loader2, Minus, Package, Plus, Save, Trash2, X,
} from 'lucide-react';
import Link from 'next/link';
import { apiClient } from '@/app/lib/apiClient';
import { useI18n } from '@/app/lib/i18n';
import { ProductSearchPicker, SearchProduct } from '@/app/components/ProductSearchPicker';

interface CartUnit {
  id: number;
  unitId: number;
  unitName: string;
  unitCode: string;
  conversionRate: number;
  baseUnit: boolean;
}

interface ImportItem {
  key: number;
  productId: number;
  productCode: string;
  productName: string;
  imageUrl?: string;
  unitId: number;
  units: CartUnit[];
  quantity: string;
  purchasePrice: string;
  conversionRate: number;
  error?: string;
}

interface StockImportResponse {
  id: number;
  importCode: string;
  status: string;
}

export default function StockImportCreatePage() {
  const { tx, intlLocale } = useI18n();
  const router = useRouter();
  const nextKey = useRef(1);
  const [items, setItems] = useState<ImportItem[]>([]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const patchItem = (key: number, patch: Partial<ImportItem>) => {
    setItems((c) => c.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  };

  const addProduct = async (product: SearchProduct) => {
    setError('');
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
      setError(
        tx(
          `Sản phẩm "${product.productName}" đã có trong danh sách`,
          `Product "${product.productName}" is already in the list`,
        ),
      );
      return;
    }
    try {
      const units = await apiClient.get<CartUnit[]>(`/api/products/${product.id}/units`);
      const preferred = units.find((u) => u.baseUnit) || units[0];
      if (!preferred) throw new Error(tx('SP chưa cấu hình ĐVT', 'Product has no unit configured'));
      const key = nextKey.current++;
      setItems((c) => [...c, {
        key,
        productId: product.id,
        productCode: product.productCode,
        productName: product.productName,
        imageUrl: product.imageUrl,
        unitId: preferred.unitId,
        units,
        quantity: '1',
        purchasePrice: '',
        conversionRate: preferred.conversionRate,
      }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Không thể thêm sản phẩm', 'Failed to add product'));
    }
  };

  const changeUnit = (key: number, unitId: number) => {
    const item = items.find((i) => i.key === key);
    if (!item) return;
    const unit = item.units.find((u) => u.unitId === unitId);
    patchItem(key, { unitId, conversionRate: unit?.conversionRate ?? 1 });
  };

  const removeItem = (key: number) => setItems((c) => c.filter((i) => i.key !== key));

  const parseNum = (s: string) => { const n = Number(s.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
  const fmt = (n: number) => n.toLocaleString(intlLocale, { maximumFractionDigits: 0 });

  const totalAmount = items.reduce((sum, i) => sum + parseNum(i.quantity) * parseNum(i.purchasePrice), 0);
  const totalItems = items.reduce((sum, i) => sum + parseNum(i.quantity), 0);

  const canSubmit = items.length > 0 && items.every((i) =>
    parseNum(i.quantity) > 0 && parseNum(i.purchasePrice) >= 0
  );

  const submit = async (confirmImmediately: boolean) => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const body = {
        note: note.trim() || null,
        items: items.map((i) => ({
          productId: i.productId,
          unitId: i.unitId,
          quantity: parseNum(i.quantity),
          purchasePrice: parseNum(i.purchasePrice),
        })),
      };
      const result = await apiClient.post<StockImportResponse>('/api/stock-imports', body);

      if (confirmImmediately) {
        await apiClient.post(`/api/stock-imports/${result.id}/confirm`);
        setSuccess(
          tx(
            `Phiếu ${result.importCode} đã tạo và xác nhận thành công! Tồn kho đã cập nhật.`,
            `Receipt ${result.importCode} created and confirmed! Inventory has been updated.`,
          ),
        );
      } else {
        setSuccess(
          tx(
            `Phiếu ${result.importCode} đã lưu nháp. Bạn có thể xác nhận sau.`,
            `Receipt ${result.importCode} saved as draft. You can confirm it later.`,
          ),
        );
      }
      setTimeout(() => router.push(`/owner/products/stock-import/${result.id}`), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : tx('Có lỗi xảy ra', 'An error occurred'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/70 p-4 sm:p-8 lg:p-10 select-none" style={{ cursor: 'default' }}>
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Page Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center gap-4">
            <Link href="/owner/products/stock-import"
              aria-label={tx('Quay lại danh sách phiếu nhập', 'Back to stock imports')}
              className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 hover:bg-slate-50 transition cursor-pointer shadow-2xs">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight select-none" style={{ userSelect: 'none' }}>
                {tx('Tạo phiếu nhập kho', 'Create Stock Import')}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1 select-none" style={{ userSelect: 'none' }}>
                {tx('Tìm kiếm sản phẩm, nhập số lượng và giá nhập để tạo phiếu nhập kho', 'Search products, enter quantities and purchase prices to create a stock import')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="px-3 py-1 bg-slate-100 border border-slate-200 rounded-full text-xs font-bold text-slate-700">
              {tx('Nhập kho', 'Stock Import')}
            </span>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            <X className="h-4 w-4 shrink-0" /> {error}
            <button onClick={() => setError('')} aria-label={tx('Đóng thông báo', 'Dismiss alert')} className="ml-auto cursor-pointer"><X className="h-4 w-4" /></button>
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
            <Check className="h-4 w-4 shrink-0" /> {success}
          </div>
        )}

        {/* Product Search */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <h2 className="mb-3 text-sm font-bold text-slate-800">{tx('Tìm sản phẩm để thêm vào phiếu nhập', 'Search products to add to stock import')}</h2>
          <ProductSearchPicker
            onSelectProduct={(p) => void addProduct(p)}
            selectedIds={items.map((i) => i.productId)}
          />
        </div>

        {/* Items Table */}
        {items.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">{tx('Sản phẩm', 'Product')}</th>
                    <th className="px-4 py-3 w-36">{tx('Đơn vị tính', 'Unit')}</th>
                    <th className="px-4 py-3 w-28">{tx('Số lượng', 'Quantity')}</th>
                    <th className="px-4 py-3 w-36">{tx('Giá nhập (đ)', 'Purchase Price (VND)')}</th>
                    <th className="px-4 py-3 w-32 text-right">{tx('Thành tiền', 'Subtotal')}</th>
                    <th className="px-4 py-3 w-16" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const lineTotal = parseNum(item.quantity) * parseNum(item.purchasePrice);
                    return (
                      <tr key={item.key} className="border-b border-slate-50 hover:bg-slate-50/40 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {item.imageUrl ? (
                              <img src={item.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover border border-slate-200" />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100">
                                <Package className="h-4 w-4 text-slate-400" />
                              </div>
                            )}
                            <div>
                              <p className="font-bold text-slate-900 text-sm">{item.productName}</p>
                              <p className="text-xs text-slate-400 font-mono">{item.productCode}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <select
                            value={item.unitId}
                            onChange={(e) => changeUnit(item.key, Number(e.target.value))}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-slate-400"
                          >
                            {item.units.map((u) => (
                              <option key={u.unitId} value={u.unitId}>{u.unitName}{u.baseUnit ? tx(' (gốc)', ' (base)') : ''}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button onClick={() => patchItem(item.key, { quantity: String(Math.max(1, parseNum(item.quantity) - 1)) })}
                              aria-label={tx('Giảm số lượng', 'Decrease quantity')}
                              className="rounded-md bg-slate-100 p-1 text-slate-500 hover:bg-slate-200 cursor-pointer">
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input type="text" value={item.quantity}
                              onChange={(e) => patchItem(item.key, { quantity: e.target.value })}
                              className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 text-center text-sm font-bold outline-none focus:border-slate-400" />
                            <button onClick={() => patchItem(item.key, { quantity: String(parseNum(item.quantity) + 1) })}
                              aria-label={tx('Tăng số lượng', 'Increase quantity')}
                              className="rounded-md bg-slate-100 p-1 text-slate-500 hover:bg-slate-200 cursor-pointer">
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <input type="text" value={item.purchasePrice}
                            onChange={(e) => patchItem(item.key, { purchasePrice: e.target.value })}
                            placeholder="0"
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm text-right font-bold outline-none focus:border-slate-400" />
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">{fmt(lineTotal)} {tx('đ', 'VND')}</td>
                        <td className="px-4 py-3 text-center">
                          <button onClick={() => removeItem(item.key)}
                            title={tx('Xóa sản phẩm', 'Remove item')}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 transition cursor-pointer">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Summary */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/40 px-5 py-4">
              <div className="text-sm text-slate-500">
                <span className="font-bold text-slate-700">{items.length}</span> {tx('sản phẩm', 'products')} · <span className="font-bold text-slate-700">{fmt(totalItems)}</span> {tx('đơn vị', 'units')}
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">{tx('Tổng tiền nhập', 'Total Import Value')}</p>
                <p className="text-xl font-black text-slate-950">{fmt(totalAmount)} {tx('đ', 'VND')}</p>
              </div>
            </div>
          </div>
        )}

        {/* Note */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <label className="block text-xs font-bold text-slate-500 mb-2">{tx('Ghi chú (tùy chọn)', 'Note (optional)')}</label>
          <textarea
            value={note} onChange={(e) => setNote(e.target.value)} rows={2}
            placeholder={tx('VD: Nhập hàng từ nhà cung cấp ABC...', 'e.g. Stock received from supplier ABC...')}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-slate-400 focus:bg-white transition resize-none"
          />
        </div>

        {/* Actions */}
        {items.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <button onClick={() => void submit(false)} disabled={!canSubmit || submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {tx('Lưu nháp', 'Save Draft')}
            </button>
            <button onClick={() => void submit(true)} disabled={!canSubmit || submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-500 transition cursor-pointer disabled:opacity-50 shadow-sm">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {tx('Xác nhận nhập kho ngay', 'Confirm Stock Import Now')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
