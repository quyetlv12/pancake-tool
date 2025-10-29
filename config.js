const fs = require('fs');
const path = require('path');

class Config {
  constructor() {
    this.defaultConfig = {
      keyword: '',
      productCount: 5,
      searchWait: 3,
      scrollWait1: 2,
      scrollWait2: 2,
      scrollWait3: 5,
      detailWait: 5,
      tabDelay: 1,
      headless: false,
      viewProduct: true,
      viewReviews: true,
      useExistingBrowser: false,
      useDefaultProfile: true,
      browserExecutablePath: '',
      imageClickCount: 3,
      enableContactSeller: true,
      contactSellerChance: 70,
      policyChance: 30
    };
    
    this.config = this.loadConfig();
  }

  loadConfig() {
    const configPath = path.join(__dirname, 'config.json');
    
    try {
      if (fs.existsSync(configPath)) {
        const configData = fs.readFileSync(configPath, 'utf8');
        const parsedConfig = JSON.parse(configData);
        
        // Merge with default config to ensure all properties exist
        return { ...this.defaultConfig, ...parsedConfig };
      }
    } catch (error) {
      console.log('⚠️  Không thể đọc file config.json, sử dụng cấu hình mặc định');
    }
    
    return this.defaultConfig;
  }

  saveConfig(newConfig) {
    const configPath = path.join(__dirname, 'config.json');
    
    try {
      this.config = { ...this.config, ...newConfig };
      fs.writeFileSync(configPath, JSON.stringify(this.config, null, 2));
      console.log('✅ Cấu hình đã được lưu vào config.json');
      return true;
    } catch (error) {
      console.error('❌ Lỗi khi lưu cấu hình:', error.message);
      return false;
    }
  }

  get(key) {
    return this.config[key];
  }

  set(key, value) {
    this.config[key] = value;
  }

  getAll() {
    return { ...this.config };
  }

  // Convert time values to milliseconds
  getTimeMs(key) {
    return this.config[key] * 1000;
  }

  // Display current configuration
  display() {
    console.log('\n📋 Cấu hình hiện tại:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`🔍 Từ khóa: ${this.config.keyword || 'Chưa thiết lập'}`);
    console.log(`📦 Số sản phẩm mở tab: ${this.config.productCount}`);
    console.log(`⏱️  Thời gian đợi tìm kiếm: ${this.config.searchWait}s`);
    console.log(`📜 Thời gian đợi cuộn 1: ${this.config.scrollWait1}s`);
    console.log(`📜 Thời gian đợi cuộn 2: ${this.config.scrollWait2}s`);
    console.log(`📜 Thời gian đợi cuộn cuối: ${this.config.scrollWait3}s`);
    console.log(`👁️  Thời gian xem chi tiết: ${this.config.detailWait}s`);
    console.log(`⏳ Thời gian đợi giữa tab: ${this.config.tabDelay}s`);
    console.log(`🖥️  Chế độ ẩn: ${this.config.headless ? 'Bật' : 'Tắt'}`);
    console.log(`📄 Xem chi tiết: ${this.config.viewProduct ? 'Bật' : 'Tắt'}`);
    console.log(`⭐ Xem đánh giá: ${this.config.viewReviews ? 'Bật' : 'Tắt'}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  // Validate configuration
  validate() {
    const errors = [];
    
    if (!this.config.keyword || this.config.keyword.trim() === '') {
      errors.push('Từ khóa tìm kiếm không được để trống');
    }
    
    if (this.config.productCount < 1 || this.config.productCount > 20) {
      errors.push('Số sản phẩm phải từ 1 đến 20');
    }
    
    if (this.config.searchWait < 1 || this.config.searchWait > 10) {
      errors.push('Thời gian đợi tìm kiếm phải từ 1 đến 10 giây');
    }
    
    if (this.config.imageClickCount < 1 || this.config.imageClickCount > 10) {
      errors.push('Số lượng hình ảnh click phải từ 1 đến 10');
    }
    
    return errors;
  }
}

module.exports = Config;