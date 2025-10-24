const XLSX = require("xlsx");
const puppeteer = require("puppeteer");
const express = require("express");
const fileUpload = require("express-fileupload");
const path = require("path");
const http = require("http");
const socketIo = require("socket.io");
const fs = require("fs");
const { default: step1 } = require("./steps/step1");
const MultiLoginAPI = require("./utils/multilogin");
const dotenv = require("dotenv");
const { default: axios } = require("axios");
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

// API lấy danh sách profile MultiLogin
app.get("/api/profiles", async (req, res) => {
  try {
    const { port } = req.query;
    let baseUrl = process.env.MULTILOGIN_API_URL;


    baseUrl = `http://127.0.0.1:${port}`;

    console.log("MULTILOGIN_API_KEY" , process.env.MULTILOGIN_API_KEY);
    

    const response = await axios.get(`${baseUrl}/clb/t/8bb16641-b0c1-30f8-a379-b3e82ce392f0/m/c10ff5b5-aa42-358f-ae48-91765e01b8f1/p?ts=1761295786` , {
      headers: {
        "Content-Type": "application/json",
        "Authorization" : `Bearer ${process.env.MULTILOGIN_API_TOKEN}`
      }
    });

    
    const profiles =  response.data.value || [];
    

    res.json({ success: true, profiles });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách profile:", error.message);
    res.status(500).json({ 
      success: false, 
      error: "Không thể lấy danh sách profile. Vui lòng kiểm tra kết nối MultiLogin." 
    });
  }
});

// API để tìm port MultiLogin
app.get("/api/discover-multilogin", async (req, res) => {
  try {
    const { execSync } = require('child_process');
    const fs = require('fs');
    const path = require('path');
    
    // Chạy script tìm port
    console.log("Đang tìm port MultiLogin...");
    execSync('node utils/discover-multilogin.js 30000 40000', { stdio: 'inherit' });
    
    // Đọc kết quả từ file
    const matchesPath = path.join(__dirname, 'multilogin-matches.json');
    if (fs.existsSync(matchesPath)) {
      const matches = JSON.parse(fs.readFileSync(matchesPath, 'utf8'));
      if (matches && matches.length > 0) {
        // Lưu port vào file cấu hình
        const port = matches[0].port;
        console.log(`Đã tìm thấy port MultiLogin: ${port}`);
        
        // Cập nhật biến môi trường
        process.env.MULTILOGIN_API_URL = `http://localhost:${port}`;
        
        return res.json({ 
          success: true, 
          port: port,
          message: `Đã tìm thấy MultiLogin tại port ${port}`
        });
      }
    }
    
    res.status(404).json({ 
      success: false, 
      error: "Không tìm thấy MultiLogin trên máy. Vui lòng kiểm tra lại." 
    });
  } catch (error) {
    console.error("Lỗi khi tìm port MultiLogin:", error);
    res.status(500).json({ 
      success: false, 
      error: "Lỗi khi tìm port MultiLogin: " + error.message 
    });
  }
});

// Import BrowserActions và PuppeteerActions
const BrowserActions = require('./utils/actions');
const PuppeteerActions = require('./utils/puppeteer-actions');

// Lưu trữ các phiên làm việc của trình duyệt
app.locals.browserSessions = {};

// API để mở trình duyệt MultiLogin
app.get("/api/open-browser/:profileId", async (req, res) => {
  try {
    const { profileId } = req.params;
    const { port } = req.query;
    
    if (!profileId) {
      return res.status(400).json({ 
        success: false, 
        error: "Thiếu thông tin profile ID" 
      });
    }
    
    // Xác định port MultiLogin
    let multiLoginPort = process.env.MULTILOGIN_PORT;
    
    if (!multiLoginPort) {
      // Đọc từ file multilogin-matches.json nếu có
      const matchesPath = path.join(__dirname, 'multilogin-matches.json');
      
      if (fs.existsSync(matchesPath)) {
        const matches = JSON.parse(fs.readFileSync(matchesPath, 'utf8'));
        if (matches && matches.length > 0) {
          multiLoginPort = matches[0].port;
        }
      }
      
      // Nếu vẫn không có, sử dụng port mặc định
      if (!multiLoginPort) {
        multiLoginPort = 35000; // Port mặc định
      }
    }
    
    // Tạo timestamp
    const timestamp = Math.floor(Date.now() / 1000);
    
    // Tạo URL để mở trình duyệt
    const openUrl = `http://127.0.0.1:${multiLoginPort}/session/open/${profileId}?ts=${timestamp}`;

    // Gọi API để mở trình duyệt
    const axios = require('axios');
    const response = await axios.get(openUrl, {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.MULTILOGIN_API_TOKEN}`
      }
    });
    
    if (response.status === 200 && response.data) {
      // Lấy sessionId từ response
      const sessionId = response.data.value;
      
      // Lưu thông tin phiên làm việc
      app.locals.browserSessions[profileId] = {
        sessionId,
        port: multiLoginPort,
        timestamp: Date.now()
      };
      
      // Khởi tạo PuppeteerActions và kết nối với trình duyệt
      const puppeteerActions = new PuppeteerActions(multiLoginPort, profileId);
      
      try {
        // Kết nối với trình duyệt
        await puppeteerActions.connectToBrowser(sessionId);
        
        // Thực hiện demo tự động
        const demoResult = await puppeteerActions.runDemo();
        
        // Lưu puppeteerActions vào session
        app.locals.browserSessions[profileId].puppeteerActions = puppeteerActions;
        
        return res.json({ 
          success: true, 
          message: "Đã mở trình duyệt MultiLogin thành công và thực hiện demo",
          sessionId,
          demoResult
        });
      } catch (puppeteerError) {
        console.error("Lỗi khi thao tác với Puppeteer:", puppeteerError);
        
        // Vẫn trả về thành công vì trình duyệt đã mở, chỉ có Puppeteer bị lỗi
        return res.json({ 
          success: true, 
          message: "Đã mở trình duyệt MultiLogin thành công nhưng không thể thực hiện demo",
          sessionId,
          puppeteerError: puppeteerError.message
        });
      }
    } else {
      return res.status(response.status || 500).json({ 
        success: false, 
        error: "Không thể mở trình duyệt MultiLogin" 
      });
    }
  } catch (error) {
    console.error("Lỗi khi mở trình duyệt MultiLogin:", error);
    res.status(500).json({ 
      success: false, 
      error: "Lỗi khi mở trình duyệt MultiLogin: " + error.message 
    });
  }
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
  const { filename, profileId, profileName, port } = req.body;
  if (!filename) {
    return res.status(400).json({ error: "Thiếu tên file" });
  }
  
  if (!profileId) {
    return res.status(400).json({ error: "Thiếu thông tin profile MultiLogin" });
  }

  const inputFile = path.join(__dirname, "uploads", filename);
  const outputFile = path.join(__dirname, "results", `processed_${filename}`);

  // Bắt đầu xử lý bất đồng bộ
  res.json({
    success: true,
    message: "Đã bắt đầu xử lý",
    outputFilename: `processed_${filename}`,
  });

  // Chạy quá trình xử lý với profile đã chọn và port nếu có
  processFile(inputFile, outputFile, io, profileId, profileName, port);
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
async function processFile(inputFile, outputFile, io, selectedProfileId, selectedProfileName, port) {
  try {
    console.log("inputFile" , inputFile);
    
    const workbook = XLSX.readFile(inputFile);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    io.emit("log", { message: "Đã đọc file Excel thành công" });
    io.emit("progress", { total: data.length - 1, current: 0 });

    // Xác định URL API MultiLogin
    let baseUrl = process.env.MULTILOGIN_API_URL || 'http://localhost:35000';
    if (port) {
      baseUrl = `http://localhost:${port}`;
      io.emit("log", { message: `Sử dụng port MultiLogin đã tìm thấy: ${port}` });
    }

    // Khởi tạo MultiLogin API
    const multiLoginAPI = new MultiLoginAPI(
      baseUrl,
      process.env.MULTILOGIN_API_KEY
    );

    // Sử dụng profile đã chọn
    const profileId = selectedProfileId;
    io.emit("log", { message: `Đang sử dụng profile: ${selectedProfileName} (${profileId})` });

    // Kết nối với profile bằng Puppeteer
    const { browser, page } = await multiLoginAPI.connectProfileWithPuppeteer(profileId, puppeteer);
    
    io.emit("log", { message: "Đã kết nối thành công với MultiLogin browser" });

    // Cấu hình page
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

    // Đóng browser
    await browser.disconnect();
    
    // Đóng profile MultiLogin
    if (profileId) {
      await multiLoginAPI.stopProfile(profileId);
    }
    
    io.emit("log", { message: "Đã đóng trình duyệt và profile MultiLogin" });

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
