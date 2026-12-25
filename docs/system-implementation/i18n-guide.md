# Hướng dẫn Triển khai & Sử dụng Đa ngôn ngữ (i18n `VI | EN`)

| Thông tin | Nội dung |
|---|---|
| **Dự án** | Nền tảng Hỗ trợ Chuyển đổi Số cho Hộ Kinh doanh (HBDT Platform) |
| **Tính năng** | Chuyển đổi ngôn ngữ giao diện Tiếng Việt / Tiếng Anh (`VI \| EN`) |
| **Phiên bản** | `1.1.0` |
| **Ngày cập nhật** | 21/12/2026 |
| **Phạm vi** | Frontend Next.js 16 (`Code/Client/src/frontend`) |

---

## 1. Vấn đề thực tế cần giải quyết (Problem Statement)

Toàn bộ giao diện Frontend của nền tảng HBDT trước phiên bản `1.1.0` được hard-code bằng tiếng Việt (menu điều hướng, biểu mẫu, cảnh báo, thông báo lỗi, định dạng ngày/tiền tệ và hóa đơn PDF). Điều này gây trở ngại khi:
- Giới thiệu, demo hoặc triển khai nền tảng cho đối tác, giảng viên quốc tế hoặc người dùng sử dụng tiếng Anh.
- Mở rộng nền tảng cho các hộ kinh doanh, nhân viên hoặc quản trị viên cần thao tác trên giao diện tiếng Anh.

---

## 2. Giải pháp đề xuất (Proposed Feature)

Xây dựng hệ thống **i18n nhẹ, không phụ thuộc thư viện ngoài và không làm thay đổi cấu trúc URL** cho toàn bộ ứng dụng Next.js:
- Cung cấp nút chuyển đổi nhanh **`VI | EN`** (`LanguageToggle`) cố định trên thanh điều hướng trang chủ (`Navbar`), các trang xác thực (`/login`, `/register`, `/forgot-password`, `/verify-email`, `/admin/login`) và Onboarding.
- Bên trong 4 cổng làm việc (**Owner, Employee, Manager, Admin**), chuyển đổi ngôn ngữ được gom gọn vào tab/trang **Cài đặt hiển thị** (`WorkspaceSettingsView`) kèm khu vực Giao diện (`Light / Dark Mode` sẵn sàng mở rộng về sau), giữ sidebar/header gọn gàng.
- Lưu lựa chọn ngôn ngữ vào `localStorage` (`hbdt-locale`), đồng bộ tức thời giữa các tab trình duyệt, tự động cập nhật `<html lang="vi|en">` và tiêu đề tab trình duyệt (`document.title`).
- Chuyển đổi đầy đủ 100% giao diện: **58 trang (`page.tsx`)**, **6 layout**, **3 trang hệ thống** (`error`, `not-found`, `loading`), **~40 shared components**, tài liệu pháp lý/Thông tư 88, các ViewModel kiểm tra dữ liệu và xuất hóa đơn PDF (`sales-invoice-pdf.ts`).
- Tự động chuyển định dạng số, ngày giờ (`vi-VN` ↔ `en-US`) và giữ định dạng tiền tệ đồng nhất hậu tố `đ` (`0đ`, `199,000đ`).

---

## 3. Đối tượng thụ hưởng chính (Target Users)

| Vai trò | Vị trí chuyển đổi ngôn ngữ `VI \| EN` | Phạm vi áp dụng |
|---|---|---|
| **Chủ hộ kinh doanh (`Owner`)** | Mục **Cài đặt hiển thị** trên sidebar (`app/owner/layout.tsx` → `/owner/account#settings`) | 21 trang quản trị cửa hàng, POS, kho, sổ sách TT88, báo cáo, nhân viên, gói thuê bao |
| **Nhân viên bán hàng (`Employee`)** | Mục **Cài đặt hiển thị** trên sidebar (`app/employee/layout.tsx` → `/employee/account#settings`) | 10 trang bán hàng POS, Fast Sales, đơn hàng, tồn kho, khách hàng, tài khoản |
| **Quản lý cửa hàng / Nền tảng (`Manager`)** | Nút **Cài đặt** trên header → trang `/manager/settings` | 7 trang giám sát hộ kinh doanh, phân tích nền tảng, mã giảm giá, hỗ trợ, hóa đơn dịch vụ, cài đặt |
| **Quản trị viên hệ thống (`Admin`)** | Mục **Cài đặt** trên sidebar tối (`app/admin/layout.tsx` → `/admin/settings`) & `/admin/login` | 14 trang quản trị tổng quan, tài khoản, gói cước, tính năng, mẫu báo cáo, seed data, cài đặt |
| **Khách truy cập / Onboarding** | `Navbar` (desktop & mobile), góc trên bên phải các trang Auth & `onboarding/layout.tsx` | Trang chủ, Đăng nhập, Đăng ký, Quên mật khẩu, Xác thực OTP, Onboarding, 404/Error |

---

## 4. Tiêu chí nghiệm thu (Acceptance Criteria)

- [x] **Điều kiện 1:** Chuyển đổi mượt mà giữa hai ngôn ngữ **`VI | EN`** trên mọi trang và mọi vai trò mà không cần tải lại trang.
- [x] **Điều kiện 2:** Giữ nguyên ngôn ngữ đã chọn sau khi tải lại trang (`F5`) và đồng bộ khi mở nhiều tab cùng lúc.
- [x] **Điều kiện 3:** Không còn định dạng ngày/số hard-code `'vi-VN'` trong các file `.tsx`, không vỡ bố cục giao diện trên Desktop & Mobile.
- [x] **Điều kiện 4:** Đảm bảo tương thích ngược toàn bộ payload API gửi backend (giữ nguyên enum, JSON key sổ sách Thông tư 88 và toàn bộ unit test hiện có).
- [x] **Điều kiện 5:** Có bộ kiểm thử tự động & regression guard (`npm test`, `npm run build` pass 100%).

---

## 5. Kiến trúc kỹ thuật & Hướng dẫn cho Lập trình viên

### 5.1 Cấu trúc thư mục
```text
Code/Client/src/frontend/app/
├── components/
│   ├── LanguageToggle.tsx          # Component nút chuyển đổi VI | EN (light/dark, sm/md)
│   └── WorkspaceSettingsView.tsx   # Màn hình Cài đặt hiển thị dùng chung (Ngôn ngữ + Giao diện/Dark Mode)
├── admin/settings/page.tsx         # Trang Cài đặt hiển thị cho Admin
├── manager/settings/page.tsx       # Trang Cài đặt hiển thị cho Manager
└── lib/i18n/
    ├── types.ts                    # Locale ('vi' | 'en'), hằng số storage key
    ├── core.ts                     # translate(), interpolate(), formatters, parity report
    ├── systemLabels.ts             # Chuẩn hóa nhãn hệ thống (gói, thuế, tính năng, TT88) giữ nguyên dữ liệu user
    ├── I18nContext.tsx             # I18nProvider (useSyncExternalStore) & hook useI18n()
    ├── index.ts                    # Barrel export
    └── dictionaries/
        ├── common.ts               # Từ điển dùng chung cho Navbar & toàn bộ role layout
        └── index.ts                # Tổng hợp từ điển & type TranslationKey
```

### 5.2 Cách sử dụng trong React Component
```tsx
'use client';
import { useI18n } from '@/app/lib/i18n';

export function ExampleComponent() {
  const { locale, intlLocale, t, tx, formatCurrency, formatDate } = useI18n();

  return (
    <div>
      <h1>{t('navbar.features')}</h1>
      <p>{tx('Nội dung tiếng Việt', 'English content')}</p>
      <span>{formatCurrency(199000)}</span>
      <span>{formatDate(new Date())}</span>
    </div>
  );
}
```

### 5.3 Cách sử dụng trong hàm tiện ích / ViewModel thuần TypeScript
- Với các hàm thuần được unit test bằng Node (`app/lib/*ViewModel.ts`, `legal-content.ts`), luôn nhận tham số tùy chọn cuối cùng `locale: Locale = 'vi'` để giữ tương thích ngược 100%.
- Với các helper chỉ chạy phía client (`apiClient.ts`, `qrDownload.ts`, `sales-invoice-pdf.ts`) hoặc fallback lỗi trong `useEffect`/`useCallback`, dùng `getStoredLocale()` từ `@/app/lib/i18n` để tránh kích hoạt lại API fetch khi người dùng đổi ngôn ngữ.

### 5.4 Kiểm thử i18n
```bash
cd Code/Client/src/frontend
npm run test:i18n   # Chạy riêng bộ test i18n & static regression guard
npm test            # Chạy toàn bộ 114 unit test
npm run build       # Kiểm tra build production toàn bộ 58 route
```
