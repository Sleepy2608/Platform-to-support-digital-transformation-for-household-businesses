# 🤖 AI MICROSERVICE ARCHITECTURE & DIRECTORY MAP (Python/FastAPI)

**Root path:** `Code/AI/src`

---

## 1. Cấu trúc Source Code

| File / Folder | Nhiệm vụ |
| :--- | :--- |
| `main.py` | Điểm khởi động FastAPI service (cổng mặc định: `8000`), định nghĩa CORS và exception handlers. |
| `config.py` | Quản lý biến môi trường (`Settings`): Khóa bảo mật giao tiếp giữa Spring Boot và AI (`AI_SERVICE_API_SECRET`), URL B.ai API, timeout, cờ `AI_ENABLE_HEURISTIC_FALLBACK` (mặc định: `True`). |
| `models.py` | Schema dữ liệu Pydantic (`AiOrderParseRequest`, `ExtractedOrder`, `ExtractedItem`, `AiDemandForecastRequest`, v.v.). |
| `router.py` | Định nghĩa các endpoint API phục vụ Spring Boot backend: `/health`, `/api/v1/ai/ready`, `/api/v1/ai/parse-order`, `/api/v1/ai/draft-bookkeeping`. |
| `services/bai_client.py` | Client giao tiếp với dịch vụ nền tảng B.ai / Qwen để thực hiện tác vụ sinh ngôn ngữ và trích xuất đơn hàng thông minh. |
| `services/heuristic_parser.py` | **Bộ phân tích Regex Heuristic ngoại tuyến**: Trích xuất đơn hàng tiếng Việt theo luật heuristic (số lượng chữ/số, đơn vị tính, tên sản phẩm, đơn giá, ghi chú) mà không cần gọi API LLM bên ngoài. |
| `services/nlp_parser.py` | Phân tích cú pháp ngôn ngữ tự nhiên từ tin nhắn hoặc ghi chú mua hàng của khách. |
| `services/order_builder.py` | Chuyển đổi kết quả trích xuất từ AI thành định dạng `SalesOrder` và `SalesOrderItem` tương thích với Spring Boot. |
| `tests/test_heuristic_parser.py` | Bộ kiểm thử tự động (Unit Tests) kiểm chứng độ chính xác của parser heuristic trên các mẫu câu đặt hàng thực tế của hộ kinh doanh. |

---

## 2. Cơ Chế Chịu Lỗi & Phân Tách Luồng Phân Tích (Resilience & Fallback Architecture)

```
                       POST /api/v1/ai/parse-order
                                    │
                                    ▼
                          Xác thực X-API-Secret
                                    │
                         ┌──────────┴──────────┐
                         │ B.ai đã cấu hình?   │
                         └──────────┬──────────┘
                               Có   │   Không / Lỗi
                        ┌───────────┘          └───────────┐
                        ▼                                  ▼
             Gọi B.ai LLM API                     Heuristic Parser
           (qwen3.8-flash online)             (services/heuristic_parser.py)
                        │                                  │
                   Thành công?                             │
                  ┌─────┴─────┐                            │
               Có │           │ Không (Timeout/Quota)      │
                  ▼           └───────────────────────────►│
          ExtractedOrder JSON                     ExtractedOrder JSON (Fallback)
                  │                                        │
                  └─────────────────┬──────────────────────┘
                                    ▼
                      Spring Boot Backend (Port 8080)
```

1. **Luồng chính (Primary LLM Path):** Sử dụng mô hình `qwen3.8-flash` qua B.ai API để bóc tách các câu đặt hàng phức tạp, phát hiện từ đồng nghĩa và biến thể sản phẩm.
2. **Luồng dự phòng ngoại tuyến (Offline Regex Fallback):** Khi chưa cấu hình `BAI_API_KEY`, server mất kết nối mạng hoặc nhà cung cấp LLM hết quota/bị nghẽn, bộ phân tích `heuristic_parser.py` sẽ lập tức kích hoạt nếu `AI_ENABLE_HEURISTIC_FALLBACK=true`. Hệ thống tự động bóc tách số lượng (cả số `2` và chữ `hai`), đơn vị tính (thùng, lon, gói, kg, bao...), tên sản phẩm và đơn giá, đảm bảo demo bán hàng POS 100% không bị ngắt quãng.

---

## 3. Các liên kết đặc biệt (Surprising Connections phát hiện bởi Graphify)

- `main()` ➔ `BaiError`: Tự động bắt và chuẩn hóa lỗi giao tiếp với AI model.
- `BaiClient` ➔ `Settings`: Tự động nạp cấu hình API Secret và URL mô hình.
- `router.py` ➔ `parse_with_heuristics()`: Khởi tạo cơ chế cứu nguy (circuit breaker fallback) ngay tại tầng route khi B.ai phản hồi lỗi.
- `BaiClient` ➔ `ExtractedOrder`: Trực tiếp ánh xạ dữ liệu phản hồi từ AI thành thực thể đơn hàng đã chuẩn hóa để trả về cho Java Spring Boot.
