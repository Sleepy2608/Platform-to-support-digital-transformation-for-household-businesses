# Changelog

Notable changes to the HBDT Platform (Platform to Support Digital Transformation for Household Businesses) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned
- Multi-currency checkout adapter for cross-border retail.

## [1.2.0] - 2026-12-28

### Added

#### AI Service, RAG Q&A, Voice-to-Text (STT) & Evaluation
- Grounded BM25/RRF/MMR RAG Q&A endpoint (`/api/v1/ai/ask`) with related source suggestions, opt-in `general_knowledge` fallback, and guardrails for prompt injection, profanity, off-topic queries, and fallback taxonomy (`a772053`, `039c51e`, `da57e99`, `4d67c1c`).
- Vietnamese Voice-to-Text (STT) pipeline end-to-end: FastAPI transcription and readiness endpoints (`/api/v1/ai/transcribe`, `/api/v1/ai/stt-ready`), Spring Boot `/api/ai/transcribe` proxy with STT health status, and microphone capture inside `AiOrderInput` (`602b0d2`, `e5f01a1`, `3532895`).
- 40-case Vietnamese order extraction evaluation dataset (`Code/AI/tests/eval_orders_vi.json`) covering abbreviations, unaccented text, multiple packaging units, negated debt, and edge cases, with CLI runner (`Code/AI/scripts/eval_orders.py`) and schema tests (`12531b2`).
- Canonical system knowledge base ([`docs/ai-design/system-knowledge-base.md`](docs/ai-design/system-knowledge-base.md)) derived from Graphify with automated consistency tests verifying documented routes match the FastAPI app (`f7a6e57`, `7b7dac7`).

#### Offline POS, Caching & Admin Analytics
- Idempotent IndexedDB offline order queue and sync engine for the POS terminal during internet downtime (`00423e3`).
- Optional Redis cache manager using ADR-006 TTLs with automatic in-memory fallback when Redis is not configured (`f7fda0a`).
- Paid subscription revenue KPI and per-plan breakdown endpoint (`GET /api/platform/analytics/subscription-revenue`) with real `newSubscriptions` counts from the `subscriptions` table on `/admin/analytics` (`3186aa9`).

#### i18n Workspace Display Settings
- Shared `WorkspaceSettingsView` component, dedicated `/admin/settings` and `/manager/settings` pages, Display Settings tabs in Owner and Employee portals, and `0đ`/system-label localization with regression tests (`6c1a84e`, `7538500`, `8cef256`, `49f39d5`, `40fc0b9`, `ff68e50`).

#### CI/CD & Automated Testing
- MySQL 8.0 integration tests for Order, Inventory, and Debt transactions with a dedicated `backend-mysql-it` CI service job (`23187d0`).
- Playwright E2E smoke test suite and manual workflow (`.github/workflows/e2e.yml`) (`05f9eac`).
- Code coverage reporting (JaCoCo, Node `--experimental-test-coverage`, Python `coverage`), Docker Compose image build validation, `npm audit`, Gitleaks secret scanning, docs `paths-ignore`, and FastAPI `test_api.py` (`5c54d4a`).

#### Documentation & Diagrams
- Dual-theme dark/light Archify SVG diagram suite (15 pairs covering architecture, workflow, UML, sequence, lifecycle, dataflow, tree, and timeline), monochrome slate light-theme palette, synced READMEs/documentation index, and updated final reports (`19283a3`, `4b7be3c`, `aaaa104`, `21ebd88`, `cc89c28`, `4d99d20`).

### Changed
- Consolidated `/api/ai/health` into a single `/api/v1/ai/ready` call (falling back to `/api/v1/ai/stt-ready` only on `503`), added debug logging for invalid audio MIME types, and synced `system-knowledge-base.md` with the new subscription revenue endpoint (`b73f570`).
- Simplified Admin UI to remove decorative AI-slop chrome, sparkles, pulsing badges, and unused `Users`/`FileCog` imports (`627cb75`, `fa74ca0`).
- Updated `run-ai.bat` to auto-detect existing `Code\AI\venv` and display current `.env`/endpoint hints; aligned `run-frontend.bat` Node recommendation to Node 22 (`e1554f2`).
- Untracked the internal `.plan/` directory from the repository (`05327c3`).

### Fixed
- Stabilized `VI | EN` layout widths and tab grids across `Navbar`, `LanguageToggle`, role sidebars, account settings, revenue/customer tabs, onboarding stepper, admin feedback tabs, and manager headers (`90f70b4`, `4e81a7e`, `97cbf1f`, `d87bfbc`, `beb5982`, `20bf6bb`, `4cde180`, `b241e83`, `9d0436a`).
- Unified English currency suffix to `đ` and localized tax groups, subscription plans, notifications, upgrade modal, and system login errors (`57d1ef1`, `f54f1de`, `3a2e341`, `281f5da`, `860040b`, `8c64fae`, `a23c4d6`).
- Resolved `@typescript-eslint/no-explicit-any` errors and enforced blocking ESLint checks in CI (`0786611`).
- Added null guards and warning logs for unknown enum values in `FeedbackService` (`1551697`).

### Security
- Hardened AI prompt-injection defenses with delimiter escaping (`<user_order_text>`, `<report_data>`), Unicode-decoded output leak checks, and response-size caps (`e2e1dce`, `7b7dac7`).
- Rejected empty and oversized JWT tokens (`> 4096` chars) before parsing in `JwtTokenProvider` (`6b93456`).
- Cleaned up synthetic test secret pattern in `JwtTokenProviderTest` and added exact Gitleaks fingerprints in `.gitleaksignore` for synthetic RAG unit test keys (`bf4815c`, `caa84db`).

## [1.1.0] - 2026-12-21

### Added

#### Bilingual Internationalization (`VI | EN`)
- Lightweight zero-dependency i18n core (`app/lib/i18n/`) powered by `useSyncExternalStore` with `localStorage` persistence (`hbdt-locale`), cross-tab synchronization, `<html lang="vi|en">` and `document.title` sync, parameter interpolation (`{{param}}`), and locale-aware number/date/currency formatters (`vi-VN` / `en-US`, `₫` / `VND`).
- Accessible light/dark `VI | EN` `LanguageToggle` component integrated into the public `Navbar`, all authentication pages (`/login`, `/register`, `/forgot-password`, `/verify-email`, `/admin/login`), onboarding header, and all 4 role portals (`Owner`, `Employee`, `Manager`, `Admin`) for desktop and mobile.
- Full VI/EN localization across all 56 pages, 6 layouts, 3 system pages (`error`, `loading`, client-extracted `NotFoundClient` preserving 404 metadata), and ~40 shared components (Fast Sales POS, AI Order Input, Cart Drawer, Payment & SePay QR modals, Inventory & S2-HKD Bookkeeping, Circular 88 Revenue Ledger, Platform Analytics, Coupons, and Legal/Consent modals).
- Backward-compatible optional `locale` support across `legal-content.ts`, `sales-invoice-pdf.ts` (bilingual PDF invoice export), `qrDownload.ts`, `apiClient.ts`, and inventory/debt ViewModels.
- Automated unit tests and static regression guards (`tests/i18n.test.ts`, `npm run test:i18n`) verifying 100% dictionary key parity, zero hardcoded `'vi-VN'` formatting calls in `.tsx` files, and `LanguageToggle` presence across all portals (`114/114` frontend tests passing, `58/58` Next.js production build routes).

#### Documentation
- Added comprehensive i18n architecture and developer guide ([`docs/system-implementation/i18n-guide.md`](docs/system-implementation/i18n-guide.md)).
- Updated all 4 role user guides (`owner`, `employee`, `manager`, `admin`) and [`docs/user-guides/README.md`](docs/user-guides/README.md) with `VI | EN` instructions and fixed broken local `file:///` links.
- Added i18n system test cases `TC46`–`TC50` in [`docs/testing-documents/test-cases.md`](docs/testing-documents/test-cases.md) (50/50 passed) and updated [`docs/README.md`](docs/README.md), [`README.md`](README.md), and [`README.en.md`](README.en.md).

## [1.0.0] - 2026-11-21

### Added

#### Core Business and Fast Sales POS
- Fast Sales POS terminal (`/employee/orders/new`) with product search, cart drawer, live total calculation, and customer assignment.
- PDF invoice export with business metadata, tax codes, line items, and store branding.
- Customer debt tracker (`/owner/customers`) covering partial payments, store credit, debt increases, payments, and running balances.

#### AI Ordering Microservice (FastAPI / Python 3.12)
- Order parsing endpoint (`/api/v1/ai/parse-order`) turning Vietnamese text messages into structured order drafts via B.ai (`qwen3.8-flash`) without writing directly to the database.
- Heuristic regex fallback parser (`src/services/heuristic_parser.py`) supporting 30+ packaging units, Vietnamese number words (`hai`, `ba`, `nửa`), decimal quantities (`2,5`), customer mentions, and payment terms when no LLM is available.
- Bookkeeping draft endpoint (`/api/v1/ai/draft-bookkeeping`) generating summary notes and alerts from backend ledger figures.

#### Circular 88/2021/TT-BTC Accounting and Tax Engine
- Automated export (CSV/Excel/PDF) for `S1-HKD` (sales revenue), `S2-HKD` (materials and inventory), and `S4-HKD` (tax and budget obligations).
- Tax policy engine for 2026 calculating VAT and PIT across the 500M, 3B, and 50B VND revenue tiers with rule versioning.
- Ledger review workflow allowing owners and managers to review, edit inline, reject with comments, and sign off reports.

#### Inventory and Warehouse
- Multi-unit conversion and stock import (`/owner/products/stock-import`), such as 1 box = 24 cans, with purchase cost and supplier tracking.
- Stock deduction on order confirmation, restoration on cancellation, manual adjustment modal, and low-stock threshold alerts.

#### Payment and Webhook
- SePay integration for dynamic VietQR generation with embedded transfer codes, amount checks, and webhook reconciliation.
- Payment interface separated so other gateways or local test mocks can be plugged in.

#### Observability and API Docs
- OpenAPI 3.0 and Swagger UI (`/swagger-ui.html`, `/v3/api-docs`) via Springdoc with grouped API definitions (`public`, `owner`, `employee`, `manager`, `admin`) and JWT Bearer auth.
- Spring Boot Actuator endpoints (`/actuator/health`, `/actuator/info`) for container health checks.
- Postman Collection v2.1 and local environment in `docs/api/` with automatic JWT token capture.

#### Frontend Resiliency and PWA
- Global App Router error boundary (`app/error.tsx`) with retry, reload, and expandable error details.
- Custom 404 page (`app/not-found.tsx`) with navigation shortcuts.
- Suspense loader (`app/loading.tsx`) with skeleton placeholders during route transitions.
- Web App Manifest (`app/manifest.ts`) allowing desktop and mobile browsers to install the POS as a standalone app.
- Frontend environment template (`.env.example`).

#### DevOps and CI/CD
- GitHub Actions workflow (`.github/workflows/ci.yml`) running Backend Maven tests, Frontend tests/typecheck/build, AI Service compile/unittest, and Docker Compose validation.
- Four-service `docker-compose.yml` for MySQL 8.0, Spring Boot 3.3, Next.js 16, and FastAPI AI Service with healthchecks.

### Changed
- Changed the repository license from GNU AGPLv3 to MIT (`LICENSE`).
- Added English documentation ([`README.en.md`](README.en.md)) alongside [`README.md`](README.md).

### Security
- Role-based access control and multi-tenant isolation across four roles: `ADMINISTRATOR`, `MANAGER`, `BUSINESS_OWNER`, and `EMPLOYEE`.
- API keys, JWT secrets, and database credentials are read from `.env` files instead of source code, and error responses strip provider secrets.
