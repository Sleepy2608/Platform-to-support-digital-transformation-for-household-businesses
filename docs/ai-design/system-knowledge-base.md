# HBDT Platform: AI System Knowledge Base

> **Muc dich:** Day la nguon kien thuc chuan duy nhat (single source of truth) de AI tro ly, lap trinh vien va he thong RAG tra cuu **truoc tien** khi nguoi dung hoi bat ky cau hoi nao ve nen tang **HBDT Platform**.
>
> **Quy tac tra loi bat buoc cho AI khi dung tai lieu nay:**
> 1. Uu tien doi chieu thong tin trong tai lieu nay truoc khi suy doan hoac quet lai toan bo ma nguon.
> 2. Chi khang dinh tinh nang da co trong muc "Da trien khai"; voi tinh nang chua lam hoac ngoai pham vi, phai noi ro la chua ho tro.
> 3. Khong tu bia gia tien, ty le thue, quy dinh phap ly, API endpoint hoac du lieu khach hang.
> 4. Moi nghiep vu ghi du lieu (chot don, tru kho, cong no, bao cao thue) do **Spring Boot Backend** va **con nguoi duyet** thuc hien, khong phai AI.

---

## 1. Tong quan he thong

- **Ten du an (EN):** Platform to Support Digital Transformation for Household Businesses (`HBDT Platform`)
- **Ten du an (VN):** Nen tang ho tro chuyen doi so cho ho kinh doanh
- **Doi tuong phuc vu:** Ho kinh doanh ca the va cua hang ban le truyen thong tai Viet Nam (vat lieu xay dung, kim khi, tap hoa), thuoc Nhom 1 / Nhom 2 theo Quyet dinh 3389/QD-BTC (2025).
- **Bai toan giai quyet:** Thay the so tay / file Excel thu cong bang nen tang web chay duoc tren dien thoai thong minh (POS nhanh, ton kho da don vi tinh, cong no khach hang, don nhap AI, so ke toan Thong tu 88/2021/TT-BTC, va goi thue bao SaaS thanh toan VietQR/SePay).
- **Phien ban hien tai:** `v1.0.0` (MIT License).
- **Nguyen tac thiet ke cot loi:**
  - **Human-in-the-loop:** AI chi tao don nhap `PENDING` va nhan xet bao cao; chu ho / nhan vien luon duyet truoc khi ghi so chinh thuc.
  - **Multi-tenancy isolation:** Moi ho kinh doanh la mot tenant doc lap; `businessId` luon suy ra tu JWT qua `BusinessContextService`, khong tin `businessId` tu client hoac AI.
  - **Fallback thu cong:** Khi AI hoac STT khong kha dung, POS va quy trinh nhap don tay van hoat dong binh thuong.

---

## 2. Kien truc ky thuat & Thong so Graphify

- **Mo hinh:** 3-tier Layered Architecture + Modular Monolith (Spring Boot) + AI Microservice doc lap (Python FastAPI).
- **Cong dich vu mac dinh:**
  - Frontend (`Next.js 16` / `React 19` / `TypeScript` / `Tailwind CSS 4`): `:3000`
  - Backend (`Spring Boot 3.3` / `Java 21` / `Maven`): `:8080`
  - AI Microservice (`FastAPI` / `Python 3.12`): `:8000`
  - Database (`MySQL 8.0` / InnoDB / `utf8mb4`): `:3306` (`household_business_platform`)
  - Cache tuy chon (`Redis`, `ADR-006`): `:6379` (mac dinh `app.cache.redis.enabled=false`, fallback `ConcurrentMapCacheManager`)
- **Thong so Graphify AST gan nhat (`.graphify/README.md`):**
  - `730` files trong `GRAPH_REPORT.md` goc (`5.003` nodes, `17.929` edges, `195` communities; ban AST cap nhat tren may local truoc do dat `5.460` nodes, `19.714` edges, `184` communities).
  - **God Nodes trung tam cua Backend:** `ApiResponse` (wrapper JSON chuan), `BadRequestException`, `UserRepository`, `User`, `ResourceNotFoundException`, `BusinessContextService`, `ProductRepository`, `Subscription` / `SubscriptionService`.
  - **God Nodes cua Frontend:** `react`, `lucide-react`, `apiClient.ts`.
- **So do truc quan (15 so do dual-theme Dark + Light SVG):** Xem `docs/diagrams/README.md`.

---

## 3. Vai tro & Phan quyen (RBAC 4 cap)

| Vai tro | Quyen han chinh | Khu vuc UI |
| :--- | :--- | :--- |
| `ADMIN` | Quan ly tai khoan toan he thong, goi SaaS, feature flags (`FeatureGate`), coupon, mau bao cao TT88, cau hinh AI, analytics toan san, seed data | `/admin/*` (dang nhap rieng tai `/admin/login`) |
| `MANAGER` | Duyet ho so ho kinh doanh, doi soat hoa don dich vu (`ServiceInvoice`), quan ly coupon, xem analytics va phan hoi | `/manager/*` |
| `BUSINESS_OWNER` (`OWNER`) | Toan quyen trong tenant cua minh: san pham, kho, khach hang, cong no, don hang, nhan vien, doanh thu, phe duyet so ke toan TT88, gia han goi SaaS | `/owner/*` |
| `EMPLOYEE` | Ban hang nhanh POS, lap don, in hoa don, tra cuu ton kho/khach hang, dung AI tao don nhap va xac nhan/tu choi don nhap | `/employee/*` |
| Khach hang | Khong co tai khoan dang nhap; tuong tac qua quay hoac Zalo/dien thoai | Khong co |

---

## 4. Cac phan he Backend (`Code/Server/src/main/java/com/hbdt/`)

| Package | Chuc nang chinh |
| :--- | :--- |
| `accounting` | So sach ke toan Thong tu 88/2021/TT-BTC (`S1-HKD` doanh thu, `S2-HKD` kho, `S4-HKD` nghia vu thue), xuat Excel (Apache POI) / PDF (OpenPDF) |
| `admin` | Quan tri tai khoan Admin/Manager/Owner, ho so Admin, mau bao cao |
| `ai` | Cau noi HTTP toi FastAPI (`AiController`, `AiService`, `AiExtractionClient`, `AiServiceProcessManager`) |
| `analytics` | Thong ke tang truong va hieu nang nen tang (`GET /api/platform/analytics`, `GET /api/platform/analytics/details`, `GET /api/platform/analytics/subscription-revenue` tong hop doanh thu hoa don `PAID` theo goi va dem that `newSubscriptions` tu bang `subscriptions`) |
| `announcement` | Thong bao toan he thong tu Admin |
| `auth` | Dang nhap, dang ky, JWT (`JwtTokenProvider`, gioi han do dai `<= 4096` ky tu, access `15m`, refresh `7d`), OTP email |
| `common` | `ApiResponse`, `PageResponse`, `GlobalExceptionHandler`, `JwtAuthenticationFilter`, `AuditLoggingFilter`, `GeoReferenceStore`, `ImageStorageService` |
| `config` | `SecurityConfig`, `CorsConfig`, `OpenApiConfig` (Swagger `/swagger-ui.html`), `CacheConfig` (Redis tuy chon + fallback in-memory), Seeder |
| `consent` | Dong thuan dieu khoan dich vu, chinh sach bao mat va TT88 |
| `coupon` | Quan ly va ap dung ma giam gia goi SaaS |
| `customer` | Danh ba khach hang, han muc no, lich su mua hang |
| `debt` | So cong no, thu no tung phan, dao no (`VOID`) khi huy don; `debt_transactions` la SSOT |
| `employee` | Ho so va cap nhat thong tin nhan vien |
| `entitlement` | Phan quyen tinh nang theo goi (`@RequireFeature`, `FeatureEntitlementInterceptor`, `SubscriptionExpiryScheduler`) |
| `entity` | 40+ JPA Entities & Enums (`User`, `BusinessProfile`, `Subscription`, `Product`, `SalesOrder`, `StockImport`, `DebtTransaction`, `AiOrderDraft`, ...) |
| `feedback` | Tiep nhan, phan loai, tra loi va luu lich su phan hoi (log canh bao khi enum cu khong hop le) |
| `imports` | Nhap hang loat san pham tu Excel/CSV kem bao cao loi |
| `inventory` | Ton kho thuc te, nhap kho (`StockImport`), dieu chinh kho, canh bao ton thap, so kho |
| `manager` | Nghiep vu Manager giam sat chu ho |
| `notification` | Thong bao in-app va streaming thoi gian thuc qua SSE (`SseEmitter`) |
| `order` | Don hang ban le (`SalesOrder`), ban hang POS, tu dong ghi so ban hang |
| `owner` | Nghiep vu Chu ho (doi goi, quan ly nhan vien, duyet bao cao) |
| `payment` | Lich su thanh toan va trang thai thanh toan |
| `pricing` | Bang gia si/le va quy tac tinh gia theo don vi |
| `product` | San pham, danh muc, don vi tinh da cap, `BusinessContextService` |
| `repository` | 38 Spring Data JPA Repositories |
| `revenue` | So doanh thu ban hang, bieu do doanh thu theo ngay/tuan/thang, mat hang ban chay |
| `seed` | Sao luu va khoi phuc du lieu mau co ma hoa |
| `sepay` | Webhook/IPN SePay (`POST /api/sepay/webhook`), kiem tra API Key, STK nhan, idempotency theo `txnId`, tu kich hoat/gia han `Subscription` va sinh `ServiceInvoice` |
| `subscription` | Vong doi goi SaaS (`PENDING_PAYMENT` -> `ACTIVE` -> `EXPIRED`/`CANCELLED`), `ServiceInvoice` |

---

## 5. Cac phan he Frontend (`Code/Client/src/frontend/app/`)

- **Cong khai & Auth:** `/`, `/login`, `/register`, `/verify-email`, `/forgot-password`, `/onboarding/business-profile`, `/onboarding/package-selection`.
- **Owner (`/owner`):** dashboard, `account`, `account/subscription`, `account/change-plan`, `fast-sales`, `orders/new`, `orders/history`, `products`, `products/stock-import`, `inventory`, `inventory-alerts`, `customers`, `employees`, `revenue`, `reports`, `feedback`.
- **Employee (`/employee`):** `fast-sales`, `orders/new`, `orders/history`, `inventory`, `inventory-alerts`, `customers`, `revenue`.
- **Manager (`/manager`):** `invoices`, `coupons`, `analytics`, `feedback`.
- **Admin (`/admin`):** `login`, `accounts`, `subscription-plans`, `coupons`, `features`, `report-templates`, `analytics`, `seed`, `profile`.
- **Thu vien cot loi (`app/lib/`):**
  - `apiClient.ts`: HTTP client kem JWT refresh tu dong, dong bo tab qua `BroadcastChannel`, tuy chon `skipCache: true`.
  - `voiceToText.ts`: Ho tro 2 che do thu am tieng Viet (`browser` SpeechRecognition `vi-VN` va `server` MediaRecorder -> `/api/ai/transcribe`).
  - `offlinePosQueue.ts`: Hang doi don hang offline bang IndexedDB (`hbdt_offline_pos`), enqueue idempotent theo `clientOrderId`, luu snapshot danh muc, sync tuan tu va danh dau `CONFLICT` khi loi nghiep vu.
  - `useEntitlement.ts`: Kiem tra quyen truy cap tinh nang theo goi cuoc.
- **PWA & Resiliency:** `app/manifest.ts`, `app/error.tsx`, `app/not-found.tsx`, `app/loading.tsx`.
- **E2E Smoke Test:** `playwright.config.ts` va `e2e/pos-smoke.spec.ts` (workflow thu cong `.github/workflows/e2e.yml`).

---

## 6. AI Microservice (`Code/AI/`) & Bao mat Prompt Injection

- **Endpoints (bao ve bang `X-API-Secret` voi `secrets.compare_digest`):**
  - `GET /health`: Kiem tra service song (khong bao da cau hinh LLM).
  - `GET /api/v1/ai/ready`: Kiem tra cau hinh B.ai (tra kem `stt_configured`, `live_verified: false`).
  - `GET /api/v1/ai/stt-ready`: Kiem tra cau hinh STT.
  - `POST /api/v1/ai/parse-order`: Trich xuat don hang tieng Viet tu van ban (`<= 4000` ky tu) qua B.ai (`qwen3.8-flash`) hoac fallback sang `heuristic_parser.py` khi `AI_ENABLE_HEURISTIC_FALLBACK=true`.
  - `POST /api/v1/ai/transcribe`: Nhan file am thanh (`<= 5MB`, dinh dang webm/ogg/wav/mp3/m4a/mp4/flac/aac), goi STT OpenAI-compatible (`/audio/transcriptions`), chi ho tro tieng Viet (`vi`/`vi-vn`).
  - `POST /api/v1/ai/draft-bookkeeping`: Viet nhan xet ngan tu so lieu bao cao da duoc backend tinh san (chi `OWNER`).
  - `POST /api/v1/ai/ask`: Hoi dap co trich dan nguon dua tren `docs/ai-design/system-knowledge-base.md` (BM25 tieng Viet co trong so bigram/khong dau + IDF coverage + TF-IDF cosine + RRF + MMR, fail-closed `INSUFFICIENT_CONTEXT` khi thieu context; tach biet hoan toan khoi `/parse-order`).
- **Phong thu Prompt Injection & Chong lo Secret:**
  - Zero DB access trong `Code/AI`: moi proposal deu di qua `AiService` cua Spring Boot va cho con nguoi duyet.
  - Boc input khong tin cay trong delimiter `<user_order_text>...</user_order_text>` (escape `<`/`>` thanh `&lt;`/`&gt;`) va `<report_data>...</report_data>` (escape thanh `\u003c`/`\u003e` giu JSON hop le), loai bo ky tu an/zero-width.
  - Output validation 2 tang: Pydantic (`extra="forbid"`, `Literal` enum cung, ep `OTHER` khong duoc co `items`) va Java `AiService.validateExtraction`.
  - Quet chong lo secret/prompt (`_assert_no_secret_or_prompt_leak`): kiem tra ca chuoi goc lan chuoi JSON da giai ma (`\uXXXX`) truoc khi tra ve, fail-closed voi `BAI_INVALID_OUTPUT`.
  - Gioi han kich thuoc phan hoi `MAX_RESPONSE_CHARS = 40000` cho ca `parse_order` va `_complete`.
  - Khong bao gio tra raw error body cua provider ra client.

---

## 7. Thanh toan SePay & Vong doi SaaS Subscription

- **Cu phap chuyen khoan chuan:** `HBDT RENEW <businessId> <months>` (du phong: `HBDT SUB <subId>`, `INV-...`, `(VIP|STANDARD)[-_ ](MONTHLY|YEARLY)`).
- **Luong tu dong:** Frontend mo `PaymentQrModal` -> khach quet VietQR -> SePay gui `POST /api/sepay/webhook` -> Backend xac thuc `Authorization: Apikey`, kiem tra STK nhan, chong trung giao dich (idempotency), kich hoat/cong han `ACTIVE`, sinh `ServiceInvoice` (`PAID`) -> tra HTTP `200 OK` tranh retry storm -> Frontend polling `GET /api/owner/subscriptions/current` (`skipCache: true`, moi 3 giay, timeout 10 phut) va tu dong dong modal.

---

## 8. Quan sat, API Docs & CI/CD

- **Swagger UI / OpenAPI 3.0:** `/swagger-ui.html` va `/v3/api-docs` (co nut JWT Bearer Authorize).
- **Actuator Healthcheck:** `/actuator/health` va `/actuator/info`.
- **Postman Collection v2.1:** `docs/api/hbdt-api.postman_collection.json` va `docs/api/hbdt-local.postman_environment.json`.
- **GitHub Actions (`.github/workflows/ci.yml`):** 6 jobs gom Backend (JUnit 5 + JaCoCo), Backend MySQL 8.0 Integration Tests (`MySqlTransactionIntegrationTest`), Frontend (Node test + coverage + ESLint blocking + `tsc --noEmit` + `next build` + `npm audit` advisory), AI Service (`compileall` + `unittest` + `coverage`), Docker Compose (`config -q` + `build`), va Secret Scan (`gitleaks`).
- **Docker Compose:** 4 containers (`hbdt-mysql`, `hbdt-backend`, `hbdt-ai-service`, `hbdt-frontend`) tren mang `hbdt-network`.

---

## 9. Gioi han & Pham vi chua ho tro (noi ro khi duoc hoi)

- **Chua nap toan van van ban phap luat TT88 vao kho RAG:** Endpoint `POST /api/v1/ai/ask` da ho tro hoi dap co trich dan nguon tren `system-knowledge-base.md`, nhung chua co toan van dieu khoan Thong tu 88/2021/TT-BTC de trich dan cap dieu/khoan. Cau hoi luat gui vao `/parse-order` van chi duoc phan loai `OTHER`.
- **STT & Redis chua duoc verify live tren production:** Unit tests chay mock (`live_verified: false`); can cau hinh `.env` khi bat dich vu that.
- **Chua gan `@Cacheable`/`@CacheEvict` vao tung service nghiep vu cu the** (moi co `CacheConfig` va fallback in-memory).
- **Chua gan banner trang thai offline/nut sync vao UI `FastSalesView`** (moi co module `offlinePosQueue.ts` va unit test).
- **Ngoai pham vi do an:** So `S3/S5/S6/S7-HKD`, ke khai/nop thue dien tu truc tiep co quan thue, phat hanh hoa don dien tu, cham cong/tinh luong.
