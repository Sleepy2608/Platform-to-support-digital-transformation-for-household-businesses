'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
  QrCode,
  Download,
  Copy,
  Check,
  Loader2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { CustomerSelect, CustomerOption } from '@/app/components/CustomerSelect';
import {
  calculateOrderDebt,
  calculateProjectedCustomerDebt,
  validateOrderCheckout,
} from '@/app/lib/debtBookkeepingViewModel';
import { useI18n } from '@/app/lib/i18n';
import { downloadQrImage } from '@/app/lib/qrDownload';

export type { CustomerOption };

export interface CartUnit {
  id: number;
  unitId: number;
  unitName: string;
  unitCode: string;
  conversionRate: number;
  baseUnit: boolean;
}

export interface CartResolvedPrice {
  productId: number;
  productUnitId: number;
  unitId: number;
  unitName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface CartItem {
  key: number;
  productId: number;
  productCode: string;
  productName: string;
  imageUrl?: string;
  baseUnitName?: string;
  quantityOnHand?: number;
  unitId: number;
  quantity: string;
  units: CartUnit[];
  resolving: boolean;
  resolved?: CartResolvedPrice;
  error?: string;
  stockWarning?: string;
}

export interface CheckoutData {
  orderCode: string;
  source: 'POS' | 'ONLINE';
  paidAmount: number;
  note: string;
  customerId?: number;
}

export interface InitialCheckout {
  orderCode: string;
  customer?: CustomerOption;
  paymentType: 'CASH' | 'TRANSFER' | 'DEBT';
  note: string;
}

interface OrderCartDrawerProps {
  initialCheckout?: InitialCheckout;
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onChangeUnit: (key: number, unitId: number) => void;
  onChangeQuantity: (key: number, quantity: string) => void;
  onRemoveItem: (key: number) => void;
  onClearCart: () => void;
  onCheckout: (data: CheckoutData) => Promise<{ orderCode: string }>;
}

export function OrderCartDrawer({
  initialCheckout,
  isOpen,
  onClose,
  items,
  onChangeUnit,
  onChangeQuantity,
  onRemoveItem,
  onClearCart,
  onCheckout,
}: OrderCartDrawerProps) {
  const { tx, intlLocale } = useI18n();
  const [orderCode, setOrderCode] = useState(initialCheckout?.orderCode || '');
  const [source, setSource] = useState<'POS' | 'ONLINE'>('POS');
  const [paidAmount, setPaidAmount] = useState(initialCheckout?.paymentType === 'DEBT' ? '0' : '');
  const [note, setNote] = useState(initialCheckout?.note || '');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerOption | null>(
    initialCheckout?.customer ?? null,
  );
  const [showQr, setShowQr] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [copiedAcc, setCopiedAcc] = useState(false);
  const [copiedSyntax, setCopiedSyntax] = useState(false);

  const totalAmount = useMemo(
    () => Math.round(items.reduce((sum, item) => sum + Number(item.resolved?.lineTotal || 0), 0)),
    [items],
  );
  const totalQuantity = useMemo(
    () => items.reduce((sum, item) => sum + parseQuantity(item.quantity), 0),
    [items],
  );

  const { paidAmount: paid, debtAmount, paymentStatus } = useMemo(
    () => calculateOrderDebt(totalAmount, paidAmount),
    [totalAmount, paidAmount],
  );

  const projectedCustomerDebt = useMemo(() => {
    if (!selectedCustomer) return 0;
    return calculateProjectedCustomerDebt(selectedCustomer.debtBalance || 0, debtAmount);
  }, [selectedCustomer, debtAmount]);

  const hasInvalidItem = items.some((item) => !item.resolved || item.resolving || Boolean(item.error));

  const translateValidationError = (err?: string) => {
    switch (err) {
      case 'Tổng tiền đơn hàng không hợp lệ':
        return tx(err, 'Invalid order total amount');
      case 'Số tiền khách trả không được nhỏ hơn 0':
        return tx(err, 'Paid amount cannot be negative');
      case 'Số tiền thanh toán ghi nhận vào đơn không được vượt quá tổng tiền đơn hàng':
        return tx(err, 'Paid amount cannot exceed order total');
      case 'Đơn hàng còn nợ bắt buộc phải chọn khách hàng cụ thể để ghi nhận công nợ':
        return tx(err, 'Orders with remaining debt require selecting a specific customer');
      default:
        return err || tx('Dữ liệu đơn hàng không hợp lệ', 'Invalid order data');
    }
  };

  const handleCheckout = async (event: React.FormEvent) => {
    event.preventDefault();
    setCheckoutError('');
    if (!orderCode.trim()) {
      setCheckoutError(tx('Vui lòng nhập mã đơn hàng', 'Please enter an order code'));
      return;
    }
    if (items.length === 0 || hasInvalidItem) {
      setCheckoutError(
        tx(
          'Có sản phẩm chưa được thiết lập giá hoặc đang chờ tính giá',
          'Some items have no price or are still calculating'
        )
      );
      return;
    }

    const validation = validateOrderCheckout(totalAmount, paid, selectedCustomer?.id);
    if (!validation.valid) {
      setCheckoutError(translateValidationError(validation.error));
      return;
    }

    setSubmitting(true);
    try {
      const result = await onCheckout({
        orderCode: orderCode.trim(),
        source,
        paidAmount: paid,
        note: note.trim(),
        customerId: selectedCustomer ? selectedCustomer.id : undefined,
      });
      setSuccessMessage(
        tx(
          `Đã tạo đơn ${result.orderCode} thành công`,
          `Order ${result.orderCode} created successfully`
        )
      );
      setOrderCode('');
      setPaidAmount('');
      setNote('');
      setSelectedCustomer(null);
      onClearCart();
    } catch (error) {
      setCheckoutError(
        error instanceof Error
          ? error.message
          : tx('Không thể tạo đơn hàng', 'Unable to create order')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[90] flex justify-end overflow-hidden">
          <motion.button
            type="button"
            aria-label={tx('Đóng giỏ hàng', 'Close cart')}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 cursor-default bg-slate-950/55 backdrop-blur-[1px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 260 }}
            className="relative z-10 flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-7">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-slate-950 p-2.5 text-white">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-black text-slate-950">{tx('Đơn hàng mới', 'New Order')}</h2>
                  <p className="text-xs text-slate-500">
                    {tx(
                      `${formatQuantity(totalQuantity, intlLocale)} sản phẩm · ${items.length} dòng`,
                      `${formatQuantity(totalQuantity, intlLocale)} items · ${items.length} lines`
                    )}
                  </p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title={tx('Đóng', 'Close')} aria-label={tx('Đóng', 'Close')}>
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body containing both item list and checkout form */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="space-y-4 px-5 py-5 sm:px-7">
              {successMessage && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" /> {successMessage}
                </div>
              )}
              {checkoutError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">{checkoutError}</div>
              )}

              {items.length === 0 ? (
                <div className="flex min-h-72 flex-col items-center justify-center text-center">
                  <ShoppingBag className="mb-3 h-12 w-12 stroke-1 text-slate-300" />
                  <p className="text-sm font-bold text-slate-700">
                    {tx('Chưa có sản phẩm trong đơn', 'No items in order')}
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-400">
                    {tx(
                      'Đóng giỏ hàng và chọn sản phẩm để bắt đầu tạo đơn.',
                      'Close the cart and select products to start creating an order.'
                    )}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {tx('Sản phẩm đã chọn', 'Selected items')}
                    </span>
                    <button type="button" onClick={onClearCart} className="text-xs font-bold text-red-600 hover:underline">
                      {tx('Xóa tất cả', 'Clear all')}
                    </button>
                  </div>

                  <div className="space-y-3">
                    {items.map((item) => {
                      const selectedUnit = item.units.find((unit) => unit.unitId === item.unitId);
                      const stockInSelectedUnit = selectedUnit && selectedUnit.conversionRate > 0
                        ? Number(item.quantityOnHand || 0) / Number(selectedUnit.conversionRate)
                        : Number(item.quantityOnHand || 0);
                      const allowsFraction = allowsFractionalQuantity(selectedUnit?.unitCode);
                      const stockLimit = allowsFraction
                        ? roundDown3(stockInSelectedUnit)
                        : Math.floor(stockInSelectedUnit);
                      const reachedStockLimit = parseQuantity(item.quantity) >= stockLimit;
                      return (
                        <article key={item.key} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                          <div className="flex items-start gap-3">
                            <div className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                              {item.imageUrl ? (
                                <img src={item.imageUrl} alt={item.productName} className="h-full w-full object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-xs font-bold text-slate-300">
                                  {tx('SP', 'IMG')}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3 className="truncate text-sm font-black text-slate-900">{item.productName}</h3>
                                  <p className="text-xs font-mono text-slate-400">{item.productCode}</p>
                                </div>
                                <button type="button" onClick={() => onRemoveItem(item.key)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title={tx('Xóa sản phẩm', 'Remove item')} aria-label={tx('Xóa sản phẩm', 'Remove item')}>
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>

                              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_150px]">
                                <label>
                                  <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                                    {tx('Đơn vị', 'Unit')}
                                  </span>
                                  <select value={item.unitId} onChange={(event) => onChangeUnit(item.key, Number(event.target.value))} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-slate-500">
                                    {item.units.map((unit) => <option key={unit.id} value={unit.unitId}>{unit.unitName}</option>)}
                                  </select>
                                </label>

                                <label>
                                  <span className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                                    {tx('Số lượng', 'Quantity')}
                                  </span>
                                  <div className="flex rounded-lg border border-slate-200 bg-white">
                                    <button type="button" onClick={() => onChangeQuantity(item.key, steppedQuantity(item.quantity, -1, allowsFraction))} className="px-2 text-slate-500 hover:bg-slate-100" aria-label={tx('Giảm số lượng', 'Decrease quantity')}><Minus className="h-3.5 w-3.5" /></button>
                                    <input value={item.quantity} onChange={(event) => onChangeQuantity(item.key, event.target.value)} inputMode={allowsFraction ? 'decimal' : 'numeric'} type="text" pattern={allowsFraction ? '\\d+(?:[.,]\\d{0,3})?' : '\\d+'} className="min-w-0 flex-1 bg-transparent px-1 py-2 text-center text-xs font-bold outline-none" />
                                    <button type="button" disabled={reachedStockLimit} onClick={() => onChangeQuantity(item.key, steppedQuantity(item.quantity, 1, allowsFraction))} className="px-2 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30" aria-label={tx('Tăng số lượng', 'Increase quantity')}><Plus className="h-3.5 w-3.5" /></button>
                                  </div>
                                </label>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                  <span className="font-bold text-slate-700">
                                    {item.resolving
                                      ? tx('Đang tính giá...', 'Calculating price...')
                                      : item.resolved
                                      ? `${formatVnd(item.resolved.unitPrice, intlLocale)} / ${item.resolved.unitName}`
                                      : tx('Chưa có giá', 'No price')}
                                  </span>
                                  <span className="ml-2 rounded-md bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700">
                                    {tx('Tồn:', 'Stock:')} {formatQuantity(stockInSelectedUnit, intlLocale)} {selectedUnit?.unitName || item.baseUnitName || ''}
                                  </span>
                                </div>
                                <strong className="text-sm text-emerald-700">= {formatVnd(item.resolved?.lineTotal || 0, intlLocale)}</strong>
                              </div>
                              {item.error && <p className="mt-2 text-xs font-semibold text-red-600">{item.error}</p>}
                              {item.stockWarning && <p className="mt-2 text-xs font-semibold text-amber-700">{item.stockWarning}</p>}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {items.length > 0 && (
              <form onSubmit={handleCheckout} className="space-y-4 border-t border-slate-200 bg-slate-50/90 px-5 py-5 pb-10 sm:px-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label>
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {tx('Mã đơn hàng', 'Order code')}
                    </span>
                    <input required maxLength={50} value={orderCode} onChange={(event) => setOrderCode(event.target.value)} placeholder={tx('Ví dụ: DH-001', 'e.g. ORD-001')} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-500" />
                  </label>
                  <div className="sm:col-span-2 space-y-2">
                    <CustomerSelect
                      value={selectedCustomer}
                      onChange={setSelectedCustomer}
                      requiredDebtWarning={debtAmount > 0 && !selectedCustomer}
                    />
                    {selectedCustomer && debtAmount > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3 text-xs space-y-1 text-amber-900">
                        <div className="flex items-center gap-1.5 font-bold text-amber-800">
                          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
                          <span>{tx('Cảnh báo công nợ phát sinh', 'New debt notice')}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-amber-800/80">
                          <span>{tx('Công nợ hiện tại:', 'Current debt:')}</span>
                          <span className="font-semibold">{formatVnd(selectedCustomer.debtBalance || 0, intlLocale)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-amber-800/80">
                          <span>{tx('Ghi nợ mới từ đơn này:', 'Debt from this order:')}</span>
                          <span className="font-semibold text-rose-600">+{formatVnd(debtAmount, intlLocale)}</span>
                        </div>
                        <div className="flex justify-between border-t border-amber-200/60 pt-1 text-xs font-bold text-amber-950">
                          <span>{tx('Dự kiến số dư nợ sau đơn:', 'Projected balance after order:')}</span>
                          <span className="font-black text-rose-700">{formatVnd(projectedCustomerDebt, intlLocale)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <label>
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {tx('Nguồn đơn', 'Order source')}
                    </span>
                    <select value={source} onChange={(event) => setSource(event.target.value as 'POS' | 'ONLINE')} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-500">
                      <option value="POS">{tx('Bán tại quầy', 'In-store (POS)')}</option>
                      <option value="ONLINE">{tx('Đơn trực tuyến', 'Online')}</option>
                    </select>
                  </label>
                  <label>
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {tx('Khách đã trả', 'Amount paid')}
                    </span>
                    <div className="relative">
                      <input value={formatMoneyInput(paidAmount, intlLocale)} onChange={(event) => setPaidAmount(event.target.value.replace(/\D/g, '').slice(0, 16))} inputMode="numeric" type="text" pattern="[\d.,]*" placeholder={tx(`Mặc định: ${formatVnd(totalAmount, intlLocale)}`, `Default: ${formatVnd(totalAmount, intlLocale)}`)} className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm font-semibold outline-none focus:border-slate-500" />
                      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-bold text-slate-400">₫</span>
                    </div>
                    {paidAmount && <span className="mt-1 block text-xs font-semibold text-slate-500">{formatMoneyInput(paidAmount, intlLocale)} ₫</span>}
                  </label>
                  <label className="sm:col-span-2">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {tx('Ghi chú', 'Note')}
                    </span>
                    <input maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} placeholder={tx('Ghi chú giao hàng hoặc thỏa thuận công nợ...', 'Delivery note or credit terms...')} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-500" />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>{tx('Số lượng sản phẩm', 'Total quantity')}</span>
                    <strong>
                      {tx(
                        `${formatQuantity(totalQuantity, intlLocale)} món`,
                        `${formatQuantity(totalQuantity, intlLocale)} items`
                      )}
                    </strong>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>{tx('Tổng tiền hàng', 'Subtotal')}</span>
                    <strong className="text-slate-800">{formatVnd(totalAmount, intlLocale)}</strong>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>{tx('Khách trả trước', 'Paid upfront')}</span>
                    <strong className="text-emerald-700">{formatVnd(paid, intlLocale)}</strong>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>{tx('Ghi nợ đơn này', 'Order debt')}</span>
                    <strong className={debtAmount > 0 ? 'text-amber-700 font-bold' : 'text-slate-700'}>
                      {formatVnd(debtAmount, intlLocale)}
                    </strong>
                  </div>
                  <div className="flex items-end justify-between border-t border-slate-100 pt-2.5">
                    <div>
                      <span className="block font-bold text-slate-800">
                        {tx('Tổng thanh toán', 'Total due')}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {paymentStatus === 'PAID'
                          ? tx('✓ Khách trả đủ', '✓ Paid in full')
                          : paymentStatus === 'PARTIALLY_PAID'
                          ? tx('⚠️ Trả một phần', '⚠️ Partially paid')
                          : tx('⚠️ Mua chịu toàn bộ', '⚠️ Full credit')}
                      </span>
                    </div>
                    <strong className="text-xl font-black text-emerald-700">{formatVnd(totalAmount, intlLocale)}</strong>
                  </div>
                </div>

                {/* QR Payment Preview Toggle & Box */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setShowQr(!showQr)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer"
                    >
                      <QrCode className="h-4 w-4 text-blue-600" />
                      <span>
                        {showQr
                          ? tx('Ẩn mã QR thanh toán', 'Hide payment QR')
                          : tx('Hiển thị mã QR thanh toán', 'Show payment QR')}
                      </span>
                    </button>
                    {showQr && (
                      <button
                        type="button"
                        onClick={async () => {
                          setDownloadingQr(true);
                          const amountForQr = paid > 0 ? paid : totalAmount;
                          const syntax = `DH ${orderCode.trim() || 'POS'}`;
                          const url = `https://img.vietqr.io/image/ICB-107882760609-compact2.png?amount=${amountForQr}&addInfo=${encodeURIComponent(syntax)}&accountName=NGUYEN%20LE%20HUY%20TAM`;
                          await downloadQrImage(url, `qr-don-hang-${orderCode.trim() || 'pos'}.png`);
                          setTimeout(() => setDownloadingQr(false), 1200);
                        }}
                        disabled={downloadingQr}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 transition cursor-pointer active:scale-95 disabled:opacity-50"
                      >
                        {downloadingQr ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5 text-amber-400" />}
                        <span>{downloadingQr ? tx('Đang tải...', 'Downloading...') : tx('Tải mã QR', 'Download QR')}</span>
                      </button>
                    )}
                  </div>

                  {showQr && (() => {
                    const amountForQr = paid > 0 ? paid : totalAmount;
                    const syntax = `DH ${orderCode.trim() || 'POS'}`;
                    const qrUrl = `https://img.vietqr.io/image/ICB-107882760609-compact2.png?amount=${amountForQr}&addInfo=${encodeURIComponent(syntax)}&accountName=NGUYEN%20LE%20HUY%20TAM`;

                    return (
                      <div className="rounded-2xl bg-slate-900 p-4 text-white shadow-lg space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                          <span className="text-xs font-bold text-slate-300 uppercase tracking-wide">
                            {tx('Quét mã QR để thanh toán', 'Scan QR to pay')}
                          </span>
                          <span className="text-xs font-black text-amber-400">{formatVnd(amountForQr, intlLocale)}</span>
                        </div>
                        <div className="flex flex-col sm:flex-row items-center gap-3">
                          <div className="bg-white p-2 rounded-xl shrink-0 shadow-inner">
                            <img
                              src={qrUrl}
                              alt={tx('Mã QR thanh toán đơn hàng', 'Order payment QR code')}
                              className="h-32 w-32 object-contain rounded-lg"
                              onError={(e) => {
                                const target = e.currentTarget as HTMLImageElement;
                                if (target.src !== '/images/qr-code.jpg') {
                                  target.src = '/images/qr-code.jpg';
                                }
                              }}
                            />
                          </div>
                          <div className="w-full space-y-1 text-xs text-slate-300">
                            <div className="flex justify-between border-b border-slate-800 pb-1">
                              <span>{tx('Ngân hàng:', 'Bank:')}</span>
                              <strong className="text-white">VietinBank</strong>
                            </div>
                            <div className="flex justify-between items-center border-b border-slate-800 pb-1">
                              <span>{tx('Số TK:', 'Account No.:')}</span>
                              <div className="flex items-center gap-1">
                                <strong className="font-mono text-white">107882760609</strong>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText('107882760609');
                                    setCopiedAcc(true);
                                    setTimeout(() => setCopiedAcc(false), 2000);
                                  }}
                                  aria-label={tx('Sao chép số tài khoản', 'Copy account number')}
                                  className="text-slate-400 hover:text-white p-0.5"
                                >
                                  {copiedAcc ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                </button>
                              </div>
                            </div>
                            <div className="flex justify-between border-b border-slate-800 pb-1">
                              <span>{tx('Chủ TK:', 'Account Holder:')}</span>
                              <strong className="text-white">NGUYEN LE HUY TAM</strong>
                            </div>
                            <div className="flex justify-between items-center">
                              <span>{tx('Nội dung:', 'Reference:')}</span>
                              <div className="flex items-center gap-1">
                                <span className="font-mono font-bold text-blue-300 bg-blue-900/50 px-1.5 py-0.5 rounded text-[11px]">
                                  {syntax}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(syntax);
                                    setCopiedSyntax(true);
                                    setTimeout(() => setCopiedSyntax(false), 2000);
                                  }}
                                  aria-label={tx('Sao chép nội dung chuyển khoản', 'Copy transfer reference')}
                                  className="text-slate-400 hover:text-white p-0.5"
                                >
                                  {copiedSyntax ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <button type="submit" disabled={submitting || hasInvalidItem} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3.5 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 shadow-sm transition-all active:scale-[0.99] cursor-pointer">
                  <ShoppingBag className="h-4 w-4" />
                  {submitting
                    ? tx('Đang tạo đơn...', 'Creating order...')
                    : tx(
                        `Xác nhận tạo đơn (${formatVnd(totalAmount, intlLocale)})`,
                        `Confirm order (${formatVnd(totalAmount, intlLocale)})`
                      )}
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>
            )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

function parseQuantity(value: string) {
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 1000) / 1000 : 0;
}

function steppedQuantity(value: string, direction: -1 | 1, allowsFraction: boolean) {
  const current = parseQuantity(value) || 1;
  if (!allowsFraction) return String(Math.max(1, Math.round(current) + direction));
  return String(Math.max(0.001, Math.round((current + direction) * 1000) / 1000));
}

function roundDown3(value: number) {
  return Math.floor(Math.max(0, value) * 1000 + Number.EPSILON) / 1000;
}

function allowsFractionalQuantity(unitCode?: string) {
  const code = (unitCode || '').trim().toUpperCase();
  return code === 'KG' || code === 'LIT';
}


function formatVnd(value: number, intlLocale: string) {
  return `${Number(value || 0).toLocaleString(intlLocale)} ₫`;
}

function formatMoneyInput(value: string, intlLocale: string) {
  if (!value) return '';
  const sep = intlLocale === 'en-US' ? ',' : '.';
  return value.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

function formatQuantity(value: number, intlLocale: string) {
  return Number(value || 0).toLocaleString(intlLocale, { maximumFractionDigits: 3 });
}
