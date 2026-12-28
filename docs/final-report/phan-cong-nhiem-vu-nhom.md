# Bảng Phân Công Nhiệm Vụ & Đóng Góp Thành Viên Nhóm

> **Đề tài:** Nền tảng hỗ trợ chuyển đổi số cho hộ kinh doanh (Platform to Support Digital Transformation for Household Businesses)  
> **Môn học:** Lập trình Java  
> **Ngày cập nhật:** 28/12/2026 (Phiên bản `v1.1.0` - Hậu `v1.0.0` & Jira API Automation)  
> **Theo dõi tiến độ trực tiếp:** [Jira Scrum Board HBDT](https://java-project-platform-for-household-business.atlassian.net/jira/software/projects/SCRUM/summary) *(Project Key: `HBDT`)*  

---

## 1. Danh Sách Thành Viên & Vai Trò Tổng Quan

| STT | Họ và Tên | MSSV | Vai Trò Chính | GitHub |
| :---: | :--- | :---: | :---: | :---: |
| 1 | **Nguyễn Lê Huy Tâm** | 056206011188 | **Project Leader / Lead Architect** | [@Sleepy2608](https://github.com/Sleepy2608) |
| 2 | **Trần Văn Ngọc Thắng** | 046206001641 | **Co-Leader, Tester & Debugger / Backend Developer** | [@Thang414](https://github.com/Thang414) |
| 3 | **Trần Duy Tân** | 083206003584 | **UI Designer & Feature Developer / Fullstack Developer** | [@dzytan](https://github.com/dzytan) |
| 4 | **Nguyễn Ngọc Gia Bảo** | 079206008279 | **Database Manager & Feature Developer / Fullstack Developer** | [@Baon5824](https://github.com/Baon5824) |
| 5 | **Trần Hồng Sơn** | 060206012202 | **Feature Developer / Backend Developer** | [@trnhongson](https://github.com/trnhongson) |
| 6 | **Huỳnh Đình Chấn** | 077206002307 | **Tester & Feature Developer / Fullstack Developer** | [@Chan-2006](https://github.com/Chan-2006) |

> *Ghi chú:* Toàn bộ 6 thành viên đều tham gia trực tiếp vào việc xây dựng và phát triển mã nguồn Backend bằng Java (Spring Boot 3.3 / Java 21) kết hợp các phân hệ Frontend (Next.js 16), AI Service (FastAPI) và hệ thống kiểm thử CI/CD tự động.

---

## 2. Bảng Chi Tiết Phân Công Nhiệm Vụ & Mã Ticket Jira Từng Thành Viên

### 2.1. Nguyễn Lê Huy Tâm (Project Leader / Lead Architect)
- **Quản trị dự án, Mã nguồn & Jira Automation**:
  - Quản lý Repository, phân chia task, review Pull Requests và điều phối tiến độ trên Jira Scrum Board (`HBDT-23`, `HBDT-128`, `HBDT-135`).
  - Xây dựng module tự động hóa đồng bộ tiến độ qua Jira Cloud REST API v3 ([scripts/jira_sync.py](../../scripts/jira_sync.py)) kết nối API Token bảo mật.
  - Ban hành bộ script chạy nhanh (`run-backend.bat`, `run-frontend.bat`, `run-ai.bat`) (`HBDT-137`).
- **Kiến trúc & Bảo mật Backend**:
  - Thiết kế kiến trúc tổng thể C4 Model, cơ chế phân quyền RBAC 4 tầng, Security Filter Chain (`HBDT-22`, `HBDT-117`).
  - Xử lý cơ chế làm mới JWT Token an toàn (`HBDT-132`).
  - Tối ưu hóa hiệu năng và refactor database sang Entity & Seed Data (`HBDT-118`, `HBDT-119`, `HBDT-131`).
  - Tích hợp tài liệu tương tác Swagger UI / OpenAPI 3.0 và Spring Boot Actuator Healthcheck.
- **Cổng thanh toán tự động SePay & Thuê bao dịch vụ**:
  - Thiết kế kiến trúc Webhook / IPN SePay, xác thực tài khoản thụ hưởng, cơ chế Idempotency chống trùng lặp (`HBDT-138`).
  - Xây dựng hệ thống mã giảm giá / kích hoạt đặc quyền Bypass Key 100% (`HBDT-140`).
  - Quản lý gói thuê bao, bảng giá và báo cáo doanh thu nền tảng (Revenue Ledger) (`HBDT-28`, `HBDT-31`, `HBDT-33`, `HBDT-72`, `HBDT-130`).
- **Tài liệu dự án & Tuân thủ pháp lý**:
  - Đồng bộ tài liệu cài đặt, hướng dẫn vận hành, đặc tả SRS và pháp lý kế toán Thông tư 88/2021/TT-BTC & Tax Engine 2026 (`HBDT-126`, `HBDT-135`, `HBDT-136`).

---

### 2.2. Trần Văn Ngọc Thắng (Co-Leader, Tester & Debugger / Backend Developer)
- **Kiểm thử & Đảm bảo chất lượng (QA/QC)**:
  - Thiết kế kịch bản kiểm thử, thực hiện kiểm thử tự động (Unit Test / Integration Test) và Debugging lỗi hệ thống (`HBDT-116`, `HBDT-134`).
  - Kiểm thử 45/45 Test Cases trước khi phát hành phiên bản Production (`HBDT-134`).
- **Quản lý dữ liệu & Phân hệ AI Service**:
  - Phối hợp thiết kế Data Model và quy chuẩn kiểm toán Audit Log (`HBDT-16`).
  - Phát triển phân hệ AI Service (FastAPI / Python) trích xuất đơn hàng từ văn bản (`HBDT-136`).
  - Xây dựng bộ phân tích Heuristic Regex Fallback nội bộ giúp demo ngoại tuyến không phụ thuộc LLM quota.
- **Tính năng & Nghiệp vụ Bán hàng**:
  - Quản lý quy tắc đo lường và định giá sản phẩm đa đơn vị tính (`HBDT-19`).
  - Quản lý kho hàng: Nhập xuất kho, tính giá trị tồn kho tức thời (`HBDT-39`, `HBDT-42`).
  - Tạo đơn hàng tại quầy (At-counter Fast Sales POS), xác nhận công nợ và lịch sử mua sắm (`HBDT-50`).

---

### 2.3. Trần Duy Tân (UI Designer & Feature Developer / Fullstack Developer)
- **Thiết kế Giao diện & Trải nghiệm (UI/UX)**:
  - Thiết kế Design System toàn hệ thống (Next.js 16, Tailwind CSS 4, Lucide Icons, Framer Motion) (`HBDT-30`).
  - Xây dựng UI Đăng ký, Đăng nhập, Xác thực OTP, Cài đặt PWA Native App và Custom 404 Resiliency.
- **Tính năng & Nghiệp vụ Cốt lõi**:
  - Quản lý hồ sơ Chủ hộ kinh doanh (Owner Profile & Account) (`HBDT-66`).
  - Quản lý khách hàng (Customer CRUD) và Lịch sử mua hàng (`HBDT-47`, `HBDT-49`).
  - Quản lý sản phẩm, danh mục và công cụ tìm kiếm / lọc sản phẩm đa tiêu chí (`HBDT-59`, `HBDT-63`).
  - Tự động hóa ghi sổ kế toán: Sổ công nợ, Doanh thu bán hàng và Tồn kho theo Thông tư 88 (`HBDT-72`).

---

### 2.4. Nguyễn Ngọc Gia Bảo (Database Manager & Feature Developer / Fullstack Developer)
- **Quản trị Cơ sở dữ liệu (Database Administration)**:
  - Thiết kế sơ đồ quan hệ thực thể (ERD), Data Model 40+ thực thể, tối ưu chỉ mục MySQL 8 (`HBDT-23`, `HBDT-41`).
  - Quản trị dữ liệu mẫu (Seed Data) chuẩn hóa và mã hóa an toàn (`HBDT-119`).
- **Tài liệu phân tích & Nghiệp vụ**:
  - Xây dựng tài liệu Đặc tả Yêu cầu Người dùng (`user-requirements.md`) và quản trị danh mục Test Cases.
  - CRUD Danh mục sản phẩm, Sản phẩm và Gói thuê bao dịch vụ.
  - Quản lý hệ thống cảnh báo tồn kho thấp (Low Stock Alert) (`HBDT-52`).
  - Phát triển Dashboard thống kê doanh thu và báo cáo trực quan cho Chủ hộ (`HBDT-75`).
  - Tính năng phát thông báo toàn hệ thống (System Announcement) (`HBDT-96`).

---

### 2.5. Trần Hồng Sơn (Feature Developer / Backend Developer)
- **Phát triển tính năng Backend & Nghiệp vụ Quản trị**:
  - Quản lý tài khoản và hồ sơ nhân viên bán hàng (Employee Profile Management) (`HBDT-14`, `HBDT-114`).
  - Quản lý quy trình nhập kho hàng hóa và cập nhật số lượng tồn kho tự động (`HBDT-35`, `HBDT-39`).
  - Quản lý danh mục gói tính năng thuê bao và phân quyền nâng cấp / hạ cấp gói (`HBDT-40`, `HBDT-127`).
  - Quản lý biểu mẫu tài chính / kế toán dành cho Quản trị viên (`HBDT-93`).
  - Hệ thống kiểm soát và phê duyệt báo cáo tài chính: Xem xét, Chỉnh sửa, Từ chối và Quản lý phiên bản biểu mẫu (Report Review, Edit, Reject & Versioning) (`HBDT-94`).

---

### 2.6. Huỳnh Đình Chấn (Tester & Feature Developer / Fullstack Developer)
- **Phát triển tính năng Backend & Frontend**:
  - Hiện thực phân quyền RBAC đa cấp độ (Admin, Manager, Owner, Employee) và bảo mật API (`HBDT-113`, `HBDT-115`, `HBDT-125`).
  - Quản lý tài khoản Quản lý vận hành (Manager Account Management).
  - Tích hợp quy trình thanh toán thuê bao: Hóa đơn dịch vụ, Polling trạng thái thanh toán thời gian thực (`HBDT-38`, `HBDT-40`).
  - Dashboard phân tích nền tảng dành cho Quản trị viên và Quản lý (Platform Analytics) (`HBDT-133`).
  - Phát triển giao diện Bán hàng nhanh tối ưu hóa cho thiết bị di động (Fast Sales Mobile UI) và in hóa đơn PDF (`HBDT-50`, `HBDT-62`).

---

## 3. Bảng Tổng Hợp Phân Chia Theo 14 Epics Trên Jira

Toàn bộ **14/14 Epic trên Jira** đã được hoàn thành và đánh dấu trạng thái **`✅ Done`**:

| STT | Mã Epic trên Jira | Tên Epic Nghiệp Vụ | Thành Viên Phụ Trách Chính | Trạng Thái Jira |
| :---: | :--- | :--- | :--- | :---: |
| 1 | **EPIC-01** | Project Foundation & System Design | Nguyễn Lê Huy Tâm, Nguyễn Ngọc Gia Bảo | `✅ Done` |
| 2 | **EPIC-02** | Public Portal & Owner Onboarding | Trần Duy Tân, Nguyễn Lê Huy Tâm | `✅ Done` |
| 3 | **EPIC-03** | Authentication, User Management & Security | Nguyễn Lê Huy Tâm, Huỳnh Đình Chấn, Trần Hồng Sơn | `✅ Done` |
| 4 | **EPIC-04** | Subscription, Payment & Service Invoice | Nguyễn Lê Huy Tâm, Huỳnh Đình Chấn, Trần Hồng Sơn | `✅ Done` |
| 5 | **EPIC-05** | Product Catalog & Pricing | Trần Duy Tân, Nguyễn Ngọc Gia Bảo, Trần Văn Ngọc Thắng | `✅ Done` |
| 6 | **EPIC-06** | Inventory Management | Trần Hồng Sơn, Trần Văn Ngọc Thắng, Trần Duy Tân | `✅ Done` |
| 7 | **EPIC-07** | Store Customer & Debt Management | Trần Duy Tân, Trần Văn Ngọc Thắng | `✅ Done` |
| 8 | **EPIC-08** | At-counter Sales & Sales Invoice | Trần Duy Tân, Huỳnh Đình Chấn, Trần Văn Ngọc Thắng | `✅ Done` |
| 9 | **EPIC-09** | AI Draft Order & Realtime Notification | Trần Văn Ngọc Thắng, Nguyễn Lê Huy Tâm | `✅ Done` |
| 10 | **EPIC-10** | Automatic Bookkeeping & Compliance | Nguyễn Lê Huy Tâm, Trần Hồng Sơn, Trần Văn Ngọc Thắng | `✅ Done` |
| 11 | **EPIC-11** | Reports & Analytics | Nguyễn Lê Huy Tâm, Nguyễn Ngọc Gia Bảo, Huỳnh Đình Chấn | `✅ Done` |
| 12 | **EPIC-12** | Administrator Management | Nguyễn Lê Huy Tâm, Huỳnh Đình Chấn, Trần Hồng Sơn | `✅ Done` |
| 13 | **EPIC-13** | Testing, Deployment & Documentation | Cả 6 thành viên nhóm | `✅ Done` |
| 14 | **EPIC-14** | Extra Features after Course & Automation Tooling | Nguyễn Lê Huy Tâm, Trần Văn Ngọc Thắng, Huỳnh Đình Chấn | `✅ Done` |

---

## 4. Cơ Chế Quản Lý Tiến Độ Bằng Jira Cloud Automation

Nhằm đảm bảo tính minh bạch, nhất quán và tự động hóa trong quản lý dự án:
1. **Theo dõi trực quan**: Mọi tác vụ được quản lý tập trung trên [Jira Scrum Board HBDT](https://java-project-platform-for-household-business.atlassian.net/jira/software/projects/SCRUM/summary).
2. **Jira REST API v3 Tooling**: Nhóm trang bị công cụ tự động hóa nội bộ [scripts/jira_sync.py](../../scripts/jira_sync.py), cho phép:
   - Tra cứu trực tiếp danh sách issue và trạng thái bằng lệnh CLI.
   - Tự động chuyển đổi trạng thái ticket (`In Progress` ➔ `Testing` ➔ `Done`) theo luồng phát triển Git.
   - Ghi chú tự động mã commit và kết quả kiểm thử vào bình luận ticket.
   - Tách biệt và bảo mật tuyệt đối mã API Token qua file `.env.jira` (được đưa vào `.gitignore`, không rò rỉ lên repository).

---

## 5. Đánh Giá Mức Độ Đóng Góp & Các Đợt Hoàn Thiện Sau v1.0.0

- **100% Khối lượng công việc** trên 14 Epics và 140+ ticket Jira đã được hoàn thành trọn vẹn.
- Mọi thành viên đều phối hợp đồng bộ, tuân thủ quy chuẩn mã nguồn, kiểm thử tự động đạt chuẩn CI/CD và gắn kết chặt chẽ giữa Backend, Frontend, AI Service và Báo cáo Kế toán Pháp lý.

### Các Pull Request hoàn thiện trọng điểm trong tháng 12/2026
| PR | Nội dung |
| :---: | :--- |
| `#318` | Song ngữ Việt / Anh (`v1.1.0`): `LanguageToggle`, `WorkspaceSettingsView`, `/admin/settings`, `/manager/settings`, định dạng `0đ` |
| `#319` | Bộ 15 sơ đồ kiến trúc và UML song song 2 theme (Dark + Light SVG) trong `docs/diagrams/` |
| `#320` | Nâng cấp CI/CD: coverage (JaCoCo, Node coverage, `pytest-cov`), ESLint, Gitleaks, `npm audit`, kiểm tra build Docker |
| `#329` | Bảo vệ JWT chặn token rỗng/quá dài (`JwtTokenProvider`), logging `FeedbackService`, xử lý lỗi ESLint `explicit-any` |
| `#330` | Bộ smoke test **Playwright E2E** và workflow `e2e.yml` |
| `#331` | Integration test **MySQL 8.0** trong `ci.yml` |
| `#332` | **Redis cache tùy chọn** theo ADR-006 (có fallback) + **Offline-first POS** với IndexedDB queue & sync idempotent |
| `#333` | **Voice-to-text tiếng Việt (`HBDT-60`)** trên AI Service, Backend (`/api/ai/transcribe`) và Frontend (`AiOrderInput`) |
| `#335` | **Prompt Injection Hardening** (delimiter escaping, unicode-escape leak check) + **System Knowledge Base** từ Graphify (`docs/ai-design/system-knowledge-base.md`) |
