/**
 * Module chứa các hàm thao tác với trình duyệt MultiLogin
 */
const axios = require('axios');
const MultiLoginAPI = require('./multilogin');

class BrowserActions {
  constructor(port, profileId) {
    this.port = port;
    this.profileId = profileId;
    this.baseUrl = `http://127.0.0.1:${port}`;
    this.sessionId = null;
    this.multiLoginApi = new MultiLoginAPI(`http://localhost:${port}`);
  }

  /**
   * Mở trình duyệt MultiLogin với profile đã chọn
   * @returns {Promise<Object>} Thông tin phiên làm việc
   */
  async openBrowser() {
    try {
      // Tạo timestamp
      const timestamp = Math.floor(Date.now() / 1000);
      
      // Tạo URL để mở trình duyệt
      const openUrl = `${this.baseUrl}/session/open/${this.profileId}?ts=${timestamp}`;
      
      // Gọi API để mở trình duyệt
      const response = await axios.get(openUrl);
      
      if (response.status === 200 && response.data) {
        this.sessionId = response.data.value;
        console.log(`Đã mở trình duyệt với sessionId: ${this.sessionId}`);
        return {
          success: true,
          sessionId: this.sessionId,
          message: "Đã mở trình duyệt MultiLogin thành công"
        };
      } else {
        throw new Error("Không nhận được sessionId từ MultiLogin");
      }
    } catch (error) {
      console.error("Lỗi khi mở trình duyệt MultiLogin:", error);
      throw error;
    }
  }

  /**
   * Đóng trình duyệt MultiLogin
   * @returns {Promise<Object>} Kết quả đóng trình duyệt
   */
  async closeBrowser() {
    try {
      if (!this.sessionId) {
        throw new Error("Không có phiên làm việc nào đang mở");
      }
      
      // Tạo URL để đóng trình duyệt
      const closeUrl = `${this.baseUrl}/session/close/${this.sessionId}`;
      
      // Gọi API để đóng trình duyệt
      const response = await axios.get(closeUrl);
      
      if (response.status === 200) {
        console.log(`Đã đóng trình duyệt với sessionId: ${this.sessionId}`);
        this.sessionId = null;
        return {
          success: true,
          message: "Đã đóng trình duyệt MultiLogin thành công"
        };
      } else {
        throw new Error("Không thể đóng trình duyệt MultiLogin");
      }
    } catch (error) {
      console.error("Lỗi khi đóng trình duyệt MultiLogin:", error);
      throw error;
    }
  }

  /**
   * Lấy thông tin phiên làm việc hiện tại
   * @returns {Promise<Object>} Thông tin phiên làm việc
   */
  async getSessionInfo() {
    try {
      if (!this.sessionId) {
        throw new Error("Không có phiên làm việc nào đang mở");
      }
      
      // Tạo URL để lấy thông tin phiên
      const infoUrl = `${this.baseUrl}/session/get/${this.sessionId}`;
      
      // Gọi API để lấy thông tin
      const response = await axios.get(infoUrl);
      
      if (response.status === 200) {
        return {
          success: true,
          sessionInfo: response.data,
          message: "Đã lấy thông tin phiên làm việc thành công"
        };
      } else {
        throw new Error("Không thể lấy thông tin phiên làm việc");
      }
    } catch (error) {
      console.error("Lỗi khi lấy thông tin phiên làm việc:", error);
      throw error;
    }
  }

  /**
   * Điều hướng đến một URL
   * @param {string} url URL cần điều hướng đến
   * @returns {Promise<Object>} Kết quả điều hướng
   */
  async navigate(url) {
    try {
      if (!this.sessionId) {
        throw new Error("Không có phiên làm việc nào đang mở");
      }
      
      // Tạo URL để điều hướng
      const navigateUrl = `${this.baseUrl}/session/navigate/${this.sessionId}`;
      
      // Gọi API để điều hướng
      const response = await axios.post(navigateUrl, { url });
      
      if (response.status === 200) {
        return {
          success: true,
          message: `Đã điều hướng đến ${url} thành công`
        };
      } else {
        throw new Error(`Không thể điều hướng đến ${url}`);
      }
    } catch (error) {
      console.error(`Lỗi khi điều hướng đến ${url}:`, error);
      throw error;
    }
  }

  /**
   * Nhập liệu vào một trường input
   * @param {string} selector CSS selector của trường input
   * @param {string} text Nội dung cần nhập
   * @returns {Promise<Object>} Kết quả nhập liệu
   */
  async typeText(selector, text) {
    try {
      if (!this.sessionId) {
        throw new Error("Không có phiên làm việc nào đang mở");
      }
      
      // Tạo URL để nhập liệu
      const typeUrl = `${this.baseUrl}/session/execute/${this.sessionId}`;
      
      // Script để nhập liệu
      const script = `
        (function() {
          const element = document.querySelector('${selector}');
          if (!element) return { success: false, message: 'Không tìm thấy phần tử' };
          
          element.value = '${text}';
          element.dispatchEvent(new Event('input', { bubbles: true }));
          element.dispatchEvent(new Event('change', { bubbles: true }));
          
          return { success: true, message: 'Đã nhập liệu thành công' };
        })();
      `;
      
      // Gọi API để thực thi script
      const response = await axios.post(typeUrl, { script });
      
      if (response.status === 200 && response.data.value && response.data.value.success) {
        return {
          success: true,
          message: `Đã nhập "${text}" vào ${selector} thành công`
        };
      } else {
        throw new Error(`Không thể nhập liệu vào ${selector}`);
      }
    } catch (error) {
      console.error(`Lỗi khi nhập liệu vào ${selector}:`, error);
      throw error;
    }
  }

  /**
   * Click vào một phần tử
   * @param {string} selector CSS selector của phần tử
   * @returns {Promise<Object>} Kết quả click
   */
  async click(selector) {
    try {
      if (!this.sessionId) {
        throw new Error("Không có phiên làm việc nào đang mở");
      }
      
      // Tạo URL để click
      const clickUrl = `${this.baseUrl}/session/execute/${this.sessionId}`;
      
      // Script để click
      const script = `
        (function() {
          const element = document.querySelector('${selector}');
          if (!element) return { success: false, message: 'Không tìm thấy phần tử' };
          
          element.click();
          
          return { success: true, message: 'Đã click thành công' };
        })();
      `;
      
      // Gọi API để thực thi script
      const response = await axios.post(clickUrl, { script });
      
      if (response.status === 200 && response.data.value && response.data.value.success) {
        return {
          success: true,
          message: `Đã click vào ${selector} thành công`
        };
      } else {
        throw new Error(`Không thể click vào ${selector}`);
      }
    } catch (error) {
      console.error(`Lỗi khi click vào ${selector}:`, error);
      throw error;
    }
  }

  /**
   * Chụp ảnh màn hình
   * @returns {Promise<Object>} Kết quả chụp ảnh và dữ liệu ảnh dạng base64
   */
  async takeScreenshot() {
    try {
      if (!this.sessionId) {
        throw new Error("Không có phiên làm việc nào đang mở");
      }
      
      // Tạo URL để chụp ảnh
      const screenshotUrl = `${this.baseUrl}/session/screenshot/${this.sessionId}`;
      
      // Gọi API để chụp ảnh
      const response = await axios.get(screenshotUrl);
      
      if (response.status === 200 && response.data.value) {
        return {
          success: true,
          screenshot: response.data.value,
          message: "Đã chụp ảnh màn hình thành công"
        };
      } else {
        throw new Error("Không thể chụp ảnh màn hình");
      }
    } catch (error) {
      console.error("Lỗi khi chụp ảnh màn hình:", error);
      throw error;
    }
  }

  /**
   * Chờ cho đến khi một phần tử xuất hiện trên trang
   * @param {string} selector CSS selector của phần tử
   * @param {number} timeout Thời gian chờ tối đa (ms)
   * @returns {Promise<Object>} Kết quả chờ đợi
   */
  async waitForElement(selector, timeout = 10000) {
    try {
      if (!this.sessionId) {
        throw new Error("Không có phiên làm việc nào đang mở");
      }
      
      // Tạo URL để thực thi script
      const waitUrl = `${this.baseUrl}/session/execute/${this.sessionId}`;
      
      // Script để chờ phần tử
      const script = `
        (function() {
          return new Promise((resolve) => {
            const startTime = Date.now();
            
            function checkElement() {
              const element = document.querySelector('${selector}');
              
              if (element) {
                resolve({ success: true, message: 'Đã tìm thấy phần tử' });
                return;
              }
              
              if (Date.now() - startTime > ${timeout}) {
                resolve({ success: false, message: 'Hết thời gian chờ' });
                return;
              }
              
              setTimeout(checkElement, 100);
            }
            
            checkElement();
          });
        })();
      `;
      
      // Gọi API để thực thi script
      const response = await axios.post(waitUrl, { script, timeout: timeout + 1000 });
      
      if (response.status === 200 && response.data.value && response.data.value.success) {
        return {
          success: true,
          message: `Đã tìm thấy phần tử ${selector}`
        };
      } else {
        throw new Error(`Không tìm thấy phần tử ${selector} sau ${timeout}ms`);
      }
    } catch (error) {
      console.error(`Lỗi khi chờ phần tử ${selector}:`, error);
      throw error;
    }
  }
}

module.exports = { BrowserActions };