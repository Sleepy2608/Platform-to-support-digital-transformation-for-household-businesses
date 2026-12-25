# HBDT Platform Diagrams (Dual-Theme SVG Catalog)

Danh muc toan bo so do kien truc, luong nghiep vu, UML va vong doi he thong cua du an **HBDT Platform**, duoc xuat theo chuan **2 theme song song (Dark + Light)**:

- **Dark theme** (`docs/diagrams/<name>.svg`): dung cho GitHub README va tai lieu Markdown doc truc tiep tren giao dien toi.
- **Light theme** (`docs/diagrams/light/<name>.svg`): dung cho bao cao Word, PDF, LaTeX, slide hoac in an nen sang.

> **Luu y ve pham vi:** So do **Use Case Diagram** (actor hinh nguoi + oval) khong phai loai so do native cua Archify, nen duoc quan ly rieng (Draw.io / Mermaid) neu can bo sung vao bao cao.
>
> **Trang thai kiem chung:** Toan bo 15 so do da vuot qua cong kiem tra tu dong (schema, layout, browser-check). Ban xem xet truc quan bang mat (visual screenshot review) chua duoc thuc hien trong dot xuat nay.

---

## 1. Kien truc he thong & Trien khai (6 so do)

| So do | Loai | Muc dich | Dark SVG | Light SVG |
| :--- | :--- | :--- | :---: | :---: |
| System Architecture | `architecture` | Tong quan kien truc 3 tang, AI Microservice, SePay va multi-tenancy | [Dark](hbdt-system-architecture.svg) | [Light](light/hbdt-system-architecture.svg) |
| C4 Container | `architecture` | Phan ra container Frontend, Backend, AI, MySQL, Nginx va dich vu ngoai | [Dark](hbdt-c4-container.svg) | [Light](light/hbdt-c4-container.svg) |
| Deployment | `architecture` | Mo hinh trien khai Docker Compose, reverse proxy, port va volume | [Dark](hbdt-deployment.svg) | [Light](light/hbdt-deployment.svg) |
| Onboarding & SePay Workflow | `workflow` | Luong dang ky ho kinh doanh, chon goi SaaS va thanh toan SePay | [Dark](hbdt-onboarding-sepay-workflow.svg) | [Light](light/hbdt-onboarding-sepay-workflow.svg) |
| POS, AI & Accounting Workflow | `workflow` | Luong ban hang tai quay, AI tao don nhap va ghi so tu dong | [Dark](hbdt-pos-ai-accounting-workflow.svg) | [Light](light/hbdt-pos-ai-accounting-workflow.svg) |
| AI Fallback Workflow | `workflow` | Co che du phong tu B.ai (Qwen) sang Heuristic Regex Parser | [Dark](hbdt-ai-fallback-workflow.svg) | [Light](light/hbdt-ai-fallback-workflow.svg) |

---

## 2. So do UML & Phan tich ky thuat bo sung (9 so do)

| So do | Loai | Muc dich | Dark SVG | Light SVG |
| :--- | :--- | :--- | :---: | :---: |
| Domain Class Diagram | `class` | Cau truc lop JPA Entity cot loi va quan he multi-tenant | [Dark](hbdt-domain-class.svg) | [Light](light/hbdt-domain-class.svg) |
| Checkout Sequence | `sequence` | Trinh tu ban hang POS, tru kho, ghi cong no va tao so doanh thu | [Dark](hbdt-checkout-sequence.svg) | [Light](light/hbdt-checkout-sequence.svg) |
| SePay Webhook Sequence | `sequence` | Trinh tu thanh toan VietQR, xac thuc Apikey, idempotency va polling 3s | [Dark](hbdt-sepay-webhook-sequence.svg) | [Light](light/hbdt-sepay-webhook-sequence.svg) |
| AI Draft Sequence | `sequence` | Trinh tu phan tich don tieng Viet, fallback va thong bao SSE realtime | [Dark](hbdt-ai-draft-sequence.svg) | [Light](light/hbdt-ai-draft-sequence.svg) |
| Sales Order Lifecycle | `lifecycle` | Vong doi trang thai don hang ban (SalesOrder & PaymentStatus) | [Dark](hbdt-sales-order-lifecycle.svg) | [Light](light/hbdt-sales-order-lifecycle.svg) |
| Subscription Lifecycle | `lifecycle` | Vong doi goi thue bao SaaS (SubscriptionStatus) | [Dark](hbdt-subscription-lifecycle.svg) | [Light](light/hbdt-subscription-lifecycle.svg) |
| Circular 88 Accounting Dataflow | `dataflow` | Luong du lieu tu su kien nghiep vu -> so S1, S2, S4 -> Tax Engine 2026 -> Excel/PDF | [Dark](hbdt-accounting-dataflow.svg) | [Light](light/hbdt-accounting-dataflow.svg) |
| Module Tree | `tree` | Phan ra cau truc module ma nguon (Server, Frontend, AI, Docs) | [Dark](hbdt-module-tree.svg) | [Light](light/hbdt-module-tree.svg) |
| Project Timeline | `timeline` | Tien trinh phat trien do an qua 9 Sprint va cac moc phat hanh | [Dark](hbdt-project-timeline.svg) | [Light](light/hbdt-project-timeline.svg) |

---

## 3. Ghi chu su dung

- Khi nhung vao **Markdown / GitHub**: dung duong dan `docs/diagrams/<name>.svg`.
- Khi chen vao **Word / PDF / LaTeX / Slide**: dung duong dan `docs/diagrams/light/<name>.svg` de dam bao do tuong phan tot tren nen trang.
- File trung gian `.archify/` duoc bo qua qua `.gitignore` va khong commit len repository.
