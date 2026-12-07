<div align="center">
  <h1>Platform to Support Digital Transformation for Household Businesses</h1>
  <img src="Code/Client/src/frontend/public/images/hbdt-digital.png" alt="HBDT Digital Logo" width="110" />
  <br><br>
  <p><em>
    <b>Đề tài:</b> Nền tảng hỗ trợ chuyển đổi số cho hộ kinh doanh <br>
    <b>Môn học:</b> Lập trình Java
  </em></p>
  <p>
    <a href="https://github.com/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses/actions/workflows/ci.yml">
      <img src="https://github.com/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses/actions/workflows/ci.yml/badge.svg" alt="CI Pipeline" />
    </a>
    <a href="https://github.com/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses/releases">
      <img src="https://img.shields.io/github/v/release/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses?color=blue&label=release" alt="GitHub Release" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
    </a>
    <a href="CHANGELOG.md">
      <img src="https://img.shields.io/badge/Changelog-v1.0.0-green.svg" alt="Changelog: v1.0.0" />
    </a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/Java-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java"/>
    <img src="https://img.shields.io/badge/Spring_Boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot"/>
    <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js"/>
  </p>
  <p>
    <b>🇻🇳 Tiếng Việt</b> &nbsp;|&nbsp; <a href="README.en.md">🇬🇧 English</a>
  </p>
</div>

---

## Mục lục

1. [Giới thiệu hệ thống](#giới-thiệu-hệ-thống-system-introduction)
2. [Các tính năng chính](#các-tính-năng-chính-key-features)
3. [Bảng giá các gói dịch vụ](#bảng-giá-các-gói-dịch-vụ-pricing-plans)
4. [Danh sách thành viên nhóm](#danh-sách-thành-viên-nhóm-member)
5. [Tiến độ triển khai dự án](#tiến-độ-triển-khai-dự-án-project-deployment-progress)
6. [Công nghệ sử dụng](#công-nghệ-sử-dụng-tech-stack)
7. [Quản lý database & schema](#quản-lý-database--schema-database--schema)
8. [Cấu trúc thư mục](#cấu-trúc-thư-mục-project-structure)
9. [Tài liệu hiện thực hệ thống & Tuân thủ pháp lý](#tài-liệu-hiện-thực-hệ-thống--tuân-thủ-pháp-lý)
10. [Cách chạy](#cách-chạy-how-to-run)
   - [1. Yêu cầu](#1-yêu-cầu)
   - [2. Clone source code](#2-clone-source-code)
   - [3. Cấu hình `.env` cho server](#3-cấu-hình-env-cho-server)
   - [4. Chạy nhanh bằng file `.bat` (khuyến nghị)](#4-chạy-nhanh-bằng-file-bat-khuyến-nghị)
   - [5. Backend (cách chạy thủ công)](#5-backend-cách-chạy-thủ-công)
   - [6. Frontend (cách chạy thủ công)](#6-frontend-cách-chạy-thủ-công)
   - [7. AI Service (cần cho tính năng AI tạo đơn nháp)](#7-ai-service-cần-cho-tính-năng-ai-tạo-đơn-nháp)
   - [8. Cấu hình & Kiểm thử Cổng thanh toán SePay](#8-cấu-hình--kiểm-thử-cổng-thanh-toán-sepay-tự-động-gia-hạn)

---

## Giới thiệu hệ thống (System Introduction)

<p align="center">
  <img src="Code/Client/src/frontend/public/images/dashboard-portal.png" alt="HBDT Dashboard Portal" width="100%" />
</p>

**Nền tảng hỗ trợ chuyển đổi số cho hộ kinh doanh (HBDT)** là hệ thống quản lý kinh doanh trên nền web, được thiết kế riêng cho các hộ kinh doanh truyền thống tại Việt Nam (vật liệu xây dựng, vật tư công trình, tạp hóa, bán lẻ...).

### 1. Bối cảnh

- Hộ kinh doanh giữ vai trò quan trọng trong nền kinh tế địa phương; phần lớn thuộc **Nhóm 1 / Nhóm 2** theo **Quyết định 3389/QĐ-BTC (2025)** của Bộ Tài chính.
- Đa số vẫn vận hành **hoàn toàn thủ công**: ghi bán hàng, quản lý kho, theo dõi công nợ và nhận đơn qua điện thoại/Zalo bằng sổ tay hoặc file Excel; hầu như không có ngân sách thuê kế toán.
- Các giải pháp POS/thương mại hiện có chủ yếu phục vụ nhà hàng, thời trang hoặc doanh nghiệp lớn, không đáp ứng đặc thù của hộ kinh doanh: **đơn hàng đa kênh** (tại quầy + điện thoại/Zalo), **quản lý công nợ với lịch sử giao dịch dài hạn**, và người dùng có **trình độ số thấp**.
- Phần lớn hộ kinh doanh chỉ có **một chiếc điện thoại thông minh**, không có máy tính, máy quét mã vạch, máy in hoá đơn hay POS terminal → các hệ thống đòi hỏi nhiều thiết bị trở nên bất khả thi.
- Hệ quả: tính toán sai sót, xử lý đơn chậm, khó kiểm soát tồn kho, sổ nợ không nhất quán và **không có thông tin kinh doanh theo thời gian thực**.

### 2. Giải pháp

Ứng dụng web (mobile + web) sử dụng được chỉ với một chiếc điện thoại thông minh:

- **Trợ lý AI** hiểu yêu cầu ngôn ngữ tự nhiên tiếng Việt (văn bản) và tự động sinh **đơn hàng nháp** để nhân viên/chủ hộ kiểm tra và xác nhận.
- **Ghi sổ kế toán tự động & Tax Engine 2026** cho mọi giao dịch bán hàng, nhập kho và công nợ; tự tổng hợp sổ/biểu mẫu theo **Thông tư 88/2021/TT-BTC** (S1-HKD, S2-HKD, S4-HKD) và hỗ trợ tính toán nghĩa vụ thuế GTGT & TNCN theo **Chính sách thuế 2026** (ngưỡng 500 triệu, 3 tỷ, 50 tỷ; đa dạng phương pháp tính; quản lý phiên bản quy tắc thuế).
- **Báo cáo & phân tích** doanh thu, mặt hàng bán chạy, tồn kho thấp và công nợ còn lại.
- **Quản lý gói thuê bao** và phân quyền 4 cấp: Administrator → Manager → Owner → Employee.

### 3. Đối tượng sử dụng

| Vai trò | Mô tả |
| :--- | :--- |
| **Administrator (ADMIN)** | Quản trị hệ thống: quản lý tài khoản Owner/Manager, bảng giá gói thuê bao, cấu hình hệ thống & AI, biểu mẫu báo cáo tài chính, danh mục quy tắc thuế và phiên bản chính sách (Tax Policy Versioning), thông báo toàn hệ thống, xử lý phản hồi, Platform Analytics |
| **Manager (MANAGER)** | Quản lý vận hành nền tảng: duyệt hồ sơ hộ kinh doanh, hỗ trợ/đối soát gói thuê bao, theo dõi revenue ledger, stock import và bookkeeping, xử lý phản hồi |
| **Owner (BUSINESS_OWNER)** | Chủ hộ kinh doanh: toàn quyền nghiệp vụ trong hộ của mình — sản phẩm, kho, khách hàng, công nợ, đơn hàng, nhân viên, doanh thu, kiểm tra & phê duyệt sổ kế toán và nghĩa vụ thuế |
| **Employee (EMPLOYEE)** | Nhân viên cửa hàng: tạo đơn tại quầy, in hoá đơn, ghi nợ, xác nhận/từ chối đơn nháp do AI tạo, nhận thông báo thời gian thực |
| **Khách hàng** | Không có tài khoản trên hệ thống; tương tác gián tiếp qua Zalo/điện thoại hoặc được nhân viên thao tác đại diện |

### 4. Nguyên tắc thiết kế

- **Human-in-the-loop**: AI chỉ tạo đơn nháp; Tax Engine đề xuất nghĩa vụ thuế dự kiến — luôn có nhân viên/chủ hộ (Owner) kiểm tra và phê duyệt trước khi ghi nhận chính thức.
- **Fallback thủ công**: khi AI không khả dụng, hệ thống vẫn bán hàng và nhập đơn bình thường.
- **Cách ly dữ liệu (multi-tenant)**: mỗi hộ kinh doanh là một tenant độc lập; `businessId` luôn suy ra từ token, không tin dữ liệu do client gửi lên.
- **Tuân thủ pháp lý (Compliance)**: tự động hoá 3 mẫu sổ **S1-HKD** (doanh thu), **S2-HKD** (kho hàng) và **S4-HKD** (nghĩa vụ thuế) theo Thông tư 88/2021/TT-BTC kết hợp chính sách thuế Hộ kinh doanh 2026 và đề án chuyển đổi số quản lý thuế theo Quyết định 3389/QĐ-BTC.

### 5. Kiến trúc tổng thể (System Architecture)

```mermaid
flowchart TB
    Users["Người dùng: Admin · Manager · Owner · Employee"]

    subgraph Client["Frontend Web / PWA (Next.js 16 · Port 3000)"]
        UI["App Router UI · Fast Sales POS · Error Boundary & PWA Manifest"]
    end

    subgraph Backend["Backend Modular Monolith (Spring Boot 3.3 / Java 21 · Port 8080)"]
        API["REST API + JWT RBAC 4 tầng + Tenant Isolation"]
        Core["POS · Kho · Công nợ · Kế toán TT88 · Tax Engine 2026 · SePay Webhook"]
        Obs["OpenAPI 3.0 Swagger UI · Actuator Healthcheck"]
    end

    subgraph AI["AI Order Service (FastAPI / Python · Port 8000)"]
        Router["/api/v1/ai/parse-order (X-API-Secret)"]
        LLM["Primary: B.ai LLM (qwen3.8-flash)"]
        Fallback["Fallback: Heuristic Regex Parser (Offline)"]
    end

    DB[("MySQL 8.0+ (40+ JPA Entities)")]
    SePay["SePay Gateway & VietQR Động"]

    Users -->|HTTPS / PWA| UI
    UI -->|REST + JWT Bearer| API
    API --> Core
    Core --> DB
    Core -->|Internal Secret| Router
    Router -->|Online| LLM
    Router -->|Offline / Quota| Fallback
    SePay -->|Webhook IPN| Core
```

---

## Các tính năng chính (Key Features)

| # | Tính năng | Mô tả |
| :---: | :--- | :--- |
| 1 | **Trợ lý AI Đặt hàng** | Nhập hoặc nhắn tin bằng tiếng Việt tự nhiên, AI đọc hiểu và tạo đơn hàng nháp. Nhân viên chỉ cần kiểm tra, sửa hoặc xác nhận — AI không khả dụng vẫn nhập đơn tay bình thường. |
| 2 | **Bán hàng tại quầy (POS)** | Tạo đơn cực nhanh: tìm sản phẩm tức thời, chọn số lượng, gán khách hàng, xác nhận hoặc huỷ đơn. Giao diện Fast Sales tối ưu cho điện thoại. |
| 3 | **Hoá đơn & In ấn** | In hoặc xuất hoá đơn bán hàng ra PDF theo mẫu có sẵn, lưu toàn bộ lịch sử đơn để tra cứu và gửi lại cho khách khi cần. |
| 4 | **Kế toán Thông tư 88 & Tax Engine 2026** | Tự động ghi sổ S1-HKD (doanh thu), S2-HKD (kho hàng) và S4-HKD (nghĩa vụ thuế); tính toán thuế GTGT & TNCN theo ngưỡng 500tr/3 tỷ, hỗ trợ phiên bản quy tắc thuế (Tax Rule Versioning), quy trình duyệt – sửa – từ chối báo cáo của Owner và xuất file Excel/PDF. |
| 5 | **Nhập – Xuất – Tồn kho** | Lập phiếu nhập kho, theo dõi tồn theo nhiều đơn vị tính, tự động trừ kho khi xác nhận đơn, hoàn kho khi huỷ đơn và cảnh báo hàng sắp hết. |
| 6 | **Công nợ khách hàng** | Bán chịu và thu nợ theo từng đợt, mọi biến động nợ đều được ghi nhật ký, tự hoàn nợ khi huỷ đơn — không còn thất lạc sổ nợ. |
| 7 | **Khách hàng & Lịch sử mua** | Lưu hồ sơ khách hàng, tra cứu toàn bộ lịch sử mua hàng và số dư công nợ hiện tại của từng khách chỉ trong vài giây. |
| 8 | **Sản phẩm, Đơn vị tính & Giá bán** | Quản lý danh mục, ảnh sản phẩm, nhiều đơn vị tính với tỷ lệ quy đổi và quy tắc giá linh hoạt; nhập danh mục hàng loạt từ file Excel. |
| 9 | **Báo cáo & Phân tích** | Doanh thu theo ngày/tuần/tháng, biểu đồ trực quan, lọc theo khoảng ngày, thống kê mặt hàng bán chạy – bán chậm và công nợ còn lại. |
| 10 | **Quản lý Nhân viên & Phân quyền** | Tạo tài khoản nhân viên, đặt lại mật khẩu, khoá/mở tài khoản. Bốn cấp quyền rõ ràng và dữ liệu tách biệt tuyệt đối theo từng hộ kinh doanh. |
| 11 | **Gói thuê bao & Thanh toán SePay** | Chọn gói Miễn phí, Cơ bản hoặc VIP, gia hạn linh hoạt; tích hợp **Cổng thanh toán tự động SePay** (quét mã VietQR động, nhận diện webhook ngân hàng tức thời, tự động kích hoạt gói & sinh hóa đơn `ServiceInvoice`, real-time polling không cần tải lại trang) và mã ưu đãi **Bypass Key**. |
| 12 | **Thông báo thời gian thực** | Chuông thông báo báo ngay khi AI tạo đơn nháp, khi đơn đổi trạng thái hoặc khi kho sắp hết hàng — không bỏ lỡ đơn nào. |

> Danh sách tính năng đã hoàn thành chi tiết theo từng Epic xem tại [`docs/project-progress-and-feature/feature.md`](docs/project-progress-and-feature/feature.md).

<p align="center">
  <img src="Code/Client/src/frontend/public/images/features-summary.png" alt="Tổng quan tính năng hệ thống" width="100%" />
</p>

---

## Bảng giá các gói dịch vụ (Pricing Plans)

Hệ thống cung cấp các gói dịch vụ linh hoạt phù hợp với từng giai đoạn và quy mô hoạt động của hộ kinh doanh:

| Gói dịch vụ | Giá theo tháng | Giá theo năm | Tính năng nổi bật |
| :--- | :---: | :---: | :--- |
| **Gói Miễn Phí (FREE)** | **0đ** / tháng | Miễn phí vĩnh viễn | Quản lý sản phẩm & danh mục, tạo đơn hàng bán lẻ, quản lý khách hàng cơ bản. |
| **Gói Cơ Bản (BASIC)** | **199.000đ** / tháng | 2.200.000đ / năm | Đầy đủ tính năng gói FREE + Quản lý xuất nhập tồn kho, quản lý nhân viên & phân quyền, quản lý sổ nợ khách hàng, báo cáo doanh thu & quản lý thuế. |
| **Gói VIP (VIP)** *(Đề xuất)* | **399.000đ** / tháng | 4.500.000đ / năm | Đầy đủ tính năng gói BASIC + **Trợ lý AI thông minh** (đọc hiểu đơn tiếng Việt tự nhiên, gợi ý đơn nháp), **Kế toán tự động & Tax Engine 2026** (ghi sổ S1, S2, S4 theo Thông tư 88), không giới hạn khách hàng. |

<p align="center">
  <img src="Code/Client/src/frontend/public/images/planning-prices.png" alt="Bảng giá các gói dịch vụ HBDT" width="100%" />
</p>

---

## Danh sách thành viên nhóm (Member)

| STT | Họ và Tên | MSSV | Vai trò |
| :---: | :--- | :---: | :---: |
| 1 | [Nguyễn Lê Huy Tâm](https://github.com/Sleepy2608) | 056206011188 | Project Leader |
| 2 | [Trần Văn Ngọc Thắng](https://github.com/Thang414) | 046206001641 | Co-Leader, Tester & Debugger |
| 3 | [Trần Duy Tân](https://github.com/dzytan) | 083206003584 | UI Designer & Feature Developer |
| 4 | [Nguyễn Ngọc Gia Bảo](https://github.com/Baon5824) | 079206008279 | Database Manager & Feature Developer |
| 5 | [Trần Hồng Sơn](https://github.com/trnhongson) | 060206012202 | Feature Developer |
| 6 | [Huỳnh Đình Chấn](https://github.com/Chan-2006) | 077206002307 | Tester & Feature Developer |

> *Ghi chú:* Tất cả các thành viên đều tham gia phát triển mã nguồn Backend bằng Java.<br>
> Chi tiết phân công nhiệm vụ và đóng góp cụ thể của từng thành viên xem tại [`docs/final-report/phan-cong-nhiem-vu-nhom.md`](docs/final-report/phan-cong-nhiem-vu-nhom.md).

---

## Tiến độ triển khai dự án (Project Deployment Progress)

*Tiến độ: Đã hoàn thành*

> Nhiệm vụ được giao sẽ được dựa vào nhiệm vụ được giao trên [Issue](https://github.com/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses/issues) trên Github và cập nhật tiến độ ở [Jira](https://java-project-platform-for-household-business.atlassian.net/jira/software/projects/SCRUM/summary).<br>
> Các issue trên Github sẽ được cập nhật theo tiến độ của Jira và sẽ được test trước khi merge vào nhánh Main.<br>
> Mức độ hoàn thành dự án: 100%<br>
> Ngày cập nhật lần cuối: 04/11/2026.

---

## Công nghệ sử dụng (Tech Stack)

| Thành phần | Công nghệ |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5, Next.js 16 (App Router), Tailwind CSS 4, Framer Motion, Lucide React |
| **Backend** | Java 21, Spring Boot 3.3, Spring Web, Spring Data JPA, Spring Security, JWT (JJWT) |
| **Database** | MySQL 8 |
| **AI Service** | Python 3.12, FastAPI, Uvicorn, Pydantic; tích hợp **B.ai** (Chat Completions) để trích xuất câu đặt hàng tiếng Việt |
| **Payment Gateway** | **SePay** (Cổng thanh toán tự động VietQR, Webhook, IPN), **Cloudflare Tunnel** |
| **Build & Công cụ** | Maven, npm, ESLint, Lombok |
| **DevOps** | Docker, Docker Compose |

---

## Quản lý database & schema (Database & Schema)

### 1. Quản lý schema bằng `spring.jpa.hibernate.ddl-auto`

Project cấu hình `ddl-auto` khác nhau theo môi trường:

- `dev`: dùng `update` — Hibernate tự đồng bộ bảng khớp với entity khi chạy local (phù hợp khi database cũ).
- `prod`: dùng `validate` — chỉ kiểm tra database có khớp entity hay không, không tự ý thay đổi schema.

Khi triển khai thực tế, thay đổi schema cần được quản lý bằng migration có version (ví dụ Flyway/Liquibase hoặc SQL migration được review).

### 2. Cách biểu diễn quan hệ giữa các entity

Project sử dụng hai cách mapping tùy theo nhu cầu nghiệp vụ:

- Quan hệ object JPA (`@ManyToOne`, `@JoinColumn`) được dùng khi service cần truy cập trực tiếp entity liên quan, ví dụ `User -> Role`, `Subscription -> SubscriptionPlan` và `TermsConsent -> User`.
- Các quan hệ chỉ cần tham chiếu định danh được lưu bằng trường `Long ...Id`, ví dụ `businessId`, `productId`, `customerId`. Service kiểm tra và truy vấn entity liên quan thông qua repository khi cần.

Cách mapping có chọn lọc này giúp tránh object graph quá lớn, vòng lặp khi serialize JSON và truy vấn ngoài ý muốn do lazy/eager loading. Project cũng hạn chế khai báo collection hai chiều `@OneToMany` nếu API không thật sự cần duyệt quan hệ từ hai phía. Tên các trường `...Id` vẫn bám sát cột khóa tham chiếu trong thiết kế database.

Hibernate chỉ tự sinh ràng buộc khóa ngoại cho những quan hệ có `@JoinColumn`. Với trường `Long ...Id`, Hibernate tạo cột tham chiếu còn service chịu trách nhiệm kiểm tra bản ghi liên quan trước khi ghi dữ liệu. Đây là lựa chọn đơn giản hóa trong phạm vi môn học; khi triển khai production, các khóa ngoại/index còn lại nên được quản lý bằng migration SQL có version.

### 3. Luồng khởi động database local

```text
MySQL khởi động
    -> Spring Boot kết nối database
    -> Hibernate đọc entity
    -> Hibernate tạo/cập nhật bảng còn thiếu
    -> SeedService đọc JSON theo version/checksum
    -> Repository và service bắt đầu phục vụ API
```

Các bước chạy backend local:

1. Cài MySQL 8 và tạo/cấu hình tài khoản có quyền trên database local.
2. Sao chép `Code/Server/.env.example` thành `Code/Server/.env`.
3. Cập nhật `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`.
4. Chạy backend từ thư mục `Code/Server`:

```bash
mvn spring-boot:run
```

JDBC URL có `createDatabaseIfNotExist=true` nên database được tạo nếu chưa tồn tại và tài khoản MySQL có đủ quyền. Kết nối sử dụng `utf8mb4` để lưu tiếng Việt. Các file seed nằm trong `Code/Server/seed`; đường dẫn được xác định theo thư mục backend thay vì phụ thuộc thư mục đang đứng khi chạy lệnh.

### 4. Phạm vi và lưu ý

- Entity quản lý cấu trúc bảng phục vụ môi trường local; dữ liệu nghiệp vụ vẫn được xử lý qua controller, service và repository.
- `ddl-auto=update` có thể thêm bảng/cột nhưng không thay thế migration khi cần rename, xóa hoặc chuyển đổi dữ liệu phức tạp.
- File ảnh không lưu dưới dạng Base64/BLOB trong database. Database chỉ lưu object key, SHA-256, MIME và kích thước; file thật nằm trong thư mục upload đã được `.gitignore` (production cần persistent volume hoặc object storage).
- Mật khẩu được lưu bằng BCrypt; SHA-256 của ảnh/seed chỉ là checksum, không dùng thay cho cơ chế mã hóa mật khẩu.

---

## Cấu trúc thư mục (Project Structure)

```
Platform-to-support-digital-transformation-for-household-businesses/
├── README.md                                     # Tổng quan dự án
├── docker-compose.yml                            # Triển khai Docker toàn hệ thống
├── Code/
│   ├── AI/                                       # AI Service (FastAPI) gọi B.ai trích xuất câu đặt hàng tiếng Việt
│   ├── Client/
│   │   └── src/
│   │       └── frontend/                         # Frontend Next.js 16 / TypeScript
│   │           ├── app/
│   │           ├── public/
│   │           ├── tests/
│   │           ├── package.json
│   │           ├── next.config.ts
│   │           ├── tsconfig.json
│   │           ├── eslint.config.mjs
│   │           └── README.md
│   └── Server/                                   # Backend Java Spring Boot
│       ├── Dockerfile
│       ├── mvnw
│       ├── mvnw.cmd
│       ├── pom.xml
│       ├── database/
│       │   ├── create-user.sql
│       │   ├── init.sql
│       │   └── migration_employee_profile_fields.sql
│       ├── seed/                                 # Seed dữ liệu nghiệp vụ và demo
│       │   ├── businesses.json
│       │   ├── customers.json
│       │   ├── products.json
│       │   ├── sales_orders.json
│       │   ├── subscriptions.json
│       │   └── ...
│       ├── src/
│       │   ├── main/
│       │   └── test/
│       ├── target/
│       └── uploads/
├── docs/                                         # Tài liệu dự án
│   ├── ai-design/                                # Thiết kế AI / pipeline
│   ├── architecture-design/                      # Thiết kế kiến trúc hệ thống
│   ├── compliance/                               # Thông tin luật, chính sách thuế 2026 & biểu mẫu
│   │   ├── circular-88-2021-BTC.md               # Quy định kế toán Thông tư 88 & Tax Engine
│   │   ├── decision-3389-BTC.md                  # Tiêu chí phân loại HKD theo QĐ 3389/QĐ-BTC
│   │   ├── tax-policy-2026.md                    # Chính sách thuế 2026 & kiến trúc Tax Engine
│   │   ├── mapping-law-to-project.md             # Bản đồ ánh xạ pháp lý vào CSDL và tính năng
│   │   ├── templates/                            # Biểu mẫu sổ kế toán S1, S2, S4
│   │   └── references/                           # Danh mục văn bản pháp lý chính thống
│   ├── detailed-design/                          # Thiết kế chi tiết, ERD, sơ đồ
│   ├── final-report/                             # Báo cáo cuối cùng
│   ├── installation-guide/                       # Hướng dẫn cài đặt
│   ├── project-progress-and-feature/             # Tiến độ dự án và tính năng
│   ├── requirements/                             # Yêu cầu đề tài / phân tích yêu cầu
│   ├── run-guide/                                # Hướng dẫn chạy trên IDE / VS Code
│   ├── software-requirement-specification/       # SRS
│   ├── system-implementation/                    # Tài liệu hiện thực hệ thống
│   ├── testing-documents/                        # Tài liệu kiểm thử
│   ├── user-guides/                              # Hướng dẫn sử dụng theo vai trò
│   ├── user-requirements/                        # Yêu cầu người dùng
│   └── workflows/                                # Quy trình nghiệp vụ
├── seed/                                         # Seed dữ liệu cấp repo
│   ├── seed_config.json
│   ├── roles.json
│   ├── subscription_plans.json
│   ├── users.json
│   └── ...
├── .gitattributes                                # Cấu hình Git
├── .gitignore                                    # Bỏ qua file nhạy cảm / build output
├── .md                                           # Tệp markdown phụ trợ nếu có
├── run-ai.bat                                    # Script chạy AI Service (FastAPI)                  
├── run-backend.bat                               # Script chạy nhanh backend hệ thống
├── run-frontend.bat                              # Script chạy nhanh frontend hệ thống
└── run-frontend-clean.bat                        # Script chạy nhanh frontend hệ thống (xóa `.next` + `node_modules` trước khi cài lại)
```

---

## Tài liệu hiện thực hệ thống & Tuân thủ pháp lý

Tài liệu kỹ thuật mô tả kiến trúc hiện thực, tổ chức mã nguồn, bảo mật, các luồng nghiệp vụ, cấu hình, kiểm thử, đóng gói và căn cứ tuân thủ pháp lý:

- [System Implementation Document](docs/system-implementation/system-implementation.md)
- [Chính sách Thuế Hộ Kinh Doanh 2026 & Thiết kế Tax Engine](docs/compliance/tax-policy-2026.md)
- [Quy định Kế toán Thông tư 88/2021/TT-BTC & Tự động hóa](docs/compliance/circular-88-2021-BTC.md)
- [Quyết định 3389/QĐ-BTC: Phân loại HKD & Đề án Chuyển đổi quản lý thuế](docs/compliance/decision-3389-BTC.md)
- [Bản đồ Ánh xạ: Pháp lý Kế toán & Thuế $\to$ Tính năng Đồ án](docs/compliance/mapping-law-to-project.md)
- [Kho Tham chiếu Văn bản Quy phạm Pháp luật Chính thống](docs/compliance/references/README.md)

---

## Cách chạy (How to run)

> Repo có sẵn **4 file `.bat`** ở thư mục gốc để chạy nhanh bằng cách double-click — xem **mục 4**. Cách chạy thủ công bằng IDE / dòng lệnh vẫn được giữ nguyên ở **mục 5 và 6**.

### 1. Yêu cầu
- **Intellij IDEA 2026.2**
- **Java 21**
- **Apache Maven**
- **MySQL** đã có sẵn dữ liệu (local hoặc cloud)

### 2. Clone source code

```
git clone https://github.com/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses.git
```

### 3. Cấu hình `.env` cho server
Tạo file `Code/Server/.env`:
```env
DB_HOST=<host>
DB_PORT=3306
DB_NAME=<dbname>
DB_USERNAME=<username>
DB_PASSWORD=<password>
```

Nếu dùng tính năng AI tạo đơn nháp, bổ sung thêm các biến AI (xem đầy đủ trong `Code/Server/.env.example`):
```env
AI_SERVICE_URL=http://127.0.0.1:8000
AI_SERVICE_API_SECRET=<chuoi_bi_mat>
AI_SERVICE_TIMEOUT_SECONDS=35
AI_SERVICE_AUTO_START=true
AI_SERVICE_WORK_DIR=../AI
```

Vào mục Edit Configurations -> Chọn Evironment variables -> Thêm file .env vừa tạo

### 4. Chạy nhanh bằng file `.bat` (khuyến nghị)

Repo có sẵn **4 file script ở thư mục gốc** — chỉ cần **double-click**, không phải gõ lệnh:

| File | Chạy gì | Cần cài trước |
| :--- | :--- | :--- |
| `run-backend.bat` | Backend Spring Boot — cổng **8080** | **JDK 21** + biến môi trường `JAVA_HOME` |
| `run-frontend.bat` | Frontend Next.js — cổng **3000** | **Node.js 20+** |
| `run-frontend-clean.bat` | Như trên nhưng **xóa `.next` + `node_modules`** rồi cài lại | **Node.js 20+** |
| `run-ai.bat` | AI Service (FastAPI) — cổng **8000** | **Python 3.10+** |

Script sẽ tự kiểm tra môi trường, tự chạy `npm install` nếu chưa có `node_modules`, và giữ cửa sổ lại khi có lỗi để bạn đọc thông báo.

> **Ghi chú cho `run-ai.bat` — cần tải thư viện về máy:**
> Lần chạy **đầu tiên** script sẽ tự tạo môi trường ảo riêng `Code\AI\.venv` (khoảng 50 MB) và **tải các thư viện cần thiết** (fastapi, uvicorn, pydantic, httpx, python-dotenv…) về máy. Vì vậy lần đầu **bắt buộc có kết nối Internet** và mất khoảng **1–2 phút**. Các lần sau chạy gần như tức thì vì đã dùng lại `.venv`.
> Khi `requirements.txt` có thư viện mới, cài lại bằng: `run-ai.bat reinstall`.
> Có thể bỏ qua bước này nếu không dùng tính năng AI Service.

> **Ghi chú cho `run-backend.bat`:** script cần biến môi trường `JAVA_HOME`. Nếu máy chưa có, mở PowerShell chạy 1 lần (thay bằng đường dẫn JDK 21 thật trên máy bạn):
>
> ```powershell
> [Environment]::SetEnvironmentVariable('JAVA_HOME', 'C:\Program Files\Eclipse Adoptium\jdk-21.0.12.8-hotspot', 'User')
> ```
>
> rồi **mở lại terminal**. Kiểm tra bằng: `echo $env:JAVA_HOME`

**LƯU Ý:** 
- Nếu chạy script mà báo lỗi `JAVA_HOME` hoặc `node_modules`/`.next` chưa tồn tại, hãy kiểm tra lại các bước cài đặt môi trường trước khi chạy lại.
- Nếu chạy file .bat không được, hãy thử chạy thủ công bằng IDE hoặc dòng lệnh (xem mục 5. Backend và 6. Frontend).

### 5. Backend (cách chạy thủ công)

- Click chuột phải vào thư mục `HbdtApplication.java`. Chọn vào `Run 'HbdtApplication.main()'`
- Hãy đảm bảo rằng bạn đã có đủ các thông tin cho file .env và MySQL đang hoạt động

### 6. Frontend (cách chạy thủ công)

- Chuyển đường dẫn sang file frontend (`Code\Client\src\frontend`)
```text
cd ..Code\Client\src\frontend
```

- Cấu hình môi trường (tùy chọn) & tải thư viện npm
```text
cp .env.example .env.local    # Tùy chỉnh API URL nếu cần (mặc định đã trỏ sẵn localhost:8080)
npm install
```

- Chạy frontend
```text
npm run dev
```

- Web được chạy ở:
  * Local: http://localhost:3000/
  * Network: http://[IP_ADDRESS]/
> Lưu ý: Trang đăng nhập vào Manager/Owner/Employee được chạy ở url `http://localhost:3000/login` còn trang Admin được chạy ở url `http://localhost:3000/admin/login`.
> Cần chọn đúng trang đăng nhập để tránh bị báo lỗi 404 hoặc không tìm thấy trang, nếu không thấy thì xóa các file trong thư mục `.next` và `node_modules` rồi chạy lại `npm install`.
> Thay vì xóa tay, có thể double-click `run-frontend-clean.bat` ở thư mục gốc — script làm đúng các bước này và hỏi xác nhận trước khi xóa.

### 7. AI Service (cần cho tính năng AI tạo đơn nháp)

```text
cd Code/AI
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

- Kiểm tra service đang sống: `curl http://localhost:8000/health`
- Kiểm tra đã cấu hình B.ai: `curl http://localhost:8000/api/v1/ai/ready` (trả `503 BAI_NOT_CONFIGURED` nghĩa là thiếu `BAI_API_KEY` hoặc `BAI_MODEL`)
- **Cơ chế Heuristic Fallback (Demo & Offline Resilience)**: Hệ thống tích hợp sẵn bộ phân tích heuristic tiếng Việt (`AI_ENABLE_HEURISTIC_FALLBACK=true`). Khi chưa cấu hình API key hoặc nhà cung cấp LLM ngoại tuyến/hết hạn mức, dịch vụ AI vẫn tự động trích xuất thông tin đơn hàng (sản phẩm, số lượng, quy cách, khách hàng, ghi nợ/tiền mặt) giúp quá trình demo POS diễn ra 100% trơn tru.
- Service hiện chỉ nhận **văn bản**, chưa hỗ trợ nhận diện giọng nói (STT).
- Backend có thể tự khởi động service này khi `AI_SERVICE_AUTO_START=true`.
- Tài liệu chi tiết: [docs/ai-design/ai-service-guide.md](docs/ai-design/ai-service-guide.md), [docs/installation-guide/installation-guide.md](docs/installation-guide/installation-guide.md).

### 8. Cấu hình & Kiểm thử Cổng thanh toán SePay (Tự động gia hạn)

Hệ thống tích hợp cổng thanh toán SePay hỗ trợ tạo mã VietQR động và nhận diện giao dịch chuyển khoản tự động qua Webhook / IPN:

- **Biến môi trường trong `Code/Server/.env`:**
  ```properties
  SEPAY_MERCHANT_ID=SP-TEST-NLB7A395
  SEPAY_SECRET_KEY=spsk_test_4hP4UGF9NSNY5Hjyt8mbVcT8P2wWEBNS
  SEPAY_ACCOUNT_NUMBER=107882760609
  ```
- **Kết nối ra Internet cho Webhook khi chạy local:**
  Để nhận webhook từ SePay Dashboard (`my.sepay.vn`) về máy tính cục bộ, sử dụng Cloudflare Tunnel:
  ```powershell
  cloudflared tunnel --url http://localhost:8080
  ```
- **Cấu hình trên SePay Dashboard (`my.sepay.vn`):**
  * Điền Webhook URL: `https://<your-tunnel-domain>/api/sepay/webhook`
  * Auth Type: `API Key` (Header: `Authorization: Apikey <SEPAY_SECRET_KEY>`)
  * Kiểm tra tính khả dụng: `GET /api/sepay/webhook/health` (trả `200 OK`)
- **Kiểm thử Webhook tự động gia hạn:**
  Gửi payload chuyển khoản giả lập với cú pháp `HBDT RENEW <businessId> <months>`:
  ```bash
  curl -X POST http://localhost:8080/api/sepay/webhook \
    -H "Content-Type: application/json" \
    -H "Authorization: Apikey spsk_test_4hP4UGF9NSNY5Hjyt8mbVcT8P2wWEBNS" \
    -d "{\"gateway\":\"VietinBank\",\"accountNumber\":\"107882760609\",\"transferType\":\"in\",\"transferAmount\":399000,\"content\":\"HBDT RENEW 1 1\",\"referenceCode\":\"FT-DEMO-01\"}"
  ```
  Hệ thống tự động kích hoạt gói `ACTIVE`, cộng thêm ngày hết hạn `endDate`, sinh hóa đơn `service_invoices` (PAID) và frontend tự động cập nhật thời gian thực qua polling (`{ skipCache: true }` mỗi 3s/lần, giới hạn 10 phút).
- **Tính năng bảo mật & độ tin cậy Webhook:**
  * **Xác thực số tài khoản thụ hưởng:** Tự động đối chiếu `payload.accountNumber` với `SEPAY_ACCOUNT_NUMBER=107882760609`; bỏ qua và ghi log nếu số tài khoản nhận không khớp.
  * **Chống lỗi Webhook Retry:** Webhook controller luôn phản hồi HTTP `200 OK` (kèm trạng thái trong body) để ngăn SePay gửi lại 7 lần gây quá tải.
  * **Tự phục hồi dữ liệu gói:** Tự động tạo bản ghi Subscription mới cho `businessId` nếu hộ kinh doanh đăng ký lần đầu thanh toán qua SePay chưa có gói trong CSDL.
  * **Đồng bộ cú pháp Onboarding & Quản lý:** Cú pháp định danh chuẩn `HBDT RENEW <businessId> <months>` được áp dụng thống nhất từ trang Onboarding đến trang Đổi gói cước.
- **Hệ thống Bypass Key (Mã ưu đãi 100%):**
  Admin có thể tạo mã Bypass Key (20 ký tự chữ và số) tại `/admin/bypass-keys` để kích hoạt hoặc thử nghiệm gói dịch vụ mà không cần giao dịch ngân hàng.

### 9. Thử nghiệm API với Swagger UI & Postman Collection

Backend tích hợp sẵn tài liệu tương tác chuẩn **OpenAPI 3.0** và **Spring Boot Actuator**:

- **Swagger UI Interactive Documentation:**
  * Truy cập trực tiếp tại: `http://localhost:8080/swagger-ui.html`
  * JSON OpenAPI v3: `http://localhost:8080/v3/api-docs`
  * Hỗ trợ nút **Authorize** nhập mã JWT Bearer token để test trực tiếp hơn 100+ endpoints (chia nhóm: Public & Auth, Chủ hộ Owner, Nhân viên Employee, Quản lý Manager, Quản trị Admin, Kế toán TT88).
- **Trạng thái Sức khỏe Hệ thống (Actuator Healthcheck):**
  * Sức khỏe hệ thống & CSDL MySQL: `GET http://localhost:8080/actuator/health` (trả về trạng thái `{"status":"UP"}`).
  * Thông tin runtime môi trường: `GET http://localhost:8080/actuator/info`.
- **Bộ sưu tập Postman Collection:**
  * Import file Collection: [`docs/api/hbdt-api.postman_collection.json`](docs/api/hbdt-api.postman_collection.json)
  * Import file Environment: [`docs/api/hbdt-local.postman_environment.json`](docs/api/hbdt-local.postman_environment.json)
  * Thiết lập sẵn các mẫu request: Đăng nhập tự động lưu `{{token}}`, Bán hàng POS, Nhập kho, Xuất sổ thuế S1/S2/S4, Giả lập SePay Webhook.

---

<p align="center">
  <b>Đồ án môn Lập Trình Java ☕︎</b>
</p>
