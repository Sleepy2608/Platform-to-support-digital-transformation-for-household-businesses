# ⚛️ FRONTEND ARCHITECTURE & DIRECTORY MAP (Next.js)

**Root path:** `Code/Client/src/frontend/app`

---

## 1. Cấu trúc Routing (Next.js 16 App Router)

### 1.1. Khu vực Công khai & Xác thực (Public & Auth)
- `/` (`app/page.tsx`): Landing page giới thiệu nền tảng HBDT, bảng giá gói cước và cam kết tuân thủ Thông tư 88.
- `/login` (`app/login/page.tsx`): Đăng nhập bằng tài khoản/mật khẩu, tự động điều hướng theo Role.
- `/register` (`app/register/page.tsx`): Đăng ký tài khoản chủ hộ kinh doanh mới.
- `/verify-email` (`app/verify-email/page.tsx`): Xác thực OTP qua email.
- `/forgot-password` (`app/forgot-password/page.tsx`): Quên mật khẩu & cấp lại qua OTP.
- `/onboarding/business-profile`: Điền thông tin hộ kinh doanh lần đầu.
- `/onboarding/package-selection`: Chọn gói dịch vụ ban đầu (kèm modal thanh toán QR SePay).

### 1.2. Phân hệ Chủ hộ kinh doanh (Owner Area - `/owner`)
- `/owner`: Tổng quan bảng điều khiển (Dashboard).
- `/owner/account`: Quản lý tài khoản, thông tin hộ kinh doanh.
- `/owner/account/subscription`: Chi tiết gói dịch vụ đang dùng và thời hạn hết hạn.
- `/owner/account/change-plan`: Nâng cấp / Thay đổi gói dịch vụ (kèm thanh toán).
- `/owner/fast-sales`: Bán hàng nhanh tại quầy (POS) với giao diện tối ưu tốc độ.
- `/owner/orders/new`: Lập đơn bán hàng đầy đủ chi tiết.
- `/owner/orders/history`: Lịch sử đơn hàng, chi tiết đơn, in hóa đơn.
- `/owner/products`: Danh mục sản phẩm, biến thể đơn vị và giá bán.
- `/owner/products/stock-import`: Quản lý phiếu nhập kho và nhập hàng từ file Excel.
- `/owner/inventory`: Xem tồn kho theo thời gian thực và điều chỉnh kho.
- `/owner/inventory-alerts`: Cảnh báo các mặt hàng chạm ngưỡng tồn kho tối thiểu.
- `/owner/customers`: Danh sách khách hàng và quản lý công nợ.
- `/owner/employees`: Quản lý nhân viên của cửa hàng, tạo tài khoản và phân quyền.
- `/owner/revenue`: Báo cáo doanh thu bán hàng theo Thông tư 88.
- `/owner/reports`: Tổng hợp báo cáo tài chính và sổ sách kế toán.
- `/owner/feedback`: Gửi ý kiến phản hồi về hệ thống.

### 1.3. Phân hệ Nhân viên (Employee Area - `/employee`)
- `/employee/fast-sales`: Bán hàng nhanh (POS).
- `/employee/orders/new`: Tạo đơn bán hàng.
- `/employee/orders/history`: Xem đơn hàng trong ca.
- `/employee/inventory`: Xem tồn kho thực tế.
- `/employee/inventory-alerts`: Cảnh báo thiếu hàng.
- `/employee/customers`: Tra cứu thông tin khách hàng.
- `/employee/revenue`: Thống kê doanh thu theo ca.

### 1.4. Phân hệ Quản lý & Quản trị (Manager & Admin)
- `/manager/invoices`: Danh sách hóa đơn dịch vụ hệ thống.
- `/manager/coupons`: Quản lý danh sách và tra cứu mã ưu đãi dịch vụ của hộ kinh doanh.
- `/manager/analytics`: Phân tích số liệu hộ kinh doanh.
- `/manager/feedback`: Tiếp nhận góp ý của người dùng.
- `/admin/login`: Cổng đăng nhập quản trị hệ thống (`app/admin/login/page.tsx`), phân biệt hoàn toàn với đăng nhập hộ kinh doanh bằng hình nền an ninh mạng số (`images/admin-bg.jpg`), biểu tượng `ShieldCheck` và nhãn định danh `[ADMIN PORTAL]`.
- `/admin/accounts`: Quản lý tài khoản toàn hệ thống.
- `/admin/subscription-plans`: Cấu hình danh mục gói dịch vụ SaaS (giá, tính năng).
- `/admin/coupons`: Quản trị toàn diện chương trình mã giảm giá (tạo mã, cấu hình % giảm giá, số lượt dùng tối đa, thời hạn hiệu lực).
- `/admin/features`: Cấu hình danh mục tính năng (`FeatureGate`).
- `/admin/report-templates`: Thiết kế và kích hoạt mẫu báo cáo thuế theo quy định nhà nước.
- `/admin/analytics`: Phân tích tăng trưởng và hiệu năng toàn sàn.
- `/admin/seed`: Quản lý công cụ seed dữ liệu thử nghiệm.

### 1.5. Khả năng Phục hồi Giao diện & PWA (Resiliency & App Manifest)
- `app/not-found.tsx`: Custom 404 Resiliency hiển thị giao diện Dark-Tech, cảnh báo trang không tồn tại kèm nút "Quay lại trang trước" và nút "Về trang chủ".
- `app/error.tsx`: Global Client Error Boundary bảo vệ ứng dụng khỏi crash trắng màn hình, bắt ngoại lệ kèm `error.digest`, nút "Thử lại" (`reset()`) và điều hướng an toàn.
- `app/loading.tsx`: Global Loading Suspense Skeleton đồng bộ phong cách Dark-Tech cho Next.js 16 App Router.
- `app/manifest.ts`: Progressive Web App (PWA) Web App Manifest hỗ trợ cài đặt ứng dụng POS trực tiếp từ trình duyệt trên Desktop/Tablet/Mobile (`name: "HBDT POS - Nền tảng Chuyển đổi số Hộ Kinh doanh"`, `display: "standalone"`, `start_url: "/"`).

---

## 2. Thư viện Component & ViewModel dùng chung (`components/` & `lib/`)

- `components/payment/PaymentQrModal.tsx`: Modal quét mã QR chuyển khoản ngân hàng (SePay / VietQR):
  * **2 chế độ xem QR:** Chuyển đổi giữa Mã QR gốc chính chủ VietinBank (`/images/qr-code.jpg`) và Mã VietQR động tự động điền tiền (`img.vietqr.io`).
  * **Polling đa tầng:** Tự động lắng nghe biến động số dư qua `GET /api/owner/subscriptions/current` với cờ `{ skipCache: true }` mỗi 3 giây, giải mã dữ liệu an toàn (`res` / `res.data`).
  * **Nút chủ động kiểm tra:** Nút "Kiểm tra giao dịch / Xác nhận" gửi request kiểm tra biến động số dư tức thì.
  * **Timeout & Tự phục hồi:** Giới hạn 10 phút kèm hướng dẫn đối soát; tự động lưu cờ `onboardingCompleted` khi thanh toán thành công trong luồng đăng ký.
  * **Hệ thống Coupon & Bypass Key:** Hỗ trợ nhập và xác thực mã ưu đãi giảm giá (kết nối trực tiếp `/api/coupons/apply`) hoặc mã kích hoạt Bypass Key 100%.
- `components/payment/CustomerDebtCard.tsx`: Thẻ hiển thị công nợ khách hàng và lịch sử thanh toán.
- `components/fast-sales/FastSalesView.tsx`: Giao diện POS bán hàng nhanh.
- `components/Footer.tsx`: Brand Footer Dark-Tech chuẩn hóa layout 3 cột:
  * **Cột 1 (Thương hiệu & Công nghệ):** Logo HBDT, sứ mệnh chuyển đổi số, live status indicator nhấp nháy xanh "Hệ thống vận hành 100%".
  * **Cột 2 (Điều hướng nhanh & Pháp lý):** Liên kết nhanh đến các phân hệ, nút mở `PolicyModal` xem Điều khoản & Chính sách bảo mật.
  * **Cột 3 (Đội ngũ phát triển):** Avatar tròn 6 thành viên nhóm sáng lập kèm tooltip thông tin họ tên & MSSV.
- `components/BackToTop.tsx`: Nút bấm floating hỗ trợ cuộn nhanh về đầu trang với hiệu ứng chuyển động mượt mà.
- `lib/apiClient.ts`: Client HTTP trung tâm quản lý tự động làm mới JWT token, đồng bộ tab (`BroadcastChannel`), cache GET (bỏ qua khi dùng `skipCache: true`) và xử lý lỗi 401/403.
- `lib/useEntitlement.ts` & `FeatureGate.tsx`: Hook và wrapper kiểm tra quyền truy cập tính năng theo gói cước hiện tại.

---

## 3. Hệ thống Nhận diện Thương hiệu & Favicon (Next.js 16 App Router)

- `app/icon.png`: Master 512x512 app icon nền trong suốt, khử viền mờ (anti-aliasing & de-fringed).
- `app/favicon.ico` & `public/favicon.ico`: Tệp icon đa kích cỡ (16, 32, 48, 64) tương thích toàn diện desktop.
- `app/apple-icon.png` & `public/apple-icon.png`: Icon kích thước 180x180 chuẩn Apple Touch Icon cho iOS/macOS.
- `public/images/logo-icon.png`: Asset dùng chung cho Header, Sidebar và các cổng đăng nhập.
- `public/images/admin-bg.jpg`: Hình nền chuyên biệt cho cổng Admin Login.
- `app/layout.tsx`: Cấu hình SEO Metadata tự động nạp tiêu đề thương hiệu `HBDT.DIGITAL`, mô tả giải pháp và các route icon chuẩn W3C.
- **Dọn dẹp mã nguồn:** Đã gỡ bỏ toàn bộ 5 tệp SVG boilerplate mặc định của Vercel (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`).

---

## 4. Môi trường & Triển khai Container

- `.env.example`: Mẫu cấu hình biến môi trường chuẩn cho frontend (`NEXT_PUBLIC_API_URL=http://localhost:8080`).
- `Dockerfile` & `.dockerignore`: Container hóa độc lập phân hệ frontend Next.js 16 với multi-stage build, phục vụ triển khai production và Docker Compose.
