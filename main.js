const puppeteer = require("puppeteer");
const Config = require("./config");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const os = require("os");
const fetch = require("node-fetch");
const express = require("express");
const { actionPage } = require("./actions.js");


class EbaySearchTool {
  constructor() {
    this.browser = null;
    this.page = null;
    this.config = new Config();
    this.server = null;
    this.isToolRunning = false;
    this.webInterfaceConfig = null;
    this.serverPort = null; // Lưu port của web server
    this.policyReadInSession = false; // Theo dõi đã đọc policy trong phiên này chưa
    this.loopTimer = null; // Bộ hẹn giờ lặp vô hạn
    this.loopIntervalMs = null; // Khoảng thời gian giữa các chu kỳ
    this.loopEnabled = false; // Bật/tắt vòng lặp nội bộ
    this.hasOpenedActionsPage = false; // Chỉ điều hướng đến trang hành động lần đầu
    this.actionsPageUrl = "https://pos.pancake.vn/shop/100137753/order"; // Trang hành động

    console.log(`🛠️ Khởi động tool với cấu hình tối giản (chỉ thời gian lặp)`);
  }


  // Không dùng random/fingerprint nữa
  randomizeDefaultConfig() {}

  // Tạo fingerprint duy nhất cho config
  generateConfigFingerprint(config, seed) {
    // Tạo chuỗi duy nhất từ config và seed với thêm thông tin machine
    const configData = {
      ...config,
      seed: seed,
      timestamp: Date.now(),
      machineId: this.machineId,
      randomSalt: Math.random().toString(36).substring(2, 15),
    };

    const configString = JSON.stringify(
      configData,
      Object.keys(configData).sort()
    );

    // Thuật toán hash cải tiến với 2 hash kết hợp
    let hash1 = 0;
    let hash2 = 0;

    for (let i = 0; i < configString.length; i++) {
      const char = configString.charCodeAt(i);
      hash1 = (hash1 << 5) - hash1 + char;
      hash1 = hash1 & hash1; // Convert to 32bit integer

      hash2 = (hash2 << 3) + hash2 + char;
      hash2 = hash2 & hash2;
    }

    // Kết hợp 2 hash để tăng độ duy nhất
    const combinedHash = Math.abs(hash1) ^ Math.abs(hash2);
    const fingerprint = combinedHash
      .toString(16)
      .toUpperCase()
      .padStart(8, "0");

    // Kiểm tra trùng lặp và tạo lại nếu cần
    if (this.configHistory.includes(fingerprint)) {
      console.log(
        `⚠️  Phát hiện fingerprint trùng lặp: ${fingerprint}, tạo lại...`
      );
      return this.generateConfigFingerprint(
        config,
        seed + Math.random() * 1000
      );
    }

    // Lưu vào lịch sử
    this.configHistory.push(fingerprint);

    // Giới hạn lịch sử để tránh memory leak
    if (this.configHistory.length > 1000) {
      this.configHistory = this.configHistory.slice(-500);
    }

    return fingerprint;
  }

  // Logic từ khoá đã bị loại bỏ
  generateUniqueConfigForKeyword(keyword) {
    console.log(`ℹ️ Bỏ qua logic từ khoá: "${keyword}"`);
    return null;
  }

  // Lấy config từ web interface
  getConfigFromWebInterface() {
    // Chỉ sử dụng cấu hình Thời gian lặp (giây)
    const overrides = this.webInterfaceConfig ? { ...this.webInterfaceConfig } : {};
    let intervalSeconds = overrides.intervalSeconds;
    intervalSeconds = parseInt(intervalSeconds, 10);
    // Cho phép 0 giây để chạy siêu tốc; fallback 1 nếu giá trị không hợp lệ
    if (Number.isNaN(intervalSeconds) || intervalSeconds < 0) intervalSeconds = 1;

    return { intervalSeconds };
  }

  // Khởi động web server
  async startWebServer() {
    return new Promise((resolve, reject) => {
      const app = express();
      let PORT = 3000;

      // Set Pug as template engine
      app.set("view engine", "pug");
      app.set("views", path.join(__dirname, "views"));

      // Middleware
      app.use(express.json());
      app.use(express.urlencoded({ extended: true }));
      app.use(express.static("."));

      // Bỏ Multer: không còn chức năng upload

      // Serve the configuration interface
      app.get("/", (req, res) => {
        try {
          const configInstance = new Config();
          const config = configInstance.getAll();
          res.render("config", { config, message: null });
        } catch (error) {
          console.error("❌ Lỗi khi tải cấu hình:", error.message);
          const defaultConfig = new Config().getAll();
          res.render("config", { config: defaultConfig, message: null });
        }
      });

      // Upload file Excel để nạp danh sách keyword (đã loại bỏ)
      app.post("/upload-keywords", (req, res) => {
        return res.status(410).json({ error: "Endpoint removed" });
        /*
          if (!req.file || !req.file.buffer) {
            return res
              .status(400)
              .json({ error: "Không nhận được file Excel" });
          }

          const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
          const sheetName = workbook.SheetNames[0];
          const sheet = workbook.Sheets[sheetName];
          const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });

          if (!rows || rows.length === 0) {
            return res.status(400).json({ error: "File Excel trống" });
          }

          // Xác định cột chứa keyword: ưu tiên cột có header 'name', sau đó lấy cột đầu tiên
          const headers = rows[0].map((h) =>
            String(h || "")
              .trim()
              .toLowerCase()
          );
          let nameColIndex = headers.indexOf("name");
          if (nameColIndex === -1) nameColIndex = 0;

          // Xác định cột brand/branch và images nếu có
          const brandColIndex = headers.indexOf("brand")
          const imagesColIndex = headers.indexOf("images");

          const priceColIndex = headers.indexOf("price");

          const list_priceIndex =  headers.indexOf("list_price");


          const quantityIndex = headers.indexOf("quantity");

          const weightIndex = headers.indexOf("weight");

          const skuColIndex = headers.indexOf("sku");

          const keywords = rows
            .slice(1)
            .map((r) =>
              r[nameColIndex] !== undefined
                ? String(r[nameColIndex]).trim()
                : ""
            )
            .filter((v) => v && v.length > 0);

          if (keywords.length === 0) {
            return res
              .status(400)
              .json({
                error: "Không tìm thấy dữ liệu từ cột 'name' hoặc cột đầu tiên",
              });
          }

          // Lưu thứ tự đã random cho phiên nếu cần
          this.shuffledKeywords = this.shuffleArray(keywords);

          // Lưu map dữ liệu sản phẩm (brand, images) theo name để sử dụng khi tạo listing
          // Dạng: { [nameLower]: { brand, images: [url,...] } }
          const productMap = {};
          rows.slice(1).forEach((r) => {
            const rawName = r[nameColIndex];
            if (rawName === undefined || rawName === null) return;
            const name = String(rawName).trim();
            if (!name) return;
            let brand = null;
            if (brandColIndex !== -1 && r[brandColIndex] !== undefined) {
              brand = String(r[brandColIndex]).trim();
            }
            let images = [];
            if (
              imagesColIndex !== -1 &&
              r[imagesColIndex] !== undefined &&
              r[imagesColIndex] !== null
            ) {
              const rawImages = String(r[imagesColIndex]).trim();
              if (rawImages) {
                images = rawImages
                  .split(/[,\n\r\t\s]+/)
                  .map((s) => s.trim())
                  .filter((s) => s.length > 0);
              }
            }

            let sku = null;
            if (skuColIndex !== -1 && r[skuColIndex] !== undefined) {
              sku = String(r[skuColIndex]).trim();
            }

            let quantity = null;
            if (quantityIndex !== -1 && r[quantityIndex] !== undefined) {
              quantity = Number(r[quantityIndex]);
            }
            
            let weight = null;
            if (weightIndex !== -1 && r[weightIndex] !== undefined) {
              weight = Number(r[weightIndex]);
            }

            let price = null;
            if (priceColIndex !== -1 && r[priceColIndex] !== undefined) {
              const price = Number(r[priceColIndex]);
            }

            let list_price = null;
            if (list_priceIndex !== -1 && r[list_priceIndex] !== undefined) {
              list_price = Number(r[list_priceIndex]);
            }

            

            productMap[name.toLowerCase()] = { brand, images , sku, quantity, weight, price, list_price };
          });

          this.uploadedProductsMap = productMap; // Lưu vào instance để dùng trong search flow

          return res.json({ success: true, keywords: this.shuffledKeywords });
        } catch (err) {
          console.error("❌ Lỗi nạp Excel:", err.message);
          return res
            .status(500)
            .json({ error: "Lỗi xử lý file Excel: " + err.message });
        }
        */
      });

      // API endpoint để bắt đầu chế độ lặp vô hạn theo thời gian nhập
      app.post("/start-tool", async (req, res) => {
        try {
          const webConfig = this.getConfigFromWebInterface();
          this.config.config = webConfig;

          // Thiết lập khoảng thời gian lặp (cho phép 0ms để siêu tốc)
          this.loopIntervalMs = Math.max(0, webConfig.intervalSeconds) * 1000;

          // Nếu đã có timer cũ thì hủy và tạo lại
          if (this.loopTimer) {
            clearTimeout(this.loopTimer);
            this.loopTimer = null;
          }

          console.log(`⏱️  Bật chế độ lặp mỗi ${webConfig.intervalSeconds} giây`);
          // Bật vòng lặp nội bộ thay vì lên lịch ngoài
          this.loopEnabled = true;

          // Chạy ngay một lần nếu chưa chạy; vòng lặp sẽ diễn ra bên trong runningTool
          if (!this.isToolRunning) {
            this.policyReadInSession = false;
            this.isToolRunning = true;
            this.runStartTool()
              .then(() => { this.isToolRunning = false; })
              .catch((error) => { console.error("❌ Lỗi khi chạy tool:", error); this.isToolRunning = false; });
          }

          res.json({ success: true, message: "Đã bật chế độ lặp vô hạn" });
        } catch (error) {
          console.error("❌ Lỗi server:", error.message);
          res.status(500).json({ success: false, message: "Có lỗi xảy ra: " + error.message });
        }
      });

      // API endpoint để lưu cấu hình
      app.post("/config", async (req, res) => {
        try {
          const config = req.body;

          // Lưu config vào memory thay vì file
          this.webInterfaceConfig = config;

          console.log("📋 Cấu hình đã được lưu vào memory:", config);

          res.json({ success: true, message: "Cấu hình đã được lưu!" });
        } catch (error) {
          console.error("❌ Lỗi khi lưu cấu hình:", error.message);
          res.status(500).json({
            success: false,
            message: "Có lỗi xảy ra: " + error.message,
          });
        }
      });

      // API endpoint để lấy cấu hình hiện tại
      app.get("/config", (req, res) => {
        try {
          // Trả về config từ web interface hoặc random default
          const config = this.getConfigFromWebInterface();
          res.json(config);
        } catch (error) {
          console.error("❌ Lỗi khi lấy cấu hình:", error.message);
          res.status(500).json({ error: "Có lỗi xảy ra: " + error.message });
        }
      });

      // Get tool status
      app.get("/status", (req, res) => {
        res.json({ isRunning: this.isToolRunning });
      });

      // API endpoint để lấy thông tin config uniqueness
      app.get("/config-info", (req, res) => {
        return res.status(410).json({ error: "Endpoint removed" });
      });

      // API endpoint để lấy danh sách tin nhắn từ message.js
      app.get("/messages", (req, res) => {
        try {
          const { message } = require("./message.js");
          res.json({ messages: message });
        } catch (error) {
          console.error("❌ Lỗi khi lấy danh sách tin nhắn:", error.message);
          res.status(500).json({ error: "Có lỗi xảy ra: " + error.message });
        }
      });

      // API endpoint để preview config cho keyword
      app.post("/preview-config", (req, res) => {
        return res.status(410).json({ error: "Endpoint removed" });
      });

      const tryStartServer = (port) => {
        this.server = app.listen(port, () => {
          console.log(
            `🌐 Web server đã khởi động tại: http://127.0.0.2:${port}`
          );
          this.serverPort = port; // Lưu port để sử dụng sau
          resolve(port);
        });

        this.server.on("error", (error) => {
          if (error.code === "EADDRINUSE") {
            console.log(
              `⚠️  Port ${port} đã được sử dụng, thử port ${port + 1}...`
            );
            PORT = 3002;
            if (PORT <= 3010) {
              tryStartServer(PORT);
            } else {
              reject(new Error("Không tìm thấy port khả dụng từ 3000-3010"));
            }
          } else {
            reject(error);
          }
        });
      };

      tryStartServer(PORT);
    });
  }

  // Auto-detect Chrome browser path trên Windows (cải thiện cho exe)
  findChromePath() {
    console.log("🔍 Đang tìm kiếm Chrome browser...");

    // Phương pháp 1: Thử các đường dẫn phổ biến
    const possiblePaths = [
      // Đường dẫn user-specific
      path.join(
        os.homedir(),
        "AppData",
        "Local",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe"
      ),

      // Đường dẫn system-wide
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",

      // Sử dụng environment variables với fallback
      path.join(
        process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
        "Google",
        "Chrome",
        "Application",
        "chrome.exe"
      ),
      path.join(
        process.env.PROGRAMFILES || "C:\\Program Files",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe"
      ),
      path.join(
        process.env["PROGRAMFILES(X86)"] || "C:\\Program Files (x86)",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe"
      ),
    ];

    // Kiểm tra từng đường dẫn
    for (const chromePath of possiblePaths) {
      try {
        if (fs.existsSync(chromePath)) {
          console.log(`✅ Tìm thấy Chrome tại: ${chromePath}`);
          return chromePath;
        }
      } catch (error) {
        console.log(`⚠️  Lỗi kiểm tra đường dẫn ${chromePath}:`, error.message);
      }
    }

    // Phương pháp 2: Sử dụng Windows Registry (cho exe)
    try {
      console.log("🔍 Thử tìm Chrome qua Windows Registry...");
      const { execSync } = require("child_process");

      // Tìm Chrome qua registry
      const regCommand =
        'reg query "HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe" /ve';
      const regResult = execSync(regCommand, {
        encoding: "utf8",
        timeout: 5000,
      });

      const match = regResult.match(/REG_SZ\s+(.+)/);
      if (match && match[1]) {
        const registryPath = match[1].trim();
        if (fs.existsSync(registryPath)) {
          console.log(`✅ Tìm thấy Chrome qua Registry: ${registryPath}`);
          return registryPath;
        }
      }
    } catch (regError) {
      console.log("⚠️  Không thể tìm Chrome qua Registry:", regError.message);
    }

    // Phương pháp 3: Tìm qua WHERE command
    try {
      console.log("🔍 Thử tìm Chrome qua WHERE command...");
      const { execSync } = require("child_process");
      const whereResult = execSync("where chrome", {
        encoding: "utf8",
        timeout: 5000,
      });

      const chromePaths = whereResult
        .split("\n")
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
      for (const chromePath of chromePaths) {
        if (fs.existsSync(chromePath)) {
          console.log(`✅ Tìm thấy Chrome qua WHERE: ${chromePath}`);
          return chromePath;
        }
      }
    } catch (whereError) {
      console.log(
        "⚠️  Không thể tìm Chrome qua WHERE command:",
        whereError.message
      );
    }

    console.log("❌ Không tìm thấy Chrome browser trên hệ thống");
    return null;
  }

  // Khởi động Chrome với remote debugging
  async launchChromeWithDebugging(chromePath) {
    return new Promise(async (resolve, reject) => {
      console.log("🚀 Đang khởi động Chrome với remote debugging...");

      // Luôn kill Chrome trước để đảm bảo khởi động clean
      try {
        const { exec } = require("child_process");
        console.log("🔄 Đóng tất cả Chrome process hiện tại...");
        await new Promise((resolveKill) => {
          exec("taskkill /f /im chrome.exe", (error) => {
            // Không quan tâm lỗi vì có thể Chrome không chạy
            console.log("✅ Đã đóng Chrome hiện tại");
            resolveKill();
          });
        });

        // Đợi 3 giây để đảm bảo process đã đóng hoàn toàn
        await new Promise((waitResolve) => setTimeout(waitResolve, 3000));
      } catch (killError) {
        console.log("⚠️  Lỗi khi đóng Chrome:", killError.message);
      }

      try {
        // Kiểm tra config để quyết định sử dụng profile nào
        let userDataDir;
        let chromeCommand;
        let debugPort;

        if (this.config.get("useDefaultProfile")) {
          // Sử dụng profile mặc định của người dùng (có tài khoản đăng nhập sẵn)
          console.log(
            "👤 Sử dụng profile mặc định của người dùng (có tài khoản đăng nhập sẵn)"
          );

          // Tạo thư mục con trong User Data để tránh lỗi "non-default data directory"
          userDataDir = path.join(
            os.homedir(),
            "AppData",
            "Local",
            "Google",
            "Chrome",
            "User Data",
            "eBayToolProfile"
          );
          debugPort = 9224;

          const profileDirName = this.config.get("profileDirectory") || "Default";
          const defaultProfileDir = path.join(
            os.homedir(),
            "AppData",
            "Local",
            "Google",
            "Chrome",
            "User Data",
            profileDirName
          );
          const ebayProfileDir = path.join(userDataDir, profileDirName);

          if (!fs.existsSync(userDataDir)) {
            fs.mkdirSync(userDataDir, { recursive: true });
          }

          // Sử dụng junction link để liên kết trực tiếp đến profile mặc định
          if (
            fs.existsSync(defaultProfileDir) &&
            !fs.existsSync(ebayProfileDir)
          ) {
            console.log("🔗 Đang tạo junction link đến profile mặc định...");
            try {
              // Sử dụng mklink /J để tạo junction (hard link cho thư mục)
              const junctionCommand = `mklink /J "${ebayProfileDir}" "${defaultProfileDir}"`;

              await new Promise((resolve, reject) => {
                exec(junctionCommand, (error, stdout, stderr) => {
                  if (error) {
                    console.log(
                      "⚠️  Không thể tạo junction, fallback sang copy..."
                    );
                    // Fallback: copy dữ liệu nếu junction không thành công
                    try {
                      fs.cpSync(defaultProfileDir, ebayProfileDir, {
                        recursive: true,
                      });
                      console.log("✅ Đã copy profile thành công");
                    } catch (copyError) {
                      console.log(
                        "⚠️  Lỗi khi copy profile:",
                        copyError.message
                      );
                    }
                    resolve();
                  } else {
                    console.log("✅ Đã tạo junction link thành công");
                    resolve();
                  }
                });
              });

              // Copy Local State từ thư mục cha
              const localStateSrc = path.join(
                os.homedir(),
                "AppData",
                "Local",
                "Google",
                "Chrome",
                "User Data",
                "Local State"
              );
              const localStateDest = path.join(userDataDir, "Local State");
              if (fs.existsSync(localStateSrc)) {
                fs.copyFileSync(localStateSrc, localStateDest);
                console.log("✅ Đã copy Local State");
              }
            } catch (linkError) {
              console.log("⚠️  Lỗi khi tạo junction:", linkError.message);
            }
          }

          chromeCommand = `"${chromePath}" --remote-debugging-port=${debugPort} --user-data-dir="${userDataDir}" --no-first-run --no-default-browser-check`;
        } else {
          // Sử dụng profile tạm thời để tránh xung đột
          userDataDir = path.join(
            os.tmpdir(),
            "chrome-remote-debug-" + Date.now()
          );
          debugPort = 9223;
          console.log("📁 Tạo profile tạm thời để tránh xung đột");
          chromeCommand = `"${chromePath}" --remote-debugging-port=${debugPort} --user-data-dir="${userDataDir}" --no-first-run --no-default-browser-check --disable-web-security --no-sandbox`;
        }

        // Thử phương pháp 1: Sử dụng exec thay vì spawn
        console.log("🔧 Thử khởi động Chrome bằng exec...");
        console.log(`🔧 Chrome command: ${chromeCommand}`);

        let chromeProcess;
        try {
          const { exec } = require("child_process");
          chromeProcess = exec(chromeCommand, (error, stdout, stderr) => {
            if (error) {
              console.log(`🔧 Chrome exec error: ${error.message}`);
            }
            if (stdout) {
              console.log(`🔧 Chrome stdout: ${stdout}`);
            }
            if (stderr) {
              console.log(`🔧 Chrome stderr: ${stderr}`);
            }
          });
        } catch (execError) {
          console.log("⚠️ Exec method failed, fallback to spawn...");
          chromeProcess = spawn(
            chromePath,
            [
              `--remote-debugging-port=${debugPort}`,
              "--user-data-dir=" + userDataDir,
              "--no-first-run",
              "--no-default-browser-check",
              "--disable-web-security",
              "--no-sandbox",
            ],
            {
              detached: false,
              stdio: ["ignore", "pipe", "pipe"],
              shell: true,
            }
          );
        }

        // Capture Chrome output để debug
        if (chromeProcess.stdout) {
          chromeProcess.stdout.on("data", (data) => {
            console.log(`🔧 Chrome stdout: ${data.toString()}`);
          });
        }

        if (chromeProcess.stderr) {
          chromeProcess.stderr.on("data", (data) => {
            console.log(`🔧 Chrome stderr: ${data.toString()}`);
          });
        }

        chromeProcess.on("exit", (code, signal) => {
          console.log(
            `🔧 Chrome process exited with code: ${code}, signal: ${signal}`
          );
        });

        // Debug: Log Chrome process info
        console.log(`🔧 Chrome PID: ${chromeProcess.pid}`);
        console.log(`🔧 Chrome command: ${chromePath}`);
        console.log(`🔧 User data dir: ${userDataDir}`);

        // Đợi Chrome khởi động và kiểm tra kết nối
        let attempts = 0;
        const maxAttempts = 25; // Tăng số lần thử lên 25

        const checkConnection = async () => {
          attempts++;
          try {
            // Kiểm tra xem Chrome process có còn chạy không
            const { exec } = require("child_process");
            const checkProcess = () =>
              new Promise((resolve) => {
                exec(
                  'tasklist /fi "imagename eq chrome.exe"',
                  (error, stdout) => {
                    const isRunning = stdout.includes("chrome.exe");
                    console.log(`🔍 Chrome process running: ${isRunning}`);
                    resolve(isRunning);
                  }
                );
              });

            const isProcessRunning = await checkProcess();

            // Nếu Chrome process không chạy sau 5 lần thử, fallback ngay
            if (!isProcessRunning && attempts >= 5) {
              console.log(
                "⚠️ Chrome process không khởi động được, fallback sang Chromium..."
              );
              reject(new Error("Chrome process failed to start"));
              return;
            }

            const response = await fetch(`http://127.0.0.1:${debugPort}/json`);
            if (response.ok) {
              console.log(
                "✅ Chrome đã khởi động thành công với remote debugging!"
              );
              resolve();
              return;
            }
          } catch (error) {
            // Tiếp tục thử
            console.log(
              `🔄 Thử kết nối lần ${attempts}/${maxAttempts}... (${error.message})`
            );
          }

          if (attempts < maxAttempts) {
            // Giảm thời gian chờ để fallback nhanh hơn
            const waitTime = Math.min(500 + attempts * 100, 1500);
            setTimeout(checkConnection, waitTime);
          } else {
            reject(
              new Error(
                "Không thể kết nối với Chrome sau " + maxAttempts + " lần thử"
              )
            );
          }
        };

        setTimeout(checkConnection, 5000); // Đợi 5 giây trước khi bắt đầu kiểm tra

        chromeProcess.on("error", (error) => {
          console.log("❌ Lỗi khởi động Chrome:", error.message);
          reject(error);
        });
      } catch (spawnError) {
        console.log("❌ Lỗi spawn Chrome process:", spawnError.message);
        reject(spawnError);
      }
    });
  }

  async init() {
    console.log("🚀 Khởi động eBay Search Tool...");

    if (this.config.get("useExistingBrowser")) {
      try {
        // Kết nối với trình duyệt hiện có
        console.log("🔗 Đang kết nối với trình duyệt hiện có...");
        this.browser = await puppeteer.connect({
          browserURL: `http://127.0.0.1:${
            this.config.get("useDefaultProfile") ? 9224 : 9223
          }`,
          defaultViewport: null,
        });

        // Sử dụng tab hiện tại hoặc tạo tab mới
        const pages = await this.browser.pages();
        if (pages.length > 0) {
          this.page = pages[0]; // Sử dụng tab đầu tiên
          console.log("✅ Đã kết nối với tab hiện có!");
        } else {
          this.page = await this.browser.newPage();
          console.log("✅ Đã tạo tab mới!");
        }
      } catch (error) {
        console.log(
          "⚠️  Không thể kết nối với trình duyệt hiện có, khởi động Chrome chính thức..."
        );

        // Tự động tìm và khởi động Chrome chính thức
        const chromePath = this.findChromePath();
        if (chromePath) {
          try {
            await this.launchChromeWithDebugging(chromePath);

            // Thử kết nối lại sau khi khởi động Chrome
            console.log("🔗 Đang kết nối với Chrome chính thức...");
            this.browser = await puppeteer.connect({
              browserURL: `http://127.0.0.1:${
                this.config.get("useDefaultProfile") ? 9224 : 9223
              }`,
              defaultViewport: null,
            });

            const pages = await this.browser.pages();
            if (pages.length > 0) {
              this.page = pages[0];
              console.log("✅ Đã kết nối với Chrome chính thức!");
            } else {
              this.page = await this.browser.newPage();
              console.log("✅ Đã tạo tab mới trên Chrome chính thức!");
            }
          } catch (chromeError) {
            console.log(
              "❌ Lỗi khởi động Chrome chính thức:",
              chromeError.message
            );
            console.log("🔄 Fallback: Sử dụng Puppeteer bundled Chromium...");
            try {
              this.browser = await puppeteer.launch({
                headless: false,
                defaultViewport: null,
                args: [
                  "--no-sandbox",
                  "--disable-setuid-sandbox",
                  "--disable-dev-shm-usage",
                  "--disable-accelerated-2d-canvas",
                  "--no-first-run",
                  "--no-zygote",
                  "--disable-gpu",
                ],
              });

              const pages = await this.browser.pages();
              if (pages.length > 0) {
                this.page = pages[0];
                console.log("✅ Đã khởi động Puppeteer Chromium thành công!");
              } else {
                this.page = await this.browser.newPage();
                console.log("✅ Đã tạo tab mới trên Puppeteer Chromium!");
              }
            } catch (puppeteerError) {
              console.log(
                "❌ Lỗi khởi động Puppeteer Chromium:",
                puppeteerError.message
              );
              throw new Error(
                "Không thể khởi động trình duyệt. Vui lòng cài đặt Google Chrome hoặc kiểm tra quyền truy cập."
              );
            }
          }
        } else {
          // Fallback cho exe: sử dụng Puppeteer bundled Chromium
          console.log(
            "🔄 Fallback: Sử dụng Puppeteer bundled Chromium cho exe..."
          );
          try {
            this.browser = await puppeteer.launch({
              headless: false,
              defaultViewport: null,
              args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-accelerated-2d-canvas",
                "--no-first-run",
                "--no-zygote",
                "--disable-gpu",
              ],
            });

            const pages = await this.browser.pages();
            if (pages.length > 0) {
              this.page = pages[0];
              console.log("✅ Đã khởi động Puppeteer Chromium thành công!");
            } else {
              this.page = await this.browser.newPage();
              console.log("✅ Đã tạo tab mới trên Puppeteer Chromium!");
            }
          } catch (puppeteerError) {
            console.log(
              "❌ Lỗi khởi động Puppeteer Chromium:",
              puppeteerError.message
            );
            throw new Error(
              "Không thể khởi động trình duyệt. Vui lòng cài đặt Google Chrome hoặc kiểm tra quyền truy cập."
            );
          }
        }
      }
    } else {
      // Ưu tiên khởi động Chrome chính thức
      console.log("🚀 Khởi động Chrome chính thức...");
      const chromePath = this.findChromePath();

      if (chromePath) {
        try {
          await this.launchChromeWithDebugging(chromePath);

          // Kết nối với Chrome chính thức vừa khởi động
          console.log("🔗 Đang kết nối với Chrome chính thức...");
          this.browser = await puppeteer.connect({
            browserURL: `http://127.0.0.1:${
              this.config.get("useDefaultProfile") ? 9224 : 9223
            }`,
            defaultViewport: null,
          });

          const pages = await this.browser.pages();
          if (pages.length > 0) {
            this.page = pages[0];
            console.log("✅ Đã kết nối với Chrome chính thức!");
          } else {
            this.page = await this.browser.newPage();
            console.log("✅ Đã tạo tab mới trên Chrome chính thức!");
          }
        } catch (chromeError) {
          console.log(
            "❌ Lỗi khởi động Chrome chính thức:",
            chromeError.message
          );
          console.log("🔄 Fallback: Sử dụng Puppeteer bundled Chromium...");
          try {
            this.browser = await puppeteer.launch({
              headless: false,
              defaultViewport: null,
              args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-accelerated-2d-canvas",
                "--no-first-run",
                "--no-zygote",
                "--disable-gpu",
              ],
            });

            const pages = await this.browser.pages();
            if (pages.length > 0) {
              this.page = pages[0];
              console.log("✅ Đã khởi động Puppeteer Chromium thành công!");
            } else {
              this.page = await this.browser.newPage();
              console.log("✅ Đã tạo tab mới trên Puppeteer Chromium!");
            }
          } catch (puppeteerError) {
            console.log(
              "❌ Lỗi khởi động Puppeteer Chromium:",
              puppeteerError.message
            );
            throw new Error(
              "Không thể khởi động trình duyệt. Vui lòng cài đặt Google Chrome hoặc kiểm tra quyền truy cập."
            );
          }
        }
      } else {
        // Fallback cho exe: sử dụng Puppeteer bundled Chromium
        console.log(
          "🔄 Fallback: Sử dụng Puppeteer bundled Chromium cho exe..."
        );
        try {
          this.browser = await puppeteer.launch({
            headless: false,
            defaultViewport: null,
            args: [
              "--no-sandbox",
              "--disable-setuid-sandbox",
              "--disable-dev-shm-usage",
              "--disable-accelerated-2d-canvas",
              "--no-first-run",
              "--no-zygote",
              "--disable-gpu",
            ],
          });

          const pages = await this.browser.pages();
          if (pages.length > 0) {
            this.page = pages[0];
            console.log("✅ Đã khởi động Puppeteer Chromium thành công!");
          } else {
            this.page = await this.browser.newPage();
            console.log("✅ Đã tạo tab mới trên Puppeteer Chromium!");
          }
        } catch (puppeteerError) {
          console.log(
            "❌ Lỗi khởi động Puppeteer Chromium:",
            puppeteerError.message
          );
          throw new Error(
            "Không thể khởi động trình duyệt. Vui lòng cài đặt Google Chrome hoặc kiểm tra quyền truy cập."
          );
        }
      }
    }

    // Bật chế độ tối ưu tải: chặn image/media/font để thao tác nhanh hơn
    try {
      await this.page.setRequestInterception(true);
      this.page.on("request", (req) => {
        const type = req.resourceType();
        if (type === "image" || type === "media" || type === "font") {
          return req.abort();
        }
        req.continue();
      });
      console.log("⚡ Đã bật tối ưu tải: chặn image/media/font");
    } catch (e) {
      console.log("⚠️ Không thể bật request interception:", e.message);
    }

    console.log("✅ Browser đã sẵn sàng!");
    return true;
  }

  async runningTool() {
    try {
      // Chỉ điều hướng lần đầu, các lần sau chỉ lặp lại action
      if (!this.hasOpenedActionsPage || !this.page || this.page.isClosed()) {
        await this.page.goto(this.actionsPageUrl, { waitUntil: "networkidle2" });
        await this.page.waitForSelector("body", { timeout: 15000 });
        // Bỏ chờ ngẫu nhiên để tăng tốc; tin cậy vào waitForSelector
        this.hasOpenedActionsPage = true;
      }

      // Thực hiện các hành động trên trang
      await actionPage(this.page);

      // Lặp lại bên trong runningTool theo cấu hình thời gian, không reload trang
      if (this.loopEnabled) {
        const scheduleNextCycle = () => {
          this.loopTimer = setTimeout(async () => {
            if (this.isToolRunning) return;
            console.log("🔁 Bắt đầu chu kỳ lặp mới...");
            this.policyReadInSession = false;
            this.isToolRunning = true;
            try {
              // Chỉ chạy lại action mà không điều hướng lại
              await actionPage(this.page);
            } catch (error) {
              console.error("❌ Lỗi chu kỳ:", error);
            } finally {
              this.isToolRunning = false;
              scheduleNextCycle();
            }
          }, this.loopIntervalMs);
        };

        if (this.loopTimer) {
          clearTimeout(this.loopTimer);
          this.loopTimer = null;
        }
        scheduleNextCycle();
      }
    

   


    } catch (error) {
      console.error("❌ Lỗi khi tìm kiếm:", error.message);
      console.error("📋 Chi tiết lỗi:", error.stack);
      // Đảm bảo luôn return mảng rỗng để không làm gián đoạn việc xử lý từ khóa tiếp theo
      return [];
    }
  }
  async close() {
    // Không đóng browser theo yêu cầu: người dùng tự đóng thủ công
    if (this.loopTimer) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
      console.log("⏹️  Đã dừng bộ lặp thời gian.");
    }
    if (this.server) {
      console.log("🔒 Đóng web server...");
      this.server.close();
    }
  }

  // Method để thực hiện tìm kiếm (được gọi từ web interface)
  async runStartTool() {
    try {
      console.log("🔁 Thực hiện một chu kỳ theo thời gian lặp...");
      const webConfig = this.getConfigFromWebInterface();
      this.config.config = webConfig;

      // Giữ nguyên trình duyệt: không đóng tab, chỉ làm mới màn hình cấu hình
      try {
        const configUrl = `http://127.0.0.2:${this.serverPort}`;
        await this.page.goto(configUrl, { waitUntil: "networkidle2" });
        console.log("✅ Đã làm mới màn hình cấu hình");

        try {
          await this.runningTool();
        } catch (runningError) {
          console.log("⚠️  Lỗi khi chạy tool:", runningError.message);
        }
      } catch (configError) {
        console.log("⚠️  Không thể làm mới màn hình cấu hình:", configError.message);
      }

      console.log("✅ Chu kỳ hoàn thành");
    } catch (error) {
      console.error("❌ Lỗi khi chạy chu kỳ:", error.message);
    }
  }

  async run() {
    try {
      console.log("🔧 Đang khởi tạo eBay Search Tool...");

      // 1. Khởi động web server
      console.log("🌐 Đang khởi động web server...");
      const port = await this.startWebServer();

      // 2. Khởi tạo browser (Brave)
      console.log("\n🔧 Đang khởi tạo browser...");
      const initialized = await this.init();
      if (!initialized) {
        console.log("❌ Khởi tạo browser thất bại, thoát chương trình.");
        return;
      }

      // 3. Mở tab config trong Brave
      console.log("🌐 Đang mở giao diện cấu hình...");
      await this.page.goto(`http://127.0.0.2:${port}`, {
        waitUntil: "networkidle2",
      });

      console.log("\n✅ Hệ thống đã sẵn sàng!");
      console.log("📋 Giao diện cấu hình đã được mở trong Chrome");
      console.log('💡 Vui lòng thiết lập "Thời gian lặp (giây)" và nhấn "Bật chế độ lặp"');
      console.log("🖥️  Tool sẽ đợi bạn thao tác từ giao diện web...");

      // 4. Giữ chương trình chạy và đợi user interaction từ web interface
      console.log("\n⏳ Nhấn Ctrl+C để thoát chương trình");

      // Giữ process alive
      await new Promise(() => {});
    } catch (error) {
      console.error("❌ Lỗi:", error.message);
    } finally {
      await this.close();
    }
  }
}

// Khởi chạy ứng dụng
const ebayTool = new EbaySearchTool();
ebayTool.run().catch(console.error);

// Xử lý thoát ứng dụng
process.on("SIGINT", async () => {
  console.log("\n🛑 Đang thoát ứng dụng...");
  await ebayTool.close();
  process.exit(0);
});
