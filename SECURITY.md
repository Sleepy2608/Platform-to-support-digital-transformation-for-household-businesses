# Security Policy

Chính sách này áp dụng cho toàn bộ mã nguồn HBDT Platform: Backend (Spring Boot), Frontend (Next.js), AI Microservice (FastAPI) và cơ sở dữ liệu MySQL.

## Supported versions

Nhóm chỉ hỗ trợ vá lỗi bảo mật cho các nhánh `main` và `develop` từ phiên bản `1.0` trở lên:

| Phân hệ | Phiên bản được hỗ trợ | Trạng thái |
| :--- | :---: | :---: |
| Spring Boot Backend | `3.3.x` (Java 21 LTS) | Được hỗ trợ |
| Next.js Frontend | `16.x` (React 19) | Được hỗ trợ |
| Python AI Microservice | `FastAPI` (Python 3.12) | Được hỗ trợ |
| MySQL Database | `8.0+` | Được hỗ trợ |
| Bản tiền phát hành / nhánh cũ | `< 1.0` | Không hỗ trợ |

## Reporting a vulnerability

Nếu phát hiện lỗ hổng bảo mật, vui lòng không mở public Issue, Discussion hoặc Pull Request.

Gửi báo cáo riêng tư qua một trong hai kênh sau:

1. **GitHub Private Vulnerability Reporting:** mở tab [Security > Advisories](https://github.com/Sleepy2608/Platform-to-support-digital-transformation-for-household-businesses/security/advisories) và chọn **Report a vulnerability**.
2. **Email trưởng nhóm:** gửi tới `huytamnguyenle2608@gmail.com` với tiêu đề `[SECURITY VULNERABILITY] - HBDT Platform - <Tên lỗ hổng>`.

### Nội dung cần kèm theo

- Loại lỗ hổng (SQL Injection, Broken Authentication, IDOR, Webhook Spoofing, Sensitive Data Exposure...).
- Phân hệ bị ảnh hưởng (Backend, Frontend, AI Service hoặc Database).
- Các bước tái hiện (kèm lệnh curl hoặc request mẫu nếu có).
- PoC (ảnh chụp màn hình, payload hoặc log đã che dữ liệu nhạy cảm).
- Tác động thực tế nếu bị khai thác.

## Response timeline

- Xác nhận đã tiếp nhận: trong 24 đến 48 giờ.
- Tái hiện và đánh giá mức độ ảnh hưởng: trong 72 giờ.
- Phát hành bản vá:
  - Mức Critical / High: 1 đến 3 ngày làm việc.
  - Mức Medium / Low: 3 đến 7 ngày làm việc.
- Chỉ công bố công khai sau khi bản vá đã được kiểm thử, merge và báo cho người gửi.

## Security measures

1. Mật khẩu người dùng được băm bằng BCrypt có salt ngẫu nhiên. Secret key và biến môi trường nạp từ `.env`, không đưa vào repository.
2. Phiên làm việc dùng JWT stateless (access token ngắn hạn kèm refresh token) với phân quyền 4 vai trò: `OWNER`, `MANAGER`, `EMPLOYEE`, `ADMIN`.
3. Mọi truy vấn dữ liệu nghiệp vụ lọc theo `businessId` của hộ kinh doanh lấy từ token để tránh truy cập chéo tenant (IDOR).
4. Webhook SePay yêu cầu header `Authorization: Apikey <SECRET>`, kiểm tra số tài khoản thụ hưởng (`107882760609`) và chống xử lý lặp bằng `referenceCode` (idempotency).
5. Giao tiếp nội bộ giữa Spring Boot Backend và Python FastAPI AI Service yêu cầu header `X-API-Secret`.
6. Các thao tác nhạy cảm trên sổ sách kế toán Thông tư 88/2021/TT-BTC được ghi vết vào bảng `audit_logs`.

## Out of scope

- Tấn công DoS/DDoS làm nghẽn băng thông hoặc tài nguyên máy chủ.
- Social engineering, phishing nhắm vào thành viên nhóm hoặc người dùng.
- Lỗ hổng yêu cầu quyền truy cập vật lý trực tiếp vào máy nạn nhân hoặc thiết bị đã root/jailbreak.
- Kết quả xuất từ công cụ quét tự động nhưng không kèm PoC chứng minh tác động.
- Spam hoặc gây gián đoạn dịch vụ bên thứ ba (SePay, SMTP mail provider, B.ai).

## Responsible disclosure

Nhóm không khởi kiện các nhà nghiên cứu bảo mật báo cáo theo quy trình riêng tư ở trên. Các báo cáo hợp lệ được ghi nhận trong Release Notes của bản vá.
