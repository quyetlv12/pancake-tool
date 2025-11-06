const fs = require('fs');
const path = require('path');

class Config {
  constructor() {
    this.defaultConfig = {
      intervalSeconds: 1,
      useDefaultProfile: true,
      profileDirectory: "Default"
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

  // Display current configuration
  display() {
    console.log('\n📋 Cấu hình hiện tại:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`⏱️  Thời gian lặp (giây): ${this.config.intervalSeconds}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }

  // Validate configuration
  validate() {
    const errors = [];
    if (!this.config.intervalSeconds || this.config.intervalSeconds <= 0) {
      errors.push('Thời gian lặp (giây) phải là số dương');
    }
    
    return errors;
  }
}

module.exports = Config;