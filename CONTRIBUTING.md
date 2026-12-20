# Hướng dẫn đóng góp mã nguồn

Tài liệu quy định cách làm việc với Git, đặt tên commit, phân nhánh và kiểm thử trong dự án HBDT Platform (Java 21 / Spring Boot 3.3, TypeScript / React 19 / Next.js 16, Python 3.12 / FastAPI).

## 1. Chiến lược phân nhánh

Dự án dùng Git Feature Branch Workflow xoay quanh nhánh `develop`:

```text
main        ---------------------------------------------● (v1.0 Release)
                                                         ▲
                                                         │ (Merge PR)
develop     ------●---------------●----------------------●------ (Active Dev)
                  │               ▲                      ▲
                  │ (Checkout)    │ (PR)                 │ (PR)
feature/...       └───────────────┘                      │
fix/...           └──────────────────────────────────────┘
```

### Nhánh chính

- `main`: lưu bản ổn định, chỉ nhận code qua Pull Request từ `develop` (hoặc bản vá/tài liệu đã kiểm tra).
- `develop`: nhánh tích hợp chính cho tính năng mới, sửa lỗi và tài liệu.

### Quy ước đặt tên nhánh

Tạo nhánh mới từ `develop` theo tiền tố công việc:

| Tiền tố | Mục đích | Ví dụ |
| :--- | :--- | :--- |
| `feature/` hoặc `feat/` | Tính năng mới | `feat/sepay`, `feature/AI_Service`, `feature/HBDT-113-RBAC` |
| `fix/` | Sửa lỗi | `fix/refresh-jwt-token`, `fix/backend-database-integration` |
| `ui/` hoặc `UI/` | Chỉnh giao diện | `ui/payment`, `UI/adjust-manager-ui` |
| `docs/` | Tài liệu | `docs/add-compliance`, `docs/add-installation-and-user-guide` |
| `refactor/` | Tái cấu trúc mã nguồn | `Refactor/edit-project-info` |

```bash
git checkout develop
git pull origin develop
git checkout -b feature/ten-tinh-nang
```

## 2. Quy ước commit

Mỗi commit tuân theo một trong hai dạng sau:

```text
[TYPE] <mô tả ngắn gọn>
type(scope): <mô tả ngắn gọn>
```

| Commit type | Khi nào dùng | Ví dụ |
| :--- | :--- | :--- |
| `[FEAT]` / `feat:` | Tính năng mới | `[FEAT] support 20-character alphanumeric bypass key` |
| `[FIX]` / `fix:` | Sửa lỗi | `[FIX] correct recipient bank account number to 107882760609` |
| `[UI]` / `ui:` | Chỉnh CSS/Tailwind, bố cục, component | `[UI] Minor adjustment on qr options` |
| `[DOCS]` / `docs:` | Cập nhật tài liệu | `[DOCS] update installation and user guides` |
| `[TEST]` / `test:` | Thêm hoặc sửa unit/integration test | `[TEST] add unit tests for bypass key services` |
| `[CHORE]` / `chore:` | Cấu hình, `.gitignore`, dependencies, seed | `chore(seed): update database seed data` |
| `[GRAPH]` / `[DIAGRAM]` | Cập nhật đồ thị tri thức hoặc sơ đồ kiến trúc | `[DOCS] generate Archify SVG diagrams` |
| `[REFACTOR]` / `refactor:` | Dọn hoặc tái cấu trúc code không đổi hành vi | `[REFACTOR] simplify transaction query logic in SepayWebhookService` |

Lưu ý:
- Viết động từ ở thì hiện tại (`add`, `fix`, `update`, không dùng `added`, `fixed`).
- Tách các thay đổi không liên quan thành từng commit riêng.

## 3. Quy trình đóng góp

```mermaid
flowchart LR
    A["1. Pull develop mới nhất"] --> B["2. Tạo nhánh riêng"]
    B --> C["3. Code & Viết Unit Test"]
    C --> D["4. Chạy kiểm tra Pre-flight"]
    D --> E["5. Commit theo chuẩn"]
    E --> F["6. Mở Pull Request (PR)"]
    F --> G["7. Review & Merge vào develop"]
```

### Bước 1: Đồng bộ và tạo nhánh

```bash
git checkout develop
git pull origin develop
git checkout -b feature/ten-tinh-nang
```

### Bước 2: Lưu ý môi trường khi code

- Không đặt thư mục dự án trong đường dẫn có dấu tiếng Việt hoặc khoảng trắng (tránh `D:\Đồ Án\...`, nên dùng `D:\Projects\...`).
- Không sửa giá trị mẫu trong `.env.example` thành thông tin thật. Các file `.env`, `.env.jira` phải nằm trong `.gitignore`.

### Bước 3: Kiểm tra trước khi commit

Backend (Java 21):

```powershell
cd Code/Server
.\mvnw clean compile
.\mvnw test -Dtest="!AiServiceTest"
```

Frontend (Node.js 22):

```powershell
cd Code/Client/src/frontend
npx tsc --noEmit
npm test
```

### Bước 4: Kiểm tra `.gitignore`, commit và push

```bash
git check-ignore --no-index -v <cac-file-thay-doi>
git add <cac-file-thay-doi>
git commit -m "[FEAT] mo ta tinh nang vua lam"
git push -u origin feature/ten-tinh-nang
```

### Bước 5: Mở Pull Request

- Truy cập `https://github.com/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses` và chọn **Compare & pull request**.
- Đặt base branch là `develop` (hoặc `main` khi phát hành/sửa nóng được nhóm thống nhất).
- Tiêu đề PR theo đúng quy ước commit.
- Ghi tóm tắt thay đổi, test đã chạy, ảnh minh họa nếu có và gán ít nhất 1 reviewer.

### Bước 6: Review và merge

Cần tối thiểu 1 reviewer chấp thuận. Nếu có xung đột, merge nhánh đích vào nhánh làm việc, xử lý xong rồi mới push lại.

## 4. Quy tắc an toàn Git

- Không `git push --force` lên `main` hoặc `develop`.
- Không commit trực tiếp vào `main` hoặc `develop` khi chưa qua Pull Request.
- Không commit mật khẩu DB, API key (`BAI_API_KEY`, `SEPAY_SECRET_KEY`, `JIRA_API_TOKEN`), file `.env` hoặc `.env.jira`.
- Không commit file build/cache: `target/`, `.next/`, `node_modules/`, `build/`, `.venv/`, `__pycache__/`, `.graphify/cache/`.
- Không dùng `--no-verify` để bỏ qua Git hook `.git/hooks/pre-commit`.

## 5. Thành viên phụ trách

| Mảng phụ trách | Thành viên | GitHub |
| :--- | :--- | :--- |
| Quản trị chung & Kiến trúc | Nguyễn Lê Huy Tâm (Leader) | [@Sleepy2608](https://github.com/Sleepy2608) |
| UI/UX & Next.js | Trần Duy Tân | [@dzytan](https://github.com/dzytan) |
| Kiểm thử & Backend QA | Trần Văn Ngọc Thắng | [@Thang414](https://github.com/Thang414) |
| Cơ sở dữ liệu MySQL & Schema | Nguyễn Ngọc Gia Bảo | [@Baon5824](https://github.com/Baon5824) |
| Nghiệp vụ bán hàng & Backend | Trần Hồng Sơn | [@trnhongson](https://github.com/trnhongson) |
| Kế toán TT88 & Báo cáo tài chính | Huỳnh Đình Chấn | [@Chan-2006](https://github.com/Chan-2006) |
