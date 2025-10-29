# 🚀 Hướng dẫn sử dụng EXE

## 📋 Yêu cầu hệ thống

- **Hệ điều hành**: Windows 10/11 (64-bit)
- **RAM**: Tối thiểu 4GB
- **Dung lượng**: 200MB trống
- **Trình duyệt**: Google Chrome (khuyến nghị) hoặc tool sẽ tự động sử dụng Chromium bundled

## 🎯 Cách sử dụng

### Bước 1: Tải và chạy EXE
1. Copy file `ebay-search-tool.exe` vào thư mục bất kỳ
2. Double-click để chạy
3. Nếu Windows Defender cảnh báo, chọn "More info" → "Run anyway"

### Bước 2: Truy cập giao diện
1. Tool sẽ tự động mở trình duyệt
2. Nếu không mở tự động, truy cập: `http://localhost:3000`
3. Cấu hình các tham số tìm kiếm
4. Nhấn "Bắt đầu tìm kiếm"

## 🔧 Xử lý sự cố

### ❌ "Không thể khởi động trình duyệt"
**Nguyên nhân**: Không tìm thấy Chrome hoặc bị chặn bởi antivirus

**Giải pháp**:
1. Cài đặt Google Chrome từ: https://www.google.com/chrome/
2. Tạm thời tắt antivirus khi chạy tool
3. Tool sẽ tự động fallback sang Chromium bundled nếu không tìm thấy Chrome

### ❌ "Port 3000 đã được sử dụng"
**Nguyên nhân**: Có ứng dụng khác đang sử dụng port 3000

**Giải pháp**:
1. Đóng các ứng dụng web khác
2. Restart máy tính
3. Chạy lại tool

### ❌ "Không thể kết nối Chrome"
**Nguyên nhân**: Windows Defender hoặc firewall chặn

**Giải pháp**:
1. Thêm tool vào whitelist của Windows Defender
2. Cho phép tool qua Windows Firewall
3. Tool sẽ tự động sử dụng Chromium bundled

### ❌ Tool chạy chậm
**Nguyên nhân**: Máy yếu hoặc nhiều ứng dụng chạy

**Giải pháp**:
1. Đóng các ứng dụng không cần thiết
2. Tăng thời gian delay trong cấu hình
3. Giảm số lượng sản phẩm tìm kiếm

## 🛡️ Bảo mật

- Tool không thu thập thông tin cá nhân
- Không gửi dữ liệu về server ngoài
- Chỉ hoạt động local trên máy của bạn
- Sử dụng profile tạm thời để tránh ảnh hưởng Chrome cá nhân

## 📞 Hỗ trợ

Nếu gặp vấn đề:
1. Kiểm tra log trong console của tool
2. Thử restart tool
3. Kiểm tra kết nối internet
4. Đảm bảo Chrome được cài đặt và cập nhật

## 🔄 Cập nhật

Để cập nhật tool:
1. Tải phiên bản exe mới
2. Thay thế file cũ
3. Chạy lại tool

---

**Lưu ý**: Tool này được thiết kế để mô phỏng hành vi người dùng thật trên eBay. Vui lòng sử dụng có trách nhiệm và tuân thủ Terms of Service của eBay.