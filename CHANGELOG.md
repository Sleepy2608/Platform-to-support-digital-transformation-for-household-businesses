# Changelog

Notable changes to the HBDT Platform (Platform to Support Digital Transformation for Household Businesses) are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Planned
- Offline-first IndexedDB sync for the POS terminal during internet downtime.
- Multi-currency checkout adapter for cross-border retail.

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
