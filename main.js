const puppeteer = require("puppeteer");
const Config = require("./config");
const fs = require("fs");
const path = require("path");
const { spawn, exec } = require("child_process");
const os = require("os");
const fetch = require("node-fetch");
const express = require("express");
const { processProductTab, findInputByRegex, configProduct } = require("./productActions.js");
class EbaySearchTool {
  constructor() {
    this.browser = null;
    this.page = null;
    this.config = new Config();
    this.server = null;
    this.isToolRunning = false;
    this.webInterfaceConfig = null;
    this.serverPort = null; // Lưu port của web server
    this.machineId = Math.floor(Math.random() * 100) + 1;
    this.assignedKeyword = null; // Sẽ được gán khi người dùng nhập từ web interface
    this.generatedConfigs = new Map(); // Theo dõi các config đã tạo
    this.configHistory = []; // Lịch sử các config để tránh trùng lặp
    this.policyReadInSession = false; // Theo dõi đã đọc policy trong phiên này chưa
    this.shuffledKeywords = null; // Lưu thứ tự keyword đã random để đảm bảo nhất quán

    console.log(`🤖 Machine ID: ${this.machineId}`);
    console.log(`📝 Từ khóa sẽ được nhập từ web interface`);

    // Random default config khi khởi động
    this.randomizeDefaultConfig();
  }

  // Phương thức này không còn sử dụng vì từ khóa sẽ được nhập từ web interface
  getRandomKeyword() {
    // Trả về null vì từ khóa sẽ được người dùng nhập từ web interface
    return null;
  }

  // Hàm shuffle array sử dụng Fisher-Yates algorithm
  shuffleArray(array) {
    const shuffled = [...array]; // Tạo bản sao để không thay đổi array gốc
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // Hệ thống random nâng cao - tạo config duy nhất cho mỗi lần chạy
  randomizeDefaultConfig() {
    // Tạo seed duy nhất dựa trên timestamp và random
    const timestamp = Date.now();
    const randomSeed = Math.floor(Math.random() * 1000000);
    const uniqueSeed = timestamp + randomSeed;

    // Sử dụng seed để tạo random có thể tái tạo
    const seededRandom = (seed) => {
      const x = Math.sin(seed) * 10000;
      return x - Math.floor(x);
    };

    let currentSeed = uniqueSeed;
    const nextRandom = () => {
      currentSeed = (currentSeed * 9301 + 49297) % 233280;
      return currentSeed / 233280;
    };

    const randomConfig = {
      // Thời gian chờ tìm kiếm (random rộng)
      searchWaitMin: 1 + Math.floor(nextRandom() * 8), // 1-8
      searchWaitMax: 6 + Math.floor(nextRandom() * 15), // 6-20

      // Số lượng sản phẩm (random rộng)
      productCountMin: 1 + Math.floor(nextRandom() * 4), // 1-4
      productCountMax: 3 + Math.floor(nextRandom() * 12), // 3-14
      productCount: 2 + Math.floor(nextRandom() * 8), // 2-9 (fallback)

      // Thời gian xem chi tiết (random rộng)
      detailWaitMin: 1 + Math.floor(nextRandom() * 6), // 1-6
      detailWaitMax: 4 + Math.floor(nextRandom() * 12), // 4-15

      // Thời gian cuộn và chờ (random rộng)
      scrollWait1: 1 + Math.floor(nextRandom() * 5), // 1-5
      scrollWait2: 1 + Math.floor(nextRandom() * 6), // 1-6
      scrollWait3: 2 + Math.floor(nextRandom() * 8), // 2-9
      tabDelay: 1 + Math.floor(nextRandom() * 4), // 1-4

      // Tỷ lệ hành động (random rộng)
      watchlistChance: 1 + Math.floor(nextRandom() * 35), // 1-35%
      saveSellerChance: 1 + Math.floor(nextRandom() * 25), // 1-25%
      contactSellerChance: 30 + Math.floor(nextRandom() * 60), // 30-89%
      policyChance: 5 + Math.floor(nextRandom() * 50), // 5-54%

      // Số lần click ảnh (random rộng)
      imageClickCount: 1 + Math.floor(nextRandom() * 12), // 1-12
      imageWaitMin: 2 + Math.floor(nextRandom() * 8), // 2-9
      imageWaitMax: 5 + Math.floor(nextRandom() * 15), // 5-19

      // Ngưỡng sold (random rộng)
      soldThreshold: 50 + Math.floor(nextRandom() * 500), // 50-549

      // Các tùy chọn boolean (random)
      viewHelpContact: nextRandom() > 0.5, // 50% chance
      viewProduct: nextRandom() > 0.1, // 90% chance
      viewReviews: nextRandom() > 0.25, // 75% chance
      headless: nextRandom() > 0.85, // 15% chance headless
      useExistingBrowser: nextRandom() > 0.6, // 40% chance
      useDefaultProfile: nextRandom() > 0.15, // 85% chance
    };

    // Tạo fingerprint duy nhất cho config này
    const configFingerprint = this.generateConfigFingerprint(
      randomConfig,
      uniqueSeed
    );
    randomConfig.configId = configFingerprint;
    randomConfig.timestamp = timestamp;
    randomConfig.seed = uniqueSeed;

    console.log("🎲 Random config duy nhất được tạo:");
    console.log(`🆔 Config ID: ${configFingerprint}`);
    console.log(`⏰ Timestamp: ${new Date(timestamp).toLocaleString()}`);
    console.log(`🌱 Seed: ${uniqueSeed}`);
    console.log(
      `⏱️  Thời gian chờ tìm kiếm: ${randomConfig.searchWaitMin}-${randomConfig.searchWaitMax}s`
    );
    console.log(
      `📦 Số sản phẩm: ${randomConfig.productCountMin}-${randomConfig.productCountMax}`
    );
    console.log(
      `👁️  Thời gian xem chi tiết: ${randomConfig.detailWaitMin}-${randomConfig.detailWaitMax}s`
    );
    console.log(
      `🖼️  Click ảnh: ${randomConfig.imageClickCount} lần (${randomConfig.imageWaitMin}-${randomConfig.imageWaitMax}s)`
    );
    console.log(
      `📊 Watchlist: ${randomConfig.watchlistChance}%, Seller: ${randomConfig.saveSellerChance}%`
    );
    console.log(
      `🎯 Contact: ${randomConfig.contactSellerChance}%, Policy: ${randomConfig.policyChance}%`
    );
    console.log(
      `🔧 Headless: ${randomConfig.headless}, Browser: ${randomConfig.useExistingBrowser}`
    );

    this.defaultRandomConfig = randomConfig;
  }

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

  // Tạo config duy nhất cho mỗi từ khóa search với kiểm tra trùng lặp
  generateUniqueConfigForKeyword(keyword) {
    // Kiểm tra xem đã có config cho keyword này chưa
    const existingConfig = this.generatedConfigs.get(keyword);
    if (existingConfig) {
      console.log(
        `🔄 Sử dụng lại config cho từ khóa "${keyword}": ${existingConfig.configId}`
      );
      return existingConfig;
    }

    // Tạo seed dựa trên keyword và timestamp với độ phức tạp cao
    const keywordHash = keyword.split("").reduce((a, b) => {
      a = (a << 5) - a + b.charCodeAt(0);
      return a & a;
    }, 0);

    const timestamp = Date.now();
    const randomComponent = Math.floor(Math.random() * 1000000);
    const uniqueSeed =
      Math.abs(keywordHash) + timestamp + randomComponent + this.machineId;

    let currentSeed = uniqueSeed;
    const nextRandom = () => {
      currentSeed = (currentSeed * 9301 + 49297) % 233280;
      return currentSeed / 233280;
    };

    const keywordConfig = {
      // Thời gian chờ tìm kiếm (random rộng hơn)
      searchWaitMin: 1 + Math.floor(nextRandom() * 10), // 1-10
      searchWaitMax: 8 + Math.floor(nextRandom() * 20), // 8-27

      // Số lượng sản phẩm (random rộng hơn)
      productCountMin: 1 + Math.floor(nextRandom() * 5), // 1-5
      productCountMax: 4 + Math.floor(nextRandom() * 16), // 4-19

      // Thời gian xem chi tiết (random rộng hơn)
      detailWaitMin: 1 + Math.floor(nextRandom() * 8), // 1-8
      detailWaitMax: 5 + Math.floor(nextRandom() * 18), // 5-22

      // Thời gian cuộn và chờ (random rộng hơn)
      scrollWait1: 1 + Math.floor(nextRandom() * 7), // 1-7
      scrollWait2: 1 + Math.floor(nextRandom() * 8), // 1-8
      scrollWait3: 2 + Math.floor(nextRandom() * 12), // 2-13
      tabDelay: 1 + Math.floor(nextRandom() * 6), // 1-6

      // Tỷ lệ hành động (random rộng hơn)
      watchlistChance: 1 + Math.floor(nextRandom() * 45), // 1-45%
      saveSellerChance: 1 + Math.floor(nextRandom() * 35), // 1-35%
      contactSellerChance: 25 + Math.floor(nextRandom() * 70), // 25-94%
      policyChance: 5 + Math.floor(nextRandom() * 60), // 5-64%

      // Click ảnh (random rộng hơn)
      imageClickCount: 1 + Math.floor(nextRandom() * 15), // 1-15
      imageWaitMin: 1 + Math.floor(nextRandom() * 10), // 1-10
      imageWaitMax: 6 + Math.floor(nextRandom() * 20), // 6-25

      // Ngưỡng sold (random rộng hơn)
      soldThreshold: 30 + Math.floor(nextRandom() * 700), // 30-729

      // Boolean options với tỷ lệ khác nhau
      viewHelpContact: nextRandom() > 0.3 + nextRandom() * 0.4, // 30-70% chance
      viewProduct: nextRandom() > 0.05 + nextRandom() * 0.15, // 85-95% chance
      viewReviews: nextRandom() > 0.2 + nextRandom() * 0.3, // 70-80% chance
      headless: nextRandom() > 0.8 + nextRandom() * 0.15, // 5-20% chance
      useExistingBrowser: nextRandom() > 0.4 + nextRandom() * 0.4, // 20-60% chance
      useDefaultProfile: nextRandom() > 0.1 + nextRandom() * 0.2, // 70-90% chance
    };

    // Tạo fingerprint cho config của keyword này
    const configFingerprint = this.generateConfigFingerprint(
      keywordConfig,
      uniqueSeed
    );
    keywordConfig.configId = configFingerprint;
    keywordConfig.keyword = keyword;
    keywordConfig.timestamp = timestamp;
    keywordConfig.seed = uniqueSeed;

    // Lưu config vào Map để tránh tạo lại
    this.generatedConfigs.set(keyword, keywordConfig);

    console.log(`🔑 Config hoàn toàn duy nhất cho từ khóa "${keyword}":`);
    console.log(`🆔 Config ID: ${configFingerprint}`);
    console.log(`⏰ Timestamp: ${new Date(timestamp).toLocaleString()}`);
    console.log(`🌱 Seed: ${uniqueSeed}`);
    console.log(
      `⏱️  Search wait: ${keywordConfig.searchWaitMin}-${keywordConfig.searchWaitMax}s`
    );
    console.log(
      `📦 Products: ${keywordConfig.productCountMin}-${keywordConfig.productCountMax}`
    );
    console.log(
      `👁️  Detail wait: ${keywordConfig.detailWaitMin}-${keywordConfig.detailWaitMax}s`
    );
    console.log(
      `🖼️  Image clicks: ${keywordConfig.imageClickCount} (${keywordConfig.imageWaitMin}-${keywordConfig.imageWaitMax}s)`
    );
    console.log(
      `📊 Actions - Watchlist: ${keywordConfig.watchlistChance}%, Seller: ${keywordConfig.saveSellerChance}%`
    );
    console.log(
      `🎯 Contact: ${keywordConfig.contactSellerChance}%, Policy: ${keywordConfig.policyChance}%`
    );
    console.log(
      `🔧 Settings - Headless: ${keywordConfig.headless}, Existing Browser: ${keywordConfig.useExistingBrowser}`
    );

    return keywordConfig;
  }

  // Lấy config từ web interface
  getConfigFromWebInterface() {
    // Lấy từ web interface nếu có, nếu không lấy từ defaultRandomConfig
    const config = this.webInterfaceConfig
      ? { ...this.webInterfaceConfig }
      : { ...this.defaultRandomConfig };

    // Bật các flag UI cố định
    config.viewHelpContact = true;
    config.viewProduct = true;

    // Nếu keyword trống thì thử nạp từ file default_keywords.txt và random thứ tự
    if (
      !config.keyword ||
      (typeof config.keyword === "string" && config.keyword.trim() === "")
    ) {
      try {
        const keywordsFile = path.join(__dirname, "default_keywords.txt");
        if (fs.existsSync(keywordsFile)) {
          const raw = fs.readFileSync(keywordsFile, "utf-8");
          const parsedKeywords = raw
            .split(/[\n,]/)
            .map((k) => k.trim())
            .filter((k) => k.length > 0);
          if (parsedKeywords.length > 0) {
            // Nếu chưa có thứ tự random, tạo mới
            if (this.shuffledKeywords === null) {
              this.shuffledKeywords = this.shuffleArray(parsedKeywords);
              console.log(
                "🎲 Đã random thứ tự keyword từ file default_keywords.txt"
              );
            }
            config.keyword = this.shuffledKeywords.join(",");
          }
        }
      } catch (err) {
        console.log("⚠️  Không thể nạp từ default_keywords.txt:", err.message);
      }
    }

    // Xử lý enablePolicyReading - nếu tắt thì set policyChance = 0
    if (!config.enablePolicyReading) {
      config.policyChance = 0;
    }

    // Xử lý enableContactSeller - nếu tắt thì set contactSellerChance = 0
    if (config.enableContactSeller === false) {
      config.contactSellerChance = 0;
    }

    // Xử lý contactQuestions - đảm bảo là array
    if (!config.contactQuestions || !Array.isArray(config.contactQuestions)) {
      config.contactQuestions = [];
    }

    // Convert string numbers to integers
    [
      "searchWaitMin",
      "searchWaitMax",
      "productCountMin",
      "productCountMax",
      "detailWaitMin",
      "detailWaitMax",
      "watchlistChance",
      "saveSellerChance",
      "imageClickCount",
      "contactSellerChance",
      "policyChance",
    ].forEach((key) => {
      if (config[key] !== undefined && config[key] !== null) {
        config[key] = parseInt(config[key]);
      }
    });

    return config;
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

      // Serve the configuration interface
      app.get("/", (req, res) => {
        try {
          const configInstance = new Config();
          const config = configInstance.getAll();
          // Nếu keyword đang trống, nạp từ default_keywords.txt với thứ tự đã random để hiển thị trên UI
          if (
            !config.keyword ||
            (typeof config.keyword === "string" && config.keyword.trim() === "")
          ) {
            try {
              const keywordsFile = path.join(__dirname, "default_keywords.txt");
              if (fs.existsSync(keywordsFile)) {
                const raw = fs.readFileSync(keywordsFile, "utf-8");
                const parsedKeywords = raw
                  .split(/[\n,]/)
                  .map((k) => k.trim())
                  .filter((k) => k.length > 0);
                if (parsedKeywords.length > 0) {
                  // Sử dụng thứ tự đã random nếu có, nếu không thì tạo mới
                  if (this.shuffledKeywords === null) {
                    this.shuffledKeywords = this.shuffleArray(parsedKeywords);
                    console.log("🎲 Đã random thứ tự keyword cho UI display");
                  }
                  config.keyword = this.shuffledKeywords.join(",");
                }
              }
            } catch (err) {
              console.log(
                "⚠️  Không thể nạp từ default_keywords.txt khi render UI:",
                err.message
              );
            }
          }
          res.render("config", { config: config, message: null });
        } catch (error) {
          console.error("❌ Lỗi khi tải cấu hình:", error.message);
          const defaultConfig = new Config().getAll();
          res.render("config", {
            config: defaultConfig,
            message: {
              type: "error",
              text: "Không thể tải cấu hình, sử dụng cấu hình mặc định",
            },
          });
        }
      });

      // API endpoint để bắt đầu tool
      app.post("/start-tool", async (req, res) => {
        try {
          if (this.isToolRunning) {
            return res.json({ success: false, message: "Tool đang chạy!" });
          }

          console.log("🚀 Bắt đầu chạy tool với cấu hình từ web interface...");

          // Reset trạng thái policy cho phiên mới
          this.policyReadInSession = false;
          console.log("🔄 Reset trạng thái policy cho phiên tìm kiếm mới");

          // Lấy config từ web interface thay vì file
          const webConfig = this.getConfigFromWebInterface();
          this.config.config = webConfig;

          console.log("📋 Cấu hình được sử dụng:", webConfig);

          // Start tool execution
          this.isToolRunning = true;
          this.executeSearchTool()
            .then(() => {
              this.isToolRunning = false;
            })
            .catch((error) => {
              console.error("❌ Lỗi khi chạy tool:", error);
              this.isToolRunning = false;
            });

          res.json({ success: true, message: "Tool đã bắt đầu chạy!" });
        } catch (error) {
          console.error("❌ Lỗi server:", error.message);
          res.status(500).json({
            success: false,
            message: "Có lỗi xảy ra: " + error.message,
          });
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
        try {
          const currentConfig = this.defaultRandomConfig;
          const configInfo = {
            configId: currentConfig?.configId || null,
            timestamp: currentConfig?.timestamp || null,
            seed: currentConfig?.seed || null,
            totalConfigs: this.generatedConfigs.size,
            configHistoryLength: this.configHistory.length,
            machineId: this.machineId,
          };
          res.json(configInfo);
        } catch (error) {
          console.error("❌ Lỗi khi lấy thông tin config:", error.message);
          res.status(500).json({ error: "Có lỗi xảy ra: " + error.message });
        }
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
        try {
          const { keyword } = req.body;
          if (!keyword) {
            return res.status(400).json({ error: "Keyword is required" });
          }

          // Kiểm tra xem đã có config cho keyword này chưa
          const existingConfig = this.generatedConfigs.get(keyword);
          if (existingConfig) {
            res.json({
              configId: existingConfig.configId,
              timestamp: existingConfig.timestamp,
              seed: existingConfig.seed,
              isExisting: true,
            });
          } else {
            // Tạo preview config (không lưu vào Map)
            const previewConfig = this.generateUniqueConfigForKeyword(keyword);
            // Xóa khỏi Map vì đây chỉ là preview
            this.generatedConfigs.delete(keyword);
            res.json({
              configId: previewConfig.configId,
              timestamp: previewConfig.timestamp,
              seed: previewConfig.seed,
              isExisting: false,
            });
          }
        } catch (error) {
          console.error("❌ Lỗi khi preview config:", error.message);
          res.status(500).json({ error: "Có lỗi xảy ra: " + error.message });
        }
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

          const defaultProfileDir = path.join(
            os.homedir(),
            "AppData",
            "Local",
            "Google",
            "Chrome",
            "User Data",
            "Default"
          );
          const ebayProfileDir = path.join(userDataDir, "Default");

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

    console.log("✅ Browser đã sẵn sàng!");
    return true;
  }

  async searchEbay(searchTerm) {
    try {
      console.log(`🔍 Đang tìm kiếm: "${searchTerm}"...`);

      // Điều hướng đến eBay với thời gian đợi tự nhiên
      await this.page.goto("https://sellercentral.amazon.com/home", {
        waitUntil: "networkidle2",
      });

      // Đợi trang load xong và thêm thời gian nghỉ như người dùng thật
      await this.page.waitForSelector("body", { timeout: 15000 });

      // Thời gian nghỉ sau khi trang load (2-4 giây)
      const pageLoadDelay = 2000 + Math.floor(Math.random() * 2000);
      console.log(`⏳ Đợi trang ổn định (${pageLoadDelay}ms)...`);
      await this.page.waitForTimeout(pageLoadDelay);

      // Click nút thêm sản phẩm
      const addButton = await this.page.waitForSelector(
        'a[href="/productsearch/ref=xx_catadd_favb_xx"]'
      );
      await addButton.click();

      // Đợi kết quả tải với thời gian chờ tự nhiên hơn
      console.log("⏳ Đang tải trang...");

      // Thời gian đợi sau khi click search (1-3 giây)
      const addProductWaitDelay = 1000 + Math.floor(Math.random() * 2000);
      console.log(
        `⏳ Đợi trang thêm sản phẩm load (${addProductWaitDelay}ms)...`
      );
      await this.page.waitForTimeout(addProductWaitDelay);

      // Thời gian nghỉ sau khi trang load (2-4 giây)
      const addProductDelay = 2000 + Math.floor(Math.random() * 2000);
      console.log(`⏳ Đợi trang ổn định (${addProductDelay}ms)...`);
      await this.page.waitForTimeout(addProductDelay);

      console.log("hello");

      // Tìm ô tìm kiếm và nhập từ khóa
      // Selector mới cho ô input trong kat-predictive-input với unique-id="katal-id-0"
      // Try multiple possible selectors for the search input

      const inputHandle = await this.page.evaluateHandle(() => {
        const re = /product title|description|keywords/i;
        // Tìm tất cả thẻ input hoặc custom component có placeholder
        const elements = Array.from(document.querySelectorAll("[placeholder]"));
        return (
          elements.find((el) =>
            re.test(el.getAttribute("placeholder") || "")
          ) || null
        );
      });

      if (!inputHandle) {
        throw new Error("Không tìm thấy input phù hợp");
      }

      const searchSelector = inputHandle.asElement();
      await searchSelector.focus();
      // Giả lập người thật gõ từng ký tự với tốc độ ngẫu nhiên
      const humanDelay = () => 40 + Math.floor(Math.random() * 120); // 40-160ms
      for (const char of searchTerm) {
        await this.page.keyboard.type(char, { delay: humanDelay() });
        // Thỉnh thoảng dừng như đang suy nghĩ
        if (Math.random() < 0.08) {
          await this.page.waitForTimeout(180 + Math.floor(Math.random() * 320)); // 180-500ms
        }
      }
      console.log("✅ Đã nhập text thành công!");



      // đợi khoảng 5 giây

      await this.page.waitForTimeout(5000);

      // Tìm button có text khớp regex “Search”
      const buttonHandle = await this.page.evaluateHandle(() => {
        const keyword = /search/i;
        const allButtons = Array.from(
          document.querySelectorAll(
            "button, [role='button'], kat-button, amzn-button"
          )
        );
        for (const btn of allButtons) {
          const text = btn.innerText || btn.textContent || "";
          if (keyword.test(text.trim())) {
            return btn;
          }
          // Nếu là web component có shadow DOM
          if (btn.shadowRoot) {
            const innerText = btn.shadowRoot.textContent || "";
            if (keyword.test(innerText.trim())) {
              return btn.shadowRoot.querySelector("button") || btn;
            }
          }
        }
        return null;
      });

      if (buttonHandle) {
        const element = buttonHandle.asElement();
        if (element) {
          // Kiểm tra disabled
          const isDisabled = await this.page.evaluate(
            (el) => el.disabled,
            element
          );
          if (isDisabled) {
            console.warn("⚠️ Button Search đang bị disabled, không thể click.");
          } else {
            await element.scrollIntoViewIfNeeded();
            await element.click();
            console.log("✅ Clicked Search button!");
          }
        } else {
          console.warn("❌ Không tìm thấy button hợp lệ.");
        }
      } else {
        console.warn("❌ Không tìm thấy nút Search.");
      }

      // Đợi kết quả tải với thời gian chờ tự nhiên hơn
      console.log("⏳ Đang tải trang...");

      // Thời gian đợi sau khi click search (1-3 giây)
      const searchWaitDelay = 1000 + Math.floor(Math.random() * 2000);
      console.log(`⏳ Đợi trang thêm sản phẩm load (${searchWaitDelay}ms)...`);
      await this.page.waitForTimeout(searchWaitDelay);

      // Thời gian nghỉ sau khi trang load (2-4 giây)
      const searchDelay = 2000 + Math.floor(Math.random() * 2000);
      console.log(`⏳ Đợi trang ổn định (${searchDelay}ms)...`);
      await this.page.waitForTimeout(searchDelay);

      // Đợi toàn bộ <kat-link> xuất hiện
      await this.page.waitForSelector("kat-link");

      // Tìm phần tử có text “Create a new listing”
      const linkHandle = await this.page.evaluateHandle(() => {
        const regex = /create\s+a\s+new\s+listing/i;

        // lấy tất cả kat-link và link role
        const elements = Array.from(
          document.querySelectorAll("kat-link, a, [role='link']")
        );

        for (const el of elements) {
          // kiểm tra text ngoài
          const text = (el.innerText || el.textContent || "").trim();
          if (regex.test(text)) return el;

          // nếu có shadowRoot — kiểm tra text bên trong shadow DOM
          if (el.shadowRoot) {
            const innerText = el.shadowRoot.textContent || "";
            if (regex.test(innerText.trim())) return el;
          }
        }
        return null;
      });

      if (linkHandle) {
        const element = linkHandle.asElement();
        if (element) {
          await element.scrollIntoViewIfNeeded();
          await element.click();
          console.log("✅ Clicked: Create a new listing");
        } else {
          console.log("❌ Không tìm thấy element hợp lệ");
        }
      } else {
        console.log("❌ Không tìm thấy link 'Create a new listing'");
      }


      // Thời gian đợi sau khi click create new listing (1-3 giây)
      const createWaitDelay = 1000 + Math.floor(Math.random() * 2000);
      console.log(`⏳ Đợi trang thêm sản phẩm load (${createWaitDelay}ms)...`);
      await this.page.waitForTimeout(createWaitDelay);



      await configProduct(this.page);
    } catch (error) {
      console.error("❌ Lỗi khi tìm kiếm:", error.message);
      console.error("📋 Chi tiết lỗi:", error.stack);
      // Đảm bảo luôn return mảng rỗng để không làm gián đoạn việc xử lý từ khóa tiếp theo
      return [];
    }
  }

  displayResults(products) {
    console.log(`\n📦 Số lượng sản phẩm tìm thấy: ${products.length}`);
    if (products.length === 0) {
      console.log("❌ Không tìm thấy sản phẩm nào!");
      return;
    }

    console.log("\n🎉 Kết quả tìm kiếm:");
    console.log("=".repeat(80));

    products.forEach((product, index) => {
      console.log(`\n📦 Sản phẩm ${index + 1}:`);
      if (product.searchKeyword)
        console.log(`🔍 Từ khóa: ${product.searchKeyword}`);
      console.log(`📝 Tiêu đề: ${product.title}`);
      console.log(`💰 Giá: ${product.price}`);
      if (product.subtitle) console.log(`📄 Mô tả: ${product.subtitle}`);
      if (product.delivery) console.log(`🚚 Giao hàng: ${product.delivery}`);
      if (product.location) console.log(`📍 Vị trí: ${product.location}`);
      console.log(`🔗 Link: ${product.link}`);
      console.log("-".repeat(80));
    });
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      console.log("🔒 Đã đóng browser.");
    }
    if (this.server) {
      console.log("🔒 Đóng web server...");
      this.server.close();
    }
  }

  // Method để thực hiện tìm kiếm (được gọi từ web interface)
  async executeSearchTool() {
    try {
      console.log("🔧 Bắt đầu thực hiện tìm kiếm...");

      // Lấy config từ web interface
      const webConfig = this.getConfigFromWebInterface();
      console.log("📋 Config từ web interface:", webConfig);

      // Nếu không có từ khóa từ giao diện, thử nạp từ file mặc định với thứ tự đã random
      if (!webConfig.keyword || webConfig.keyword.trim() === "") {
        try {
          const keywordsFile = path.join(__dirname, "default_keywords.txt");
          const raw = fs.readFileSync(keywordsFile, "utf-8");
          const parsedKeywords = raw
            .split(/[\,\n]/)
            .map((k) => k.trim())
            .filter((k) => k.length > 0);
          if (parsedKeywords.length > 0) {
            // Sử dụng thứ tự đã random nếu có, nếu không thì tạo mới
            if (this.shuffledKeywords === null) {
              this.shuffledKeywords = this.shuffleArray(parsedKeywords);
              console.log("🎲 Đã random thứ tự keyword cho search");
            }
            webConfig.keyword = this.shuffledKeywords.join(",");
            console.log(
              `📚 Đã nạp ${this.shuffledKeywords.length} từ khóa từ file default_keywords.txt với thứ tự đã random`
            );
          } else {
            console.log(
              "⚠️  File default_keywords.txt không chứa từ khóa hợp lệ."
            );
          }
        } catch (err) {
          console.log(
            "❌ Không thể đọc file default_keywords.txt:",
            err.message
          );
        }
      }

      // Validate configuration trước khi chạy sau khi đã thử nạp từ file
      if (!webConfig.keyword || webConfig.keyword.trim() === "") {
        console.log("❌ Lỗi cấu hình:");
        console.log(
          "   - Từ khóa tìm kiếm không được để trống và không thể nạp từ file default_keywords.txt"
        );
        return;
      }

      const keyword = webConfig.keyword;
      console.log("🔑 Từ khóa lấy được:", keyword);

      // Cập nhật config object để các method khác có thể sử dụng
      this.config.config = webConfig;

      if (keyword && keyword.trim()) {
        console.log(`🎯 Sử dụng từ khóa từ cấu hình: ${keyword}`);

        // Tách từ khóa theo dấu phẩy
        const keywords = keyword
          .split(",")
          .map((k) => k.trim())
          .filter((k) => k.length > 0);
        console.log(
          `📝 Đã tách thành ${keywords.length} từ khóa: ${keywords.join(", ")}`
        );
        console.log("🔍 Chi tiết từng từ khóa:");
        keywords.forEach((kw, index) => {
          console.log(`   ${index + 1}. "${kw}" (độ dài: ${kw.length})`);
        });

        console.log("keywords", keywords);

        let allProducts = [];

        console.log(`🚀 Bắt đầu vòng lặp xử lý ${keywords.length} từ khóa...`);
        for (let i = 0; i < keywords.length; i++) {
          const currentKeyword = keywords[i];
          console.log(
            `\n🔄 [${i + 1}/${
              keywords.length
            }] Bắt đầu tìm kiếm từ khóa: "${currentKeyword}"`
          );
          console.log(
            `🔍 Debug: Từ khóa hiện tại có độ dài ${currentKeyword.length} ký tự`
          );
          console.log(
            `📊 Debug: Tổng số sản phẩm đã tìm được: ${allProducts.length}`
          );
          console.log(
            `⏰ Debug: Thời gian hiện tại: ${new Date().toLocaleTimeString()}`
          );

          try {
            await this.searchEbay(currentKeyword);

            // const products = await this.searchEbay(currentKeyword);
            // console.log(
            //   `✅ [${i + 1}/${
            //     keywords.length
            //   }] Hoàn thành tìm kiếm từ khóa: "${currentKeyword}"`
            // );
            // console.log(
            //   `📦 Tìm thấy ${products.length} sản phẩm cho từ khóa "${currentKeyword}"`
            // );

            // // Thêm thông tin từ khóa vào mỗi sản phẩm
            // const productsWithKeyword = products.map((product) => ({
            //   ...product,
            //   searchKeyword: currentKeyword,
            // }));

            // console.log(
            //   `📈 Debug: Thêm ${productsWithKeyword.length} sản phẩm vào danh sách tổng`
            // );
            // allProducts = allProducts.concat(productsWithKeyword);
            // console.log(
            //   `📊 Debug: Tổng số sản phẩm sau khi thêm: ${allProducts.length}`
            // );
            // console.log(`🔄 Debug: Chuẩn bị chuyển sang từ khóa tiếp theo...`);

            // // Đóng tất cả tab cũ trước khi chuyển sang từ khóa mới
            // if (i < keywords.length - 1) {
            //   console.log(
            //     '🗂️  Đóng tất cả tab cũ của từ khóa "' + currentKeyword + '"...'
            //   );
            //   const pages = await this.browser.pages();

            //   // Giữ lại tab đầu tiên (tab chính) và đóng các tab khác
            //   for (let j = 1; j < pages.length; j++) {
            //     try {
            //       await pages[j].close();
            //       console.log(`🗑️  Đã đóng tab ${j}`);
            //     } catch (closeError) {
            //       console.log(
            //         `⚠️  Không thể đóng tab ${j}: ${closeError.message}`
            //       );
            //     }
            //   }

            //   console.log(`✅ Đã đóng ${pages.length - 1} tab cũ`);

            //   // Đợi một chút sau khi đóng tab (giống người dùng thật)
            //   const cleanupDelay = 1500 + Math.random() * 2000; // 1.5-3.5s
            //   console.log(
            //     `⏳ Đợi sau khi đóng tab (${Math.round(cleanupDelay)}ms)...`
            //   );
            //   await this.page.waitForTimeout(cleanupDelay);

            //   // Quay về trang chính eBay để chuẩn bị tìm kiếm từ khóa tiếp theo
            //   console.log("🏠 Quay về trang chính eBay...");
            //   try {
            //     await this.page.goto("https://sellercentral.amazon.com/home", {
            //       waitUntil: "networkidle2",
            //       timeout: 30000,
            //     });
            //     console.log("✅ Đã quay về trang chính eBay");

            //     // Đợi trang tải hoàn toàn
            //     await this.page.waitForTimeout(1500 + Math.random() * 1000); // 1.5-2.5s
            //   } catch (homeError) {
            //     console.log(
            //       "⚠️  Lỗi khi quay về trang chính:",
            //       homeError.message
            //     );
            //   }

            //   // Đợi trước khi tìm kiếm từ khóa tiếp theo (giống người dùng nghỉ ngơi)
            //   const keywordDelay = 3000 + Math.random() * 4000; // 3-7s
            //   console.log(
            //     `⏳ Nghỉ ngơi trước khi tìm từ khóa tiếp theo (${Math.round(
            //       keywordDelay
            //     )}ms)...`
            //   );
            //   await this.page.waitForTimeout(keywordDelay);
            // }
          } catch (searchError) {
            console.error(
              `❌ [${i + 1}/${
                keywords.length
              }] Lỗi khi tìm kiếm từ khóa "${currentKeyword}":`,
              searchError.message
            );
            console.error("📋 Chi tiết lỗi:", searchError.stack);

            // Đóng tất cả tab ngay cả khi có lỗi
            if (i < keywords.length - 1) {
              console.log("🗂️  Đóng tất cả tab do lỗi...");
              try {
                const pages = await this.browser.pages();
                for (let j = 1; j < pages.length; j++) {
                  try {
                    await pages[j].close();
                  } catch (closeError) {
                    // Bỏ qua lỗi đóng tab
                  }
                }

                // Quay về trang chính eBay
                await this.page.goto("https://sellercentral.amazon.com/home", {
                  waitUntil: "networkidle2",
                });
                console.log("✅ Đã clean up và quay về trang chính");
              } catch (cleanupError) {
                console.log("⚠️  Lỗi khi clean up:", cleanupError.message);
              }
            }

            console.log(
              `🔄 [${i + 1}/${
                keywords.length
              }] Tiếp tục với từ khóa tiếp theo...`
            );
            // Đảm bảo tiếp tục với từ khóa tiếp theo
            continue;
          }
        }

        console.log(`\n🎉 Hoàn thành tất cả ${keywords.length} từ khóa!`);
        console.log(`📊 Tổng cộng tìm thấy ${allProducts.length} sản phẩm`);

        // Đóng tất cả tab sau khi hoàn thành
        console.log("🗂️  Đóng tất cả tab sau khi hoàn thành...");
        const finalPages = await this.browser.pages();

        // Giữ lại tab đầu tiên (tab chính) và đóng các tab khác
        for (let j = 1; j < finalPages.length; j++) {
          try {
            await finalPages[j].close();
            console.log(`🗑️  Đã đóng tab ${j}`);
          } catch (closeError) {
            console.log(`⚠️  Không thể đóng tab ${j}: ${closeError.message}`);
          }
        }

        console.log(`✅ Đã đóng ${finalPages.length - 1} tab cuối cùng`);
        // this.displayResults(allProducts);

        // Quay về màn hình config để nhập từ khóa mới
        console.log("\n🔄 Quay về màn hình config để nhập từ khóa mới...");

        // Reset thứ tự random keywords để lần tìm kiếm tiếp theo có thứ tự khác
        this.shuffledKeywords = null;
        console.log(
          "🎲 Đã reset thứ tự random keywords cho lần tìm kiếm tiếp theo"
        );

        try {
          const configUrl = `http://127.0.0.2:${this.serverPort}`;
          await this.page.goto(configUrl, { waitUntil: "networkidle2" });
          console.log("✅ Đã quay về màn hình config!");
          console.log('💡 Vui lòng nhập từ khóa mới và bấm "Bắt đầu tìm kiếm"');
        } catch (configError) {
          console.log(
            "⚠️  Lỗi khi quay về màn hình config:",
            configError.message
          );
        }
      } else {
        console.log("⚠️  Không có từ khóa để tìm kiếm!");
      }
    } catch (error) {
      console.error("❌ Lỗi khi thực hiện tìm kiếm:", error.message);
      throw error;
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
      console.log(
        '💡 Vui lòng cấu hình các tham số và nhấn nút "Bắt đầu tìm kiếm"'
      );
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
