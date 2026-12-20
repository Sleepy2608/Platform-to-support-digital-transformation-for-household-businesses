<!--
  Tiêu đề PR hỗ trợ 2 định dạng:
  - [TYPE] <mô tả ngắn>           -> Ví dụ: [FEAT] Tích hợp cổng thanh toán SePay
  - type(scope): <mô tả ngắn>     -> Ví dụ: feat(payment): tích hợp webhook SePay và VietQR

  Scope phổ biến: auth, payment, sepay, inventory, order, accounting, tax, customer, admin, ai, ui, seed
-->

## Tóm tắt thay đổi
<!-- Mô tả ngắn gọn những gì được thêm, sửa hoặc xóa trong PR này -->

## Loại thay đổi
- [ ] `[FEAT]` / `feat(scope)`: Tính năng mới
- [ ] `[FIX]` / `fix(scope)`: Sửa lỗi
- [ ] `[UI]` / `ui(scope)`: Chỉnh giao diện (CSS/Tailwind/layout)
- [ ] `[DOCS]` / `docs(scope)`: Cập nhật tài liệu
- [ ] `[TEST]` / `test(scope)`: Thêm hoặc sửa test
- [ ] `[REFACTOR]` / `refactor(scope)`: Tái cấu trúc mã nguồn không đổi hành vi
- [ ] `[CHORE]` / `chore(scope)`: Cấu hình, dependencies hoặc seed
- [ ] `[GRAPH]` / `[DIAGRAM]` / `graph(scope)` / `diagram(scope)`: Cập nhật đồ thị tri thức hoặc sơ đồ hệ thống (Graphify / Archify / Mermaid)

## Phân hệ bị ảnh hưởng
- [ ] Backend: Spring Boot 3.3 / Java 21 (`Code/Server`)
- [ ] Frontend: Next.js 16 / TypeScript / Tailwind CSS (`Code/Client/src/frontend`)
- [ ] AI Microservice: Python FastAPI (`Code/AI`)
- [ ] Cơ sở dữ liệu: MySQL schema / migrations / seed
- [ ] Cổng thanh toán: SePay webhook / VietQR / Bypass Key
- [ ] Kế toán: Sổ Thông tư 88/2021/TT-BTC (S1, S2, S4)

## Liên kết issue
<!-- Ví dụ: Closes #123, Fixes #45, Ref: HBDT-95 -->
- Issue:

## Kiểm thử và ảnh minh họa
- Kịch bản đã test:
- Ảnh minh họa (nếu có):

## Checklist trước khi merge
- [ ] Đã tuân thủ quy chuẩn trong [CONTRIBUTING.md](CONTRIBUTING.md).
- [ ] Đã cập nhật từ nhánh đích (`develop` hoặc `main`).
- [ ] Tiêu đề PR đúng định dạng `[TYPE] <mô tả>` hoặc `type(scope): <mô tả>`.
- [ ] Backend biên dịch và pass test (`.\mvnw test -Dtest="!AiServiceTest"`).
- [ ] Frontend pass type check và test (`npx tsc --noEmit` và `npm test`).
- [ ] Không commit file nhạy cảm (`.env`, `.env.jira`, mật khẩu DB thật, API key).
- [ ] Không commit file rác (`target/`, `.next/`, `node_modules/`, cache tạm).
- [ ] Đã gán ít nhất 1 reviewer.
