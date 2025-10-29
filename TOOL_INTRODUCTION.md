# 🛒 eBay Search Tool - Công cụ Tìm kiếm và Tương tác Tự động

## 📋 Giới thiệu

**eBay Search Tool** là một công cụ tự động hóa mạnh mẽ được thiết kế để mô phỏng hành vi người dùng thật khi tìm kiếm và tương tác với các sản phẩm trên eBay. Tool sử dụng trình duyệt Brave với remote debugging để thực hiện các thao tác một cách tự nhiên và ngẫu nhiên.

## 🎯 Mục đích sử dụng

- **Nghiên cứu thị trường**: Tìm hiểu xu hướng sản phẩm và giá cả
- **Phân tích đối thủ**: Theo dõi các seller và sản phẩm cạnh tranh
- **Tự động hóa quy trình**: Giảm thời gian thao tác thủ công
- **Mô phỏng hành vi người dùng**: Tạo traffic tự nhiên và đa dạng

## ⚡ Các chức năng chính

### 🔍 **1. Tìm kiếm thông minh**
- Tìm kiếm sản phẩm theo từ khóa tùy chỉnh
- Hỗ trợ nhiều từ khóa khác nhau trong một phiên
- Thời gian chờ ngẫu nhiên giữa các tìm kiếm (5-8 giây)

### 📦 **2. Quản lý sản phẩm động**
- Tự động chọn số lượng sản phẩm ngẫu nhiên (1-11 sản phẩm)
- Cuộn đến vị trí ngẫu nhiên trên trang (30-80% chiều cao)
- Mở tab chi tiết sản phẩm một cách tự nhiên

### 🎲 **3. Hành vi ngẫu nhiên và tự nhiên**
- **Cuộn trang**: Mô phỏng cách cuộn của người dùng thật với tốc độ và pattern ngẫu nhiên
- **Click ảnh**: Tự động click vào ảnh sản phẩm (5-6 giây, 12 lần)
- **Xem chi tiết**: Thời gian xem chi tiết ngẫu nhiên (3-11 giây)
- **Đọc đánh giá**: Cuộn và đọc phần review sản phẩm

### 🤝 **4. Tương tác với Seller**
- **Contact Seller**: Mỗi tab có % ngẫu nhiên (10-70%) để liên hệ seller
- **Save Seller**: Lưu thông tin seller với tỷ lệ 9%
- **Add to Watchlist**: Thêm sản phẩm vào danh sách theo dõi với tỷ lệ 12%

### 📋 **5. Đọc chính sách**
- Tự động mở và đọc các trang chính sách của eBay
- Chỉ thực hiện 1 lần trong mỗi phiên làm việc
- Tỷ lệ thực hiện: 50%

### ⚙️ **6. Cấu hình linh hoạt**
- **Giao diện web**: Cấu hình dễ dàng qua trình duyệt
- **Random config**: Tự động tạo cấu hình ngẫu nhiên cho mỗi phiên
- **Seed system**: Đảm bảo tính ngẫu nhiên và không lặp lại

## 🛠️ Tính năng kỹ thuật

### 🌐 **Web Interface**
- Giao diện web thân thiện tại `http://localhost:3000`
- Cấu hình real-time không cần restart
- Hiển thị thông tin chi tiết về config hiện tại

### 🔧 **Browser Integration**
- Tích hợp với Brave Browser
- Remote debugging protocol
- Hỗ trợ cả chế độ headless và có giao diện

### 📊 **Logging và Monitoring**
- Log chi tiết mọi hoạt động
- Hiển thị thống kê real-time
- Theo dõi lỗi và performance

### 🎯 **Smart Scrolling**
- **Cuộn thông minh**: Không cuộn toàn bộ trang, chỉ đến vị trí cần thiết
- **Vị trí ngẫu nhiên**: Mỗi từ khóa có điểm dừng khác nhau (30-80%)
- **Tốc độ đa dạng**: 300-600px mỗi bước với thời gian nghỉ ngẫu nhiên

## 🚀 Cách sử dụng

1. **Khởi động**: Chạy `node main.js`
2. **Cấu hình**: Truy cập `http://localhost:3000`
3. **Nhập từ khóa**: Điền từ khóa tìm kiếm
4. **Bắt đầu**: Nhấn "Bắt đầu tìm kiếm"
5. **Theo dõi**: Xem log và kết quả real-time

## 🔒 Tính năng bảo mật

- Không lưu trữ thông tin cá nhân
- Sử dụng profile mặc định của Brave
- Mô phỏng hành vi người dùng thật để tránh phát hiện
- Random delays và patterns để tăng tính tự nhiên

## 📈 Lợi ích

- **Tiết kiệm thời gian**: Tự động hóa các thao tác lặp đi lặp lại
- **Tính tự nhiên cao**: Mô phỏng hành vi người dùng thật
- **Linh hoạt**: Cấu hình dễ dàng cho nhiều mục đích khác nhau
- **Ổn định**: Xử lý lỗi thông minh và retry logic
- **Mở rộng**: Dễ dàng thêm tính năng mới