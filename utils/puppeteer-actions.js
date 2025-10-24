/**
 * Module chứa các hàm thao tác với trình duyệt MultiLogin sử dụng Puppeteer
 */
const puppeteer = require('puppeteer');
const axios = require('axios');

class PuppeteerActions {
  constructor(port, profileId) {
    this.port = port;
    this.profileId = profileId;
    this.baseUrl = `http://127.0.0.1:${port}`;
    this.sessionId = null;
    this.browser = null;
    this.page = null;
  }


  

  /**
   * Kết nối với trình duyệt đã mở bằng Puppeteer
   * @param {string} sessionId - ID phiên làm việc của trình duyệt đã mở
   * @returns {Promise<Object>} Kết quả kết nối
   */
  async connectToBrowser(sessionId) {
    try {
      this.sessionId = sessionId;
      
      // Lấy thông tin về trình duyệt đang chạy
      const infoUrl = `${this.baseUrl}/session/active`;
      const infoResponse = await axios.get(infoUrl);


      console.log("this.baseUrl" , this.baseUrl);
      
      
      if (!infoResponse.data || !infoResponse.data.value || !infoResponse.data.value.includes(sessionId)) {
        throw new Error(`Không tìm thấy phiên làm việc với ID: ${sessionId}`);
      }
      
      // Lấy thông tin về debug port của trình duyệt
      const debugUrl = `${this.baseUrl}/session/get-debug-ws-endpoint/${sessionId}`;
      const debugResponse = await axios.get(debugUrl);
      
      if (!debugResponse.data || !debugResponse.data.value) {
        throw new Error('Không thể lấy được WebSocket endpoint');
      }
      
      const browserWSEndpoint = debugResponse.data.value;
      
      // Kết nối với trình duyệt bằng Puppeteer
      this.browser = await puppeteer.connect({
        browserWSEndpoint,
        defaultViewport: null
      });
      
      // Lấy trang hiện tại hoặc tạo trang mới
      const pages = await this.browser.pages();
      this.page = pages.length > 0 ? pages[0] : await this.browser.newPage();
      
      console.log(`Đã kết nối thành công với trình duyệt, sessionId: ${sessionId}`);
      
      return {
        success: true,
        message: 'Đã kết nối thành công với trình duyệt'
      };
    } catch (error) {
      console.error('Lỗi khi kết nối với trình duyệt:', error);
      throw error;
    }
  }

  /**
   * Điều hướng đến URL
   * @param {string} url - URL cần điều hướng đến
   * @returns {Promise<Object>} Kết quả điều hướng
   */
  async navigate(url) {
    try {
      if (!this.page) {
        throw new Error('Chưa kết nối với trình duyệt');
      }
      
      await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
      
      return {
        success: true,
        message: `Đã điều hướng đến ${url}`,
        title: await this.page.title()
      };
    } catch (error) {
      console.error('Lỗi khi điều hướng:', error);
      throw error;
    }
  }

  /**
   * Nhập liệu vào trường
   * @param {string} selector - CSS selector của trường cần nhập liệu
   * @param {string} text - Nội dung cần nhập
   * @returns {Promise<Object>} Kết quả nhập liệu
   */
  async type(selector, text) {
    try {
      if (!this.page) {
        throw new Error('Chưa kết nối với trình duyệt');
      }
      
      await this.page.waitForSelector(selector, { timeout: 10000 });
      await this.page.click(selector, { clickCount: 3 }); // Chọn toàn bộ nội dung hiện tại
      await this.page.type(selector, text);
      
      return {
        success: true,
        message: `Đã nhập "${text}" vào ${selector}`
      };
    } catch (error) {
      console.error('Lỗi khi nhập liệu:', error);
      throw error;
    }
  }

  /**
   * Click vào phần tử
   * @param {string} selector - CSS selector của phần tử cần click
   * @returns {Promise<Object>} Kết quả click
   */
  async click(selector) {
    try {
      if (!this.page) {
        throw new Error('Chưa kết nối với trình duyệt');
      }
      
      await this.page.waitForSelector(selector, { timeout: 10000 });
      await this.page.click(selector);
      
      return {
        success: true,
        message: `Đã click vào ${selector}`
      };
    } catch (error) {
      console.error('Lỗi khi click:', error);
      throw error;
    }
  }

  /**
   * Chụp ảnh màn hình
   * @returns {Promise<Object>} Kết quả chụp ảnh màn hình
   */
  async screenshot() {
    try {
      if (!this.page) {
        throw new Error('Chưa kết nối với trình duyệt');
      }
      
      const screenshot = await this.page.screenshot({ encoding: 'base64' });
      
      return {
        success: true,
        message: 'Đã chụp ảnh màn hình',
        screenshot
      };
    } catch (error) {
      console.error('Lỗi khi chụp ảnh màn hình:', error);
      throw error;
    }
  }

  /**
   * Đóng kết nối Puppeteer
   * @returns {Promise<Object>} Kết quả đóng kết nối
   */
  async disconnect() {
    try {
      if (this.browser) {
        await this.browser.disconnect();
        this.browser = null;
        this.page = null;
      }
      
      return {
        success: true,
        message: 'Đã đóng kết nối Puppeteer'
      };
    } catch (error) {
      console.error('Lỗi khi đóng kết nối Puppeteer:', error);
      throw error;
    }
  }

  /**
   * Thực hiện demo tự động sau khi mở trình duyệt
   * @param {string} url - URL cần điều hướng đến
   * @returns {Promise<Object>} Kết quả demo
   */
  async runDemo(url = 'https://www.google.com') {
    try {
      if (!this.page) {
        throw new Error('Chưa kết nối với trình duyệt');
      }
      
      // Điều hướng đến Google
      await this.navigate(url);
      
      // Nếu là Google, thực hiện tìm kiếm
      if (url.includes('google.com')) {
        // Đợi và nhập vào ô tìm kiếm
        await this.type('input[name="q"]', 'MultiLogin browser automation');
        
        // Nhấn Enter để tìm kiếm
        await this.page.keyboard.press('Enter');
        
        // Đợi kết quả tìm kiếm
        await this.page.waitForSelector('#search', { timeout: 10000 });
        
        // Chụp ảnh màn hình kết quả
        const screenshotResult = await this.screenshot();
        
        return {
          success: true,
          message: 'Đã thực hiện demo tự động thành công',
          screenshot: screenshotResult.screenshot,
          steps: [
            'Điều hướng đến Google',
            'Nhập từ khóa tìm kiếm',
            'Thực hiện tìm kiếm',
            'Chụp ảnh kết quả'
          ]
        };
      }
      
      // Nếu không phải Google, chỉ chụp ảnh màn hình
      const screenshotResult = await this.screenshot();
      
      return {
        success: true,
        message: 'Đã thực hiện demo tự động thành công',
        screenshot: screenshotResult.screenshot,
        steps: [
          `Điều hướng đến ${url}`,
          'Chụp ảnh màn hình'
        ]
      };
    } catch (error) {
      console.error('Lỗi khi thực hiện demo tự động:', error);
      throw error;
    }
  }
}

module.exports = PuppeteerActions;