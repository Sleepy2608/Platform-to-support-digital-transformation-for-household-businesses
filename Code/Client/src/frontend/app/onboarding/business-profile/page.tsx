'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, Controller, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2, User, Store, ChevronLeft, ChevronRight,
  Upload, X, AlertCircle, Loader2,
  MapPin, Phone, Mail, FileText, Briefcase, Image,
} from 'lucide-react';
import { useI18n } from '@/app/lib/i18n';
import {
  fetchProvinces, fetchDistricts, fetchWards,
  saveBusinessProfile, uploadStoreLogo, uploadStoreCoverImage,
  ProvinceDto, DistrictDto, WardDto, BusinessType,
} from '@/app/lib/business-profile';

// ─── Zod Schema Factory ───────────────────────────────────────────────────────

function createSchema(tx: (viText: string, enText: string) => string) {
  return z.object({
    businessInfo: z.object({
      businessName: z
        .string()
        .min(1, tx('Tên doanh nghiệp không được để trống', 'Business name is required'))
        .max(255, tx('Tên doanh nghiệp tối đa 255 ký tự', 'Business name must be 255 characters or less')),
      taxCode: z
        .string()
        .min(1, tx('Mã số thuế không được để trống', 'Tax ID is required'))
        .regex(/^\d{10}(\d{3})?$/, tx('Mã số thuế phải gồm 10 hoặc 13 chữ số', 'Tax ID must be 10 or 13 digits')),
      businessType: z
        .enum(['INDIVIDUAL', 'HOUSEHOLD', 'COOPERATIVE', 'SMALL_ENTERPRISE'])
        .or(z.literal(''))
        .refine((val) => val !== '', {
          message: tx('Vui lòng chọn loại hình kinh doanh', 'Please select a business type'),
        }),
      provinceCode: z.string().min(1, tx('Vui lòng chọn tỉnh/thành', 'Please select a province/city')),
      districtCode: z.string().min(1, tx('Vui lòng chọn quận/huyện', 'Please select a district')),
      wardCode: z.string().min(1, tx('Vui lòng chọn xã/phường', 'Please select a ward/commune')),
      detailAddress: z
        .string()
        .min(1, tx('Địa chỉ chi tiết không được để trống', 'Street address is required'))
        .max(500, tx('Địa chỉ chi tiết tối đa 500 ký tự', 'Street address must be 500 characters or less')),
    }),
    representative: z.object({
      fullName: z
        .string()
        .min(1, tx('Họ và tên người đại diện không được để trống', 'Representative full name is required'))
        .max(255, tx('Họ và tên tối đa 255 ký tự', 'Full name must be 255 characters or less')),
      phoneNumber: z
        .string()
        .min(1, tx('Số điện thoại không được để trống', 'Phone number is required'))
        .regex(/^0\d{9}$/, tx('Số điện thoại phải gồm 10 chữ số và bắt đầu bằng số 0', 'Phone number must be 10 digits starting with 0')),
      email: z
        .string()
        .min(1, tx('Email người đại diện không được để trống', 'Representative email is required'))
        .email(tx('Email không đúng định dạng (ví dụ: name@example.com)', 'Invalid email format (e.g. name@example.com)')),
    }),
    store: z.object({
      storeName: z
        .string()
        .min(1, tx('Tên cửa hàng không được để trống', 'Store name is required'))
        .max(255, tx('Tên cửa hàng tối đa 255 ký tự', 'Store name must be 255 characters or less')),
      logoUrl: z.string().optional(),
      coverImageUrl: z.string().optional(),
    }),
  });
}

type FormValues = z.infer<ReturnType<typeof createSchema>>;

// ─── Helper: Image Uploader Component ─────────────────────────────────────────

function ImageUploader({
  label,
  kind,
  value,
  onChange,
  aspect = 'square',
  hint,
}: {
  label: string;
  kind: 'logo' | 'cover';
  value?: string;
  onChange: (url: string) => void;
  aspect?: 'square' | 'wide';
  hint?: string;
}) {
  const { tx } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setError(tx('File vượt quá 5MB', 'File exceeds 5MB limit'));
      return;
    }
    setError('');
    setUploading(true);
    try {
      const url = kind === 'logo'
        ? await uploadStoreLogo(file)
        : await uploadStoreCoverImage(file);
      onChange(url);
    } catch {
      setError(tx('Upload thất bại. Vui lòng thử lại.', 'Upload failed. Please try again.'));
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const isWide = aspect === 'wide';

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-slate-700">{label}</label>
      <div
        className={`relative border-2 border-dashed rounded-xl overflow-hidden transition-all cursor-pointer group
          ${value ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-300 hover:border-emerald-400 bg-slate-50 hover:bg-emerald-50/20'}
          ${isWide ? 'h-32' : 'h-32 w-32'}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        {value ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt={label} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <span className="text-white text-xs font-medium">{tx('Thay đổi', 'Change')}</span>
            </div>
            <button
              type="button"
              aria-label={tx('Xóa ảnh', 'Remove image')}
              className="absolute top-1.5 right-1.5 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
              onClick={(e) => { e.stopPropagation(); onChange(''); }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400 group-hover:text-emerald-500 transition-colors">
            {uploading ? (
              <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
            ) : (
              <>
                <Upload className="w-6 h-6" />
                <span className="text-xs text-center px-2">
                  {hint || tx('Kéo thả hoặc click để chọn ảnh', 'Drag & drop or click to upload')}
                </span>
              </>
            )}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
    </div>
  );
}

// ─── Helper: Field Error ──────────────────────────────────────────────────────

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <motion.p
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-1 text-xs text-red-500 mt-1"
    >
      <AlertCircle className="w-3 h-3 flex-shrink-0" />
      {message}
    </motion.p>
  );
}

// ─── Helper: Section Header ───────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, subtitle, color = 'emerald' }: {
  icon: React.ElementType;
  title: string;
  subtitle: string;
  color?: string;
}) {
  const colorMap: Record<string, string> = {
    emerald: 'bg-emerald-100 text-emerald-600',
    blue: 'bg-blue-100 text-blue-600',
    violet: 'bg-violet-100 text-violet-600',
  };
  return (
    <div className="flex items-start gap-3 mb-6">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${colorMap[color]}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <h2 className="text-base font-bold text-slate-800">{title}</h2>
        <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function BusinessProfilePage() {
  const router = useRouter();
  const { tx } = useI18n();

  const schema = useMemo(() => createSchema(tx), [tx]);

  const businessTypeLabels: Record<BusinessType, string> = useMemo(
    () => ({
      INDIVIDUAL: tx('Cá nhân kinh doanh', 'Sole Proprietor'),
      HOUSEHOLD: tx('Hộ kinh doanh', 'Household Business'),
      COOPERATIVE: tx('Hợp tác xã', 'Cooperative'),
      SMALL_ENTERPRISE: tx('Doanh nghiệp nhỏ', 'Small Enterprise'),
    }),
    [tx]
  );

  const [provinces, setProvinces] = useState<ProvinceDto[]>([]);
  const [districts, setDistricts] = useState<DistrictDto[]>([]);
  const [wards, setWards] = useState<WardDto[]>([]);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingWards, setLoadingWards] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      businessInfo: {
        businessName: '',
        taxCode: '',
        businessType: '' as FormValues['businessInfo']['businessType'],
        provinceCode: '',
        districtCode: '',
        wardCode: '',
        detailAddress: '',
      },
      representative: {
        fullName: '',
        phoneNumber: '',
        email: '',
      },
      store: {
        storeName: '',
        logoUrl: '',
        coverImageUrl: '',
      },
    },
  });

  const selectedProvinceCode = watch('businessInfo.provinceCode');
  const selectedDistrictCode = watch('businessInfo.districtCode');

  // Load provinces on mount
  useEffect(() => {
    fetchProvinces().then(setProvinces).catch(() => {});
  }, []);

  // Load districts when province changes
  useEffect(() => {
    if (!selectedProvinceCode) {
      setDistricts([]);
      setWards([]);
      setValue('businessInfo.districtCode', '');
      setValue('businessInfo.wardCode', '');
      return;
    }
    setLoadingDistricts(true);
    fetchDistricts(selectedProvinceCode)
      .then((data) => {
        setDistricts(data);
        setValue('businessInfo.districtCode', '');
        setValue('businessInfo.wardCode', '');
        setWards([]);
      })
      .catch(() => {})
      .finally(() => setLoadingDistricts(false));
  }, [selectedProvinceCode, setValue]);

  // Load wards when district changes
  useEffect(() => {
    if (!selectedDistrictCode) {
      setWards([]);
      setValue('businessInfo.wardCode', '');
      return;
    }
    setLoadingWards(true);
    fetchWards(selectedDistrictCode)
      .then((data) => {
        setWards(data);
        setValue('businessInfo.wardCode', '');
      })
      .catch(() => {})
      .finally(() => setLoadingWards(false));
  }, [selectedDistrictCode, setValue]);

  const onSubmit = async (data: FormValues) => {
    setSubmitError('');
    setSubmitting(true);
    try {
      const response = await saveBusinessProfile(data as unknown as Parameters<typeof saveBusinessProfile>[0]);
      // Lưu businessId vào sessionStorage
      sessionStorage.setItem('businessId', String(response.id));
      sessionStorage.setItem('isRegisteringOnboarding', 'true');
      // Redirect theo nextStep từ BE
      if (response.nextStep === 'PACKAGE_SELECTION') {
        router.push('/onboarding/package-selection');
      }
    } catch (err: unknown) {
      // Xử lý field-level errors từ BE
      if (err && typeof err === 'object' && 'data' in err) {
        const fieldErrors = (err as { data: Record<string, string> }).data;
        Object.entries(fieldErrors).forEach(([field, message]) => {
          const parts = field.split('.');
          if (parts.length === 2) {
            const [section, key] = parts;
            setError(`${section}.${key}` as Parameters<typeof setError>[0], {
              type: 'server',
              message,
            });
          }
        });
      } else {
        const rawMsg =
          err instanceof Error
            ? err.message
            : tx('Có lỗi xảy ra, vui lòng thử lại.', 'An error occurred. Please try again.');
        const is403 = rawMsg.includes('403') || rawMsg.includes('Forbidden');
        setSubmitError(
          is403
            ? tx(
                'Phiên đăng nhập hết hạn hoặc bạn không có quyền thực hiện. Vui lòng đăng nhập lại!',
                'Your session has expired or you do not have permission. Please sign in again!'
              )
            : rawMsg
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ── Input class helpers ─────────────────────────────────────────────────────

  const inputCls = (hasError: boolean) =>
    `w-full px-3.5 py-2.5 rounded-xl border text-sm font-medium text-gray-900 placeholder:text-slate-400 bg-white transition-all outline-none cursor-text select-text
    ${hasError
      ? 'border-red-400 bg-red-50/50 focus:ring-2 focus:ring-red-200 focus:border-red-500 text-gray-900'
      : 'border-slate-200 bg-white focus:ring-2 focus:ring-emerald-200 focus:border-emerald-400 text-gray-900'
    }`;

  const selectCls = (hasError: boolean) =>
    `${inputCls(hasError)} appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-gray-900 bg-white select-none`;

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <>
      {/* Page title */}
      <div className="text-center mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 mb-2">
          {tx('Hồ sơ doanh nghiệp', 'Business Profile')}
        </h1>
        <p className="text-slate-500 text-sm max-w-md mx-auto">
          {tx(
            'Điền đầy đủ thông tin để hoàn tất đăng ký. Dữ liệu sẽ được xét duyệt bởi đội ngũ HBDT.',
            'Complete your business details to finish registration. Our HBDT team will review your profile.'
          )}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">

        {/* ── Section 1: Business Info ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7"
        >
          <SectionHeader
            icon={Building2}
            title={tx('Thông tin doanh nghiệp', 'Business Information')}
            subtitle={tx('Tên, mã số thuế, loại hình và địa chỉ kinh doanh', 'Name, tax ID, business type, and address')}
            color="emerald"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Business Name */}
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                <FileText className="inline w-3.5 h-3.5 mr-1 text-slate-400" />
                {tx('Tên doanh nghiệp', 'Business Name')} <span className="text-red-500">*</span>
              </label>
              <input
                {...register('businessInfo.businessName')}
                className={inputCls(!!errors.businessInfo?.businessName)}
                placeholder={tx('Hộ kinh doanh Nguyễn Văn A', 'John Doe Household Business')}
              />
              <FieldError message={errors.businessInfo?.businessName?.message} />
            </div>

            {/* Tax Code */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {tx('Mã số thuế', 'Tax ID')} <span className="text-red-500">*</span>
              </label>
              <input
                {...register('businessInfo.taxCode')}
                className={inputCls(!!errors.businessInfo?.taxCode)}
                placeholder="0123456789"
                maxLength={13}
              />
              <FieldError message={errors.businessInfo?.taxCode?.message} />
            </div>

            {/* Business Type */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                <Briefcase className="inline w-3.5 h-3.5 mr-1 text-slate-400" />
                {tx('Loại hình kinh doanh', 'Business Type')} <span className="text-red-500">*</span>
              </label>
              <select
                {...register('businessInfo.businessType')}
                className={selectCls(!!errors.businessInfo?.businessType)}
              >
                <option value="" className="text-gray-500 bg-white">
                  {tx('-- Chọn loại hình --', '-- Select business type --')}
                </option>
                {(Object.keys(businessTypeLabels) as BusinessType[]).map((key) => (
                  <option key={key} value={key} className="text-gray-900 bg-white">
                    {businessTypeLabels[key]}
                  </option>
                ))}
              </select>
              <FieldError message={errors.businessInfo?.businessType?.message} />
            </div>

            {/* Province */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                <MapPin className="inline w-3.5 h-3.5 mr-1 text-slate-400" />
                {tx('Tỉnh / Thành phố', 'Province / City')} <span className="text-red-500">*</span>
              </label>
              <select
                {...register('businessInfo.provinceCode')}
                className={selectCls(!!errors.businessInfo?.provinceCode)}
              >
                <option value="" className="text-gray-500 bg-white">
                  {tx('-- Chọn tỉnh/thành --', '-- Select province/city --')}
                </option>
                {provinces.map((p) => (
                  <option key={p.code} value={p.code} className="text-gray-900 bg-white">{p.nameWithType || p.name}</option>
                ))}
              </select>
              <FieldError message={errors.businessInfo?.provinceCode?.message} />
            </div>

            {/* District */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {tx('Quận / Huyện', 'District')} <span className="text-red-500">*</span>
              </label>
              <select
                {...register('businessInfo.districtCode')}
                className={selectCls(!!errors.businessInfo?.districtCode)}
                disabled={!selectedProvinceCode || loadingDistricts}
              >
                <option value="" className="text-gray-500 bg-white">
                  {loadingDistricts
                    ? tx('Đang tải...', 'Loading...')
                    : tx('-- Chọn quận/huyện --', '-- Select district --')}
                </option>
                {districts.map((d) => (
                  <option key={d.code} value={d.code} className="text-gray-900 bg-white">{d.nameWithType || d.name}</option>
                ))}
              </select>
              <FieldError message={errors.businessInfo?.districtCode?.message} />
            </div>

            {/* Ward */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {tx('Xã / Phường / Thị trấn', 'Ward / Commune')} <span className="text-red-500">*</span>
              </label>
              <select
                {...register('businessInfo.wardCode')}
                className={selectCls(!!errors.businessInfo?.wardCode)}
                disabled={!selectedDistrictCode || loadingWards}
              >
                <option value="" className="text-gray-500 bg-white">
                  {loadingWards
                    ? tx('Đang tải...', 'Loading...')
                    : tx('-- Chọn xã/phường --', '-- Select ward/commune --')}
                </option>
                {wards.map((w) => (
                  <option key={w.code} value={w.code} className="text-gray-900 bg-white">{w.nameWithType || w.name}</option>
                ))}
              </select>
              <FieldError message={errors.businessInfo?.wardCode?.message} />
            </div>

            {/* Detail Address */}
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {tx('Địa chỉ chi tiết', 'Street Address')} <span className="text-red-500">*</span>
              </label>
              <input
                {...register('businessInfo.detailAddress')}
                className={inputCls(!!errors.businessInfo?.detailAddress)}
                placeholder={tx('Số nhà, tên đường, khu phố...', 'House number, street, neighborhood...')}
              />
              <FieldError message={errors.businessInfo?.detailAddress?.message} />
            </div>
          </div>
        </motion.div>

        {/* ── Section 2: Representative Info ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7"
        >
          <SectionHeader
            icon={User}
            title={tx('Thông tin người đại diện', 'Legal Representative')}
            subtitle={tx(
              'Người có thẩm quyền đại diện pháp lý cho doanh nghiệp',
              'Person legally authorized to represent the business'
            )}
            color="blue"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div className="sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {tx('Họ và tên', 'Full Name')} <span className="text-red-500">*</span>
              </label>
              <input
                {...register('representative.fullName')}
                className={inputCls(!!errors.representative?.fullName)}
                placeholder={tx('Nguyễn Văn A', 'John Doe')}
              />
              <FieldError message={errors.representative?.fullName?.message} />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                <Phone className="inline w-3.5 h-3.5 mr-1 text-slate-400" />
                {tx('Số điện thoại', 'Phone Number')} <span className="text-red-500">*</span>
              </label>
              <input
                {...register('representative.phoneNumber')}
                className={inputCls(!!errors.representative?.phoneNumber)}
                placeholder="0901234567"
                maxLength={10}
                type="tel"
              />
              <FieldError message={errors.representative?.phoneNumber?.message} />
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                <Mail className="inline w-3.5 h-3.5 mr-1 text-slate-400" />
                Email <span className="text-red-500">*</span>
              </label>
              <input
                {...register('representative.email')}
                className={inputCls(!!errors.representative?.email)}
                placeholder="nguyen@example.com"
                type="email"
              />
              <FieldError message={errors.representative?.email?.message} />
            </div>
          </div>
        </motion.div>

        {/* ── Section 3: Store Info ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7"
        >
          <SectionHeader
            icon={Store}
            title={tx('Thông tin cửa hàng', 'Store Information')}
            subtitle={tx('Tên và hình ảnh thương hiệu của cửa hàng', 'Store name and branding assets')}
            color="violet"
          />

          {/* Store Name */}
          <div className="mb-6">
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {tx('Tên cửa hàng', 'Store Name')} <span className="text-red-500">*</span>
            </label>
            <input
              {...register('store.storeName')}
              className={inputCls(!!errors.store?.storeName)}
              placeholder={tx('Cửa hàng Nguyễn Văn A', "John's Store")}
            />
            <FieldError message={errors.store?.storeName?.message} />
          </div>

          {/* Images */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* Logo */}
            <Controller
              name="store.logoUrl"
              control={control}
              render={({ field }) => (
                <ImageUploader
                  label={tx('Logo cửa hàng', 'Store Logo')}
                  kind="logo"
                  value={field.value}
                  onChange={field.onChange}
                  aspect="square"
                  hint={tx('PNG/JPG/WEBP, tối đa 5MB', 'PNG/JPG/WEBP, max 5MB')}
                />
              )}
            />

            {/* Cover Image */}
            <Controller
              name="store.coverImageUrl"
              control={control}
              render={({ field }) => (
                <ImageUploader
                  label={tx('Ảnh bìa cửa hàng', 'Store Cover Image')}
                  kind="cover"
                  value={field.value}
                  onChange={field.onChange}
                  aspect="wide"
                  hint={tx('Ảnh ngang 16:9, tối đa 5MB', '16:9 landscape, max 5MB')}
                />
              )}
            />
          </div>

          <p className="text-xs text-slate-400 mt-4 flex items-center gap-1">
            <Image className="w-3.5 h-3.5" />
            {tx(
              'Ảnh được upload ngay khi chọn file. Bạn có thể bỏ qua và cập nhật sau.',
              'Images upload immediately when selected. You can skip and update them later.'
            )}
          </p>
        </motion.div>

        {/* ── Submit Error ── */}
        <AnimatePresence>
          {submitError && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-3 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              {submitError}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Navigation Buttons ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex items-center justify-between gap-4 pt-2 pb-8"
        >
          {/* Back button */}
          <button
            type="button"
            onClick={() => router.push('/register')}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 hover:border-slate-300 transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
            {tx('Quay lại', 'Back')}
          </button>

          {/* Submit button */}
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-8 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-sm font-semibold shadow-md hover:shadow-lg hover:from-emerald-600 hover:to-teal-700 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {tx('Đang lưu...', 'Saving...')}
              </>
            ) : (
              <>
                {tx('Lưu & Tiếp tục', 'Save & Continue')}
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </motion.div>
      </form>
    </>
  );
}
