# Hướng dẫn sử dụng trình duyệt Chrome hiện có

## Cách khởi động Chrome với Remote Debugging

### Bước 1: Đóng tất cả cửa sổ Chrome
Đảm bảo không có cửa sổ Chrome nào đang chạy.

### Bước 2: Khởi động Chrome với Remote Debugging
Mở Command Prompt hoặc PowerShell và chạy lệnh sau:

```bash
# Tìm đường dẫn Chrome (thường là một trong những đường dẫn sau)
"C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9223 --user-data-dir="C:\temp\chrome-debug"

# Hoặc
"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9223 --user-data-dir="C:\temp\chrome-debug"

# Hoặc nếu cài đặt cho user hiện tại
"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9223 --user-data-dir="C:\temp\chrome-debug"
```

### Bước 3: Đăng nhập tài khoản
Sau khi Chrome khởi động, đăng nhập vào các tài khoản cần thiết (eBay, v.v.)

### Bước 4: Cấu hình tool
1. Truy cập http://localhost:3000
2. Tích chọn "🌐 Sử dụng trình duyệt hiện có (Chrome)"
3. Cấu hình các tham số khác
4. Nhấn "Lưu cấu hình và bắt đầu tìm kiếm"

## Lưu ý quan trọng

- **Port 9222**: Tool sẽ kết nối qua port 9222, đảm bảo port này không bị chặn
- **Tài khoản đã đăng nhập**: Tool sẽ sử dụng session hiện tại, bao gồm cookies và trạng thái đăng nhập
- **Tab hiện tại**: Tool sẽ sử dụng tab đầu tiên hoặc tạo tab mới nếu cần
- **Fallback**: Nếu không kết nối được, tool sẽ tự động khởi động trình duyệt mới

## Kiểm tra kết nối

Sau khi khởi động Chrome với remote debugging, bạn có thể kiểm tra bằng cách truy cập:
http://localhost:9223/json

Nếu thấy danh sách các tab JSON, nghĩa là đã thành công!

## Troubleshooting

### Lỗi "Không thể kết nối với trình duyệt hiện có"
1. Đảm bảo Chrome đã được khởi động với `--remote-debugging-port=9222`
2. Kiểm tra port 9222 có đang được sử dụng bởi ứng dụng khác không
3. Thử khởi động lại Chrome với lệnh trên

### Tool vẫn mở trình duyệt mới
1. Kiểm tra checkbox "Sử dụng trình duyệt hiện có" đã được tích chọn
2. Đảm bảo cấu hình đã được lưu đúng
3. Xem log trong console để biết lý do cụ thể