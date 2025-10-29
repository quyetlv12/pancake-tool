# eBay Search Tool

Tool tự động tìm kiếm sản phẩm trên eBay với giao diện cấu hình tham số linh hoạt.

## Cài đặt

1. Cài đặt Node.js (phiên bản 14 trở lên)
2. Clone hoặc tải xuống project này
3. Mở terminal trong thư mục project
4. Chạy lệnh cài đặt dependencies:

```bash
npm install
```

## Cách sử dụng

### 🌟 Phương pháp 1: Tool Hoàn Chỉnh (Khuyến nghị)
```bash
start ebay-tool-complete.html
```
- Mở file `ebay-tool-complete.html` trong trình duyệt
- Giao diện tích hợp đầy đủ với 3 tab:
  - ⚙️ **Cấu hình**: Thiết lập tham số tìm kiếm
  - 🚀 **Chạy Tool**: Chạy simulation và theo dõi tiến trình
  - 📊 **Kết quả**: Xem kết quả tìm kiếm
- Không cần cài đặt Node.js, chạy trực tiếp trong trình duyệt

### 🖥️ Phương pháp 2: Sử dụng Web Server (Puppeteer đầy đủ)

```bash
npm install
npm run server
```
- Mở trình duyệt và truy cập: `http://localhost:3000`
- Cấu hình các tham số trong giao diện web
- Nhấn "Bắt đầu tìm kiếm" để chạy tool với Puppeteer thật
- Xem kết quả trong console của server

### 📝 Phương pháp 3: Sử dụng giao diện cấu hình cục bộ

1. **Mở giao diện cấu hình:**
   ```bash
   npm run config
   ```
   Hoặc mở trực tiếp file `index.html` trong browser

2. **Cấu hình tham số:**
   - Nhập từ khóa tìm kiếm
   - Thiết lập số sản phẩm muốn mở (1-20)
   - Điều chỉnh thời gian đợi cho từng bước
   - Bật/tắt các tính năng (headless mode, xem chi tiết, xem đánh giá)

3. **Lưu cấu hình và chạy:**
   - Click "Lưu cấu hình" để tạo file `config.json`
   - Chạy tool:
   ```bash
   npm start
   ```

### ⚙️ Phương pháp 4: Chỉnh sửa file config.json trực tiếp

1. Mở file `config.json` và chỉnh sửa các tham số:
   ```json
   {
     "keyword": "iPhone 15",
     "productCount": 5,
     "searchWait": 3,
     "scrollWait1": 2,
     "scrollWait2": 2,
     "scrollWait3": 5,
     "detailWait": 5,
     "tabDelay": 1,
     "headless": false,
     "viewProduct": true,
     "viewReviews": true
   }
   ```

2. Chạy tool:
   ```bash
   npm start
   ```

### 💻 Phương pháp 5: Nhập từ khóa thủ công

Nếu không có từ khóa trong config, tool sẽ yêu cầu nhập từ khóa:
```bash
npm start
```

## Tham số cấu hình

| Tham số | Mô tả | Giá trị mặc định | Phạm vi |
|---------|-------|------------------|----------|
| `keyword` | Từ khóa tìm kiếm | "" | Chuỗi bất kỳ |
| `productCount` | Số sản phẩm mở tab | 5 | 1-20 |
| `searchWait` | Thời gian đợi sau tìm kiếm (giây) | 3 | 1-10 |
| `scrollWait1` | Thời gian đợi sau cuộn lần 1 (giây) | 2 | 1-10 |
| `scrollWait2` | Thời gian đợi sau cuộn lần 2 (giây) | 2 | 1-10 |
| `scrollWait3` | Thời gian đợi sau cuộn cuối (giây) | 5 | 1-15 |
| `detailWait` | Thời gian xem chi tiết (giây) | 5 | 1-15 |
| `tabDelay` | Thời gian đợi giữa các tab (giây) | 1 | 0-5 |
| `headless` | Chạy ẩn browser | false | true/false |
| `viewProduct` | Xem chi tiết sản phẩm | true | true/false |
| `viewReviews` | Xem phần đánh giá | true | true/false |

## Quy trình hoạt động

1. **Khởi động:** Đọc cấu hình và kiểm tra tham số
2. **Tìm kiếm:** Điều hướng đến eBay và tìm kiếm
3. **Cuộn trang:** Cuộn từng bước để tải thêm sản phẩm
4. **Lấy dữ liệu:** Thu thập thông tin sản phẩm
5. **Chọn ngẫu nhiên:** Chọn số lượng sản phẩm theo cấu hình
6. **Mở tab:** Mở từng sản phẩm trong tab mới
7. **Xem chi tiết:** Cuộn xuống phần chi tiết và đánh giá
8. **Hiển thị kết quả:** In thông tin ra console

## Tính năng

### 🌟 Tool Hoàn Chỉnh (ebay-tool-complete.html)
- ✅ **Giao diện tích hợp hoàn chỉnh** với 3 tab chức năng
- ✅ **Chạy trực tiếp trong trình duyệt** không cần Node.js
- ✅ **Simulation tìm kiếm eBay** với hiệu ứng thực tế
- ✅ **Theo dõi tiến trình real-time** với progress bar
- ✅ **Hiển thị kết quả** trong giao diện đẹp mắt
- ✅ **Lưu/tải cấu hình** tự động

### 🖥️ Tool Node.js (main.js + server.js)
- ✅ **Web server tích hợp** để chạy tool trực tiếp từ giao diện
- ✅ **Giao diện cấu hình trực quan** với form HTML
- ✅ **Cấu hình linh hoạt** qua file JSON
- ✅ **Tìm kiếm tự động** trên eBay
- ✅ **Cuộn thông minh** để tải thêm sản phẩm
- ✅ **Chọn ngẫu nhiên** số lượng sản phẩm tùy chỉnh
- ✅ **Mở tab song song** cho nhiều sản phẩm
- ✅ **Xem chi tiết và đánh giá** có thể bật/tắt
- ✅ **Headless mode** để chạy nền
- ✅ **Validation** tham số đầu vào
- ✅ **Lưu cấu hình** tự động
- ✅ **Chạy tool ngay lập tức** từ giao diện web

## Cấu trúc project

```
ebaytool/
├── ebay-tool-complete.html  # 🌟 Tool hoàn chỉnh (chạy trong trình duyệt)
├── index.html               # Giao diện cấu hình
├── main.js                  # Logic chính của tool
├── server.js                # Web server Express
├── config.js                # Class quản lý cấu hình
├── config.json              # File cấu hình tham số
├── package.json             # Dependencies và scripts
└── README.md                # Hướng dẫn sử dụng
```

## Yêu cầu hệ thống

- Node.js 14+
- Chrome hoặc Chromium browser
- Kết nối internet ổn định

## Lưu ý

- Tool sử dụng Puppeteer để điều khiển browser
- Thời gian hoàn thành phụ thuộc vào số lượng sản phẩm và thời gian đợi
- Có thể điều chỉnh `headless: true` để chạy nền nhanh hơn
- File `config.json` sẽ được tạo tự động khi lưu cấu hình

## Troubleshooting

- **Lỗi "Từ khóa không được để trống":** Nhập từ khóa trong giao diện hoặc file config.json
- **Tool chạy chậm:** Giảm thời gian đợi hoặc bật headless mode
- **Không tìm thấy sản phẩm:** Thử từ khóa khác hoặc kiểm tra kết nối internet
- **Lỗi browser:** Đảm bảo Chrome đã được cài đặt

---

**Tác giả**: eBay Search Tool  
**Phiên bản**: 1.0.0  
**Giấy phép**: MIT