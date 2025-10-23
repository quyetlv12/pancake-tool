const XLSX = require("xlsx");
const puppeteer = require("puppeteer");
const express = require("express");
const fileUpload = require("express-fileupload");
const path = require("path");
const http = require("http");
const socketIo = require("socket.io");
const fs = require("fs");
const { default: step1 } = require("./steps/step1");
const dotenv = require("dotenv");
dotenv.config();


console.log("EMAIL_ADMIN", process.env.EMAIL_ADMIN);
console.log("URL_GET_REDEEM_CODE", process.env.URL_GET_REDEEM_CODE);


// Khởi tạo Express app
const app = express();
const server = http.createServer(app);
const io = socketIo(server);
const PORT = process.env.PORT || 3001;

// Middleware
app.use(express.json());  
app.use(express.urlencoded({ extended: true }));
app.use(fileUpload());
app.use(express.static(path.join(__dirname, "public")));

// Tạo thư mục public nếu chưa tồn tại
if (!fs.existsSync(path.join(__dirname, "public"))) {
  fs.mkdirSync(path.join(__dirname, "public"));
}

// Tạo thư mục uploads nếu chưa tồn tại
if (!fs.existsSync(path.join(__dirname, "uploads"))) {
  fs.mkdirSync(path.join(__dirname, "uploads"));
}

// Tạo thư mục results nếu chưa tồn tại
if (!fs.existsSync(path.join(__dirname, "results"))) {
  fs.mkdirSync(path.join(__dirname, "results"));
}

// Trang chủ
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// API upload file
app.post("/upload", (req, res) => {
  if (!req.files || Object.keys(req.files).length === 0) {
    return res.status(400).json({ error: "Không có file nào được tải lên" });
  }

  const uploadedFile = req.files.file;
  const uploadPath = path.join(__dirname, "uploads", uploadedFile.name);

  // Lưu file
  uploadedFile.mv(uploadPath, (err) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    res.json({
      success: true,
      filename: uploadedFile.name,
      message: "File đã được tải lên thành công",
    });
  });
});

// API để bắt đầu xử lý
app.post("/process", async (req, res) => {
  const { filename } = req.body;
  if (!filename) {
    return res.status(400).json({ error: "Thiếu tên file" });
  }

  const inputFile = path.join(__dirname, "uploads", filename);
  const outputFile = path.join(__dirname, "results", `processed_${filename}`);

  // Bắt đầu xử lý bất đồng bộ
  res.json({
    success: true,
    message: "Đã bắt đầu xử lý",
    outputFilename: `processed_${filename}`,
  });

  // Chạy quá trình xử lý
  processFile(inputFile, outputFile, io);
});

// API để tải file kết quả
app.get("/download/:filename", (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, "results", filename);

  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: "File không tồn tại" });
  }
});

// Socket.IO connection
io.on("connection", (socket) => {
  console.log("Client connected");
  socket.on("disconnect", () => {
    console.log("Client disconnected");
  });
});

// Hàm xử lý file
async function processFile(inputFile, outputFile, io) {
  try {
    console.log("inputFile" , inputFile);
    
    const workbook = XLSX.readFile(inputFile);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    io.emit("log", { message: "Đã đọc file Excel thành công" });
    io.emit("progress", { total: data.length - 1, current: 0 });

    const browser = await puppeteer.launch({
      headless: false,
      defaultViewport: null,
      args: ["--start-maximized"],
      timeout: 60000,
    });

    io.emit("log", { message: "Đã khởi động trình duyệt" });

    const page = await browser.newPage();
    await page._client().send("Network.clearBrowserCache");
    page.setDefaultNavigationTimeout(60000);
    page.setDefaultTimeout(60000);

    const context = browser.defaultBrowserContext();
    await context.clearPermissionOverrides();
    const cookies = await page.cookies();
    await page.deleteCookie(...cookies);

    // Only process rows that have a valid URL
    for (let i = 1; i < data.length; i++) {
      const linkCellAddress = `E${i + 1}`;
      const cell = sheet[linkCellAddress];
      const url = process.env.URL_GET_REDEEM_CODE;

      // Cập nhật tiến trình
      io.emit("progress", { total: data.length - 1, current: i });

      // Skip rows without valid URLs
      if (!url || !url.startsWith("http")) {
        const logMessage = `⏭️ Bỏ qua dòng ${i + 1}: Không tìm thấy URL hợp lệ`;
        console.log(logMessage);
        io.emit("log", { message: logMessage });
        continue;
      }

      let capturedEsimUrl = "";

      // Lắng nghe request
    //   const requestHandler = (req) => {
    //     const reqUrl = req.url();
    //     if (reqUrl.includes("carddata=LPA:")) {
    //       const logMessage = `📦 URL eSIM Provisioning: ${reqUrl}`;
    //       console.log(logMessage);
    //       io.emit("log", { message: logMessage });
    //       capturedEsimUrl = reqUrl;
    //       data[i][2] = capturedEsimUrl;
    //       // Update the Excel cell with the captured eSIM URL as a hyperlink
    //       sheet[`C${i + 1}`] = {
    //         f: `HYPERLINK("${capturedEsimUrl}", "${capturedEsimUrl}")`, // công thức Excel
    //         t: "s",
    //       };
    //     }
    //   };

    //   page.on("request", requestHandler);

      // Ghi đè window.open
    //   await page.evaluateOnNewDocument(() => {
    //     const originalOpen = window.open;
    //     window.open = function (...args) {
    //       console.log("📤 window.open gọi:", args[0]);
    //       window.__lastOpenedUrl = args[0];
    //       return originalOpen.apply(this, args);
    //     };
    //   });

      try {
        const logMessage = `🔗 Truy cập: ${url}`;
        console.log(logMessage);
        io.emit("log", { message: logMessage });

        await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 });

        await page.waitForSelector("button", { timeout: 3000 });


        await step1(page);





        

       
      } catch (err) {
        const errorMessage = `❌ Lỗi tại dòng ${i + 1}: ${err.message}`;
        console.error(errorMessage);
        io.emit("log", { message: errorMessage, type: "error" });
        data[i][2] = "Lỗi xử lý";
      }

      // Xóa event listener để tránh trùng lặp
    //   page.off("request", requestHandler);

      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    // await browser.close();
    io.emit("log", { message: "Đã đóng trình duyệt" });

    const newSheet = XLSX.utils.aoa_to_sheet(data);
    const newWorkbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(newWorkbook, newSheet, sheetName);
    XLSX.writeFile(newWorkbook, outputFile);

    const successMessage = `✅ Đã lưu kết quả vào: ${path.basename(
      outputFile
    )}`;
    console.log(successMessage);
    io.emit("log", { message: successMessage });
    io.emit("complete", { filename: path.basename(outputFile) });
  } catch (error) {
    const errorMessage = `❌ Lỗi xử lý file: ${error.message}`;
    console.error(errorMessage);
    io.emit("log", { message: errorMessage, type: "error" });
    io.emit("error", { message: errorMessage });
  }
}

// Khởi động server
server.listen(PORT, () => {
  console.log(`Server đang chạy tại http://localhost:${PORT}`);
});
