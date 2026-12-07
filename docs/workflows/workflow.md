# WORKFLOW TỔNG QUÁT (END-TO-END)

## 1. Luồng Đăng ký, Thanh toán SePay / Bypass Key & Thiết lập Cửa hàng

```mermaid
flowchart TD
    A["1. Owner đăng ký qua Public Portal"] --> B["Xác minh OTP Email & điền Hồ sơ HKD"]
    B --> C{"2. Chọn gói dịch vụ"}
    C -->|Gói Miễn phí| D["Kích hoạt trực tiếp gói FREE"]
    C -->|Bypass Key 20 ký tự| E["Giảm 100% & kích hoạt tức thì"]
    C -->|Gói có phí: VietQR SePay| F["Mở PaymentQrModal (HBDT RENEW businessId months)"]
    F --> G["Khách chuyển khoản -> SePay bắn Webhook về Backend"]
    G --> H["Backend gia hạn Subscription & sinh ServiceInvoice PAID"]
    H --> I["Frontend Polling phát hiện ACTIVE & reload UI"]
    D --> J["3. Thiết lập dữ liệu ban đầu"]
    E --> J
    I --> J
    J --> K["Tạo Sản phẩm (đa đơn vị) · Nhập kho (StockMovement) · Tạo Employee"]
```

---

## 2. Luồng Bán hàng POS, AI Draft Order & Kế toán Thông tư 88

```mermaid
flowchart TD
    Start["4. Khách hàng đặt hàng"] --> Channel{"Kênh tiếp nhận"}
    Channel -->|"(a) Tại quầy"| POS["Employee / Owner tạo đơn trực tiếp trên POS"]
    Channel -->|"(b) Văn bản / Tin nhắn"| AI["5. AI Order Service (FastAPI /api/v1/ai/parse-order)"]

    AI --> Parse["B.ai LLM hoặc Heuristic Regex Fallback (Offline)"]
    Parse --> Draft["Match Product/Customer -> Lưu ai_order_drafts (PENDING)"]
    Draft --> Noti["6. Notification Service đẩy thông báo realtime"]
    Noti --> Review["7. Employee / Owner kiểm tra, sửa hoặc xác nhận Draft Order"]

    POS --> Checkout["8. Order & Checkout (Cùng 1 Transaction)"]
    Review --> Checkout

    Checkout --> Effects["Trừ tồn kho · Ghi Payment hoặc Công nợ · Sinh Accounting Entry"]
    Effects --> Invoice["9. In / Xuất hóa đơn PDF"]
    Effects --> Bookkeeping["10. Tự động ghi sổ S1-HKD, S2-HKD, S4-HKD (Thông tư 88)"]
    Effects --> Debt["11. Owner theo dõi báo cáo & thu hồi công nợ (DebtPayment)"]
```

> **Phạm vi đã triển khai vs. thiết kế mở rộng:**  
> - **Đã chạy thực tế:** Kênh tại quầy (POS), ô nhập câu văn bản AI (B.ai + Heuristic Regex Fallback), thanh toán VietQR SePay + Bypass Key, ghi sổ Thông tư 88 & Tax Engine 2026.  
> - **Mức thiết kế mở rộng:** Channel Adapter (Zalo OA / tổng đài) và nhận diện giọng nói STT (xem §4.4 của [Architecture Design Document](../architecture-design/architecture-design-document.md)).
