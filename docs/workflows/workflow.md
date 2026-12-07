# WORKFLOW TỔNG QUÁT (END-TO-END)

## 1. Luồng Đăng ký, Thanh toán SePay / Bypass Key & Thiết lập Cửa hàng

![HBDT Onboarding & SePay Payment Workflow](../diagrams/hbdt-onboarding-sepay-workflow.svg)

---

## 2. Luồng Bán hàng POS, AI Draft Order & Kế toán Thông tư 88

![HBDT POS, AI Draft Order & Circular 88 Bookkeeping](../diagrams/hbdt-pos-ai-accounting-workflow.svg)

> **Phạm vi đã triển khai vs. thiết kế mở rộng:**  
> - **Đã chạy thực tế:** Kênh tại quầy (POS), ô nhập câu văn bản AI (B.ai + Heuristic Regex Fallback), thanh toán VietQR SePay + Bypass Key, ghi sổ Thông tư 88 & Tax Engine 2026.  
> - **Mức thiết kế mở rộng:** Channel Adapter (Zalo OA / tổng đài) và nhận diện giọng nói STT (xem §4.4 của [Architecture Design Document](../architecture-design/architecture-design-document.md)).
