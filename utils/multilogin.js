const axios = require('axios');

/**
 * Class để kết nối và tương tác với MultiLogin API
 */
class MultiLoginAPI {
  /**
   * Khởi tạo MultiLogin API client
   * @param {string} apiUrl - URL của MultiLogin API (mặc định: http://localhost:35000)
   * @param {string} apiKey - API key của MultiLogin (nếu cần)
   */
  constructor(apiUrl = 'http://localhost:35000', apiKey = null) {
    this.apiUrl = apiUrl;
    this.apiKey = apiKey;
    console.log("apiUrl", this.apiUrl);
    
    this.axios = axios.create({
      baseURL: this.apiUrl,
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
      }
    });
  }
  
  /**
   * Cập nhật URL API khi tìm thấy port mới
   * @param {string} newUrl - URL mới của MultiLogin API
   * @returns {MultiLoginAPI} Instance hiện tại để hỗ trợ method chaining
   */
  updateBaseUrl(newUrl) {
    this.apiUrl = newUrl;
    this.axios = axios.create({
      baseURL: newUrl,
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
      }
    });
    return this;
  }

  /**
   * Lấy danh sách tất cả các profile
   * @returns {Promise<Array>} Danh sách các profile
   */
  async getProfiles() {
    try {
      const response = await this.axios.get('/api/v2/profile');

      return response.data;
    } catch (error) {
      console.error('Lỗi khi lấy danh sách profile:', error.message);
      throw error;
    }
  }

  /**
   * Lấy thông tin chi tiết của một profile
   * @param {string} profileId - ID của profile cần lấy thông tin
   * @returns {Promise<Object>} Thông tin chi tiết của profile
   */
  async getProfile(profileId) {
    try {
      const response = await this.axios.get(`/api/v2/profile/${profileId}`);
      return response.data;
    } catch (error) {
      console.error(`Lỗi khi lấy thông tin profile ${profileId}:`, error.message);
      throw error;
    }
  }

  /**
   * Tạo một profile mới
   * @param {Object} profileData - Dữ liệu của profile cần tạo
   * @returns {Promise<Object>} Thông tin của profile đã tạo
   */
  async createProfile(profileData) {
    try {
      const response = await this.axios.post('/api/v2/profile', profileData);
      return response.data;
    } catch (error) {
      console.error('Lỗi khi tạo profile mới:', error.message);
      throw error;
    }
  }

  /**
   * Cập nhật thông tin của một profile
   * @param {string} profileId - ID của profile cần cập nhật
   * @param {Object} profileData - Dữ liệu cập nhật
   * @returns {Promise<Object>} Thông tin của profile đã cập nhật
   */
  async updateProfile(profileId, profileData) {
    try {
      const response = await this.axios.put(`/api/v2/profile/${profileId}`, profileData);
      return response.data;
    } catch (error) {
      console.error(`Lỗi khi cập nhật profile ${profileId}:`, error.message);
      throw error;
    }
  }

  /**
   * Xóa một profile
   * @param {string} profileId - ID của profile cần xóa
   * @returns {Promise<Object>} Kết quả xóa profile
   */
  async deleteProfile(profileId) {
    try {
      const response = await this.axios.delete(`/api/v2/profile/${profileId}`);
      return response.data;
    } catch (error) {
      console.error(`Lỗi khi xóa profile ${profileId}:`, error.message);
      throw error;
    }
  }

  /**
   * Khởi chạy một profile và trả về thông tin browser
   * @param {string} profileId - ID của profile cần khởi chạy
   * @returns {Promise<Object>} Thông tin kết nối browser
   */
  async launchProfile(profileId) {
    try {
      const response = await this.axios.post(`/api/v2/profile/start/${profileId}`);
      return response.data;
    } catch (error) {
      console.error(`Lỗi khi khởi chạy profile ${profileId}:`, error.message);
      throw error;
    }
  }

  /**
   * Đóng một profile đang chạy
   * @param {string} profileId - ID của profile cần đóng
   * @returns {Promise<Object>} Kết quả đóng profile
   */
  async stopProfile(profileId) {
    try {
      const response = await this.axios.post(`/api/v2/profile/stop/${profileId}`);
      return response.data;
    } catch (error) {
      console.error(`Lỗi khi đóng profile ${profileId}:`, error.message);
      throw error;
    }
  }

  /**
   * Kết nối với browser của một profile đang chạy bằng Puppeteer
   * @param {string} profileId - ID của profile
   * @param {Object} puppeteer - Instance của puppeteer đã import
   * @returns {Promise<Object>} Browser và Page object của Puppeteer
   */
  async connectProfileWithPuppeteer(profileId, puppeteer) {
    try {
      // Khởi chạy profile nếu chưa chạy
      const profileInfo = await this.launchProfile(profileId);
      
      if (!profileInfo || !profileInfo.status || profileInfo.status !== 'OK') {
        throw new Error(`Không thể khởi chạy profile ${profileId}`);
      }

      // Lấy thông tin kết nối
      const { value } = profileInfo;
      const wsEndpoint = value.wsEndpoint || value.puppeteer && value.puppeteer.wsEndpoint;
      
      if (!wsEndpoint) {
        throw new Error(`Không tìm thấy WebSocket endpoint cho profile ${profileId}`);
      }

      // Kết nối với browser thông qua WebSocket
      const browser = await puppeteer.connect({
        browserWSEndpoint: wsEndpoint,
        defaultViewport: null
      });

      // Mở page mới
      const pages = await browser.pages();
      const page = pages.length > 0 ? pages[0] : await browser.newPage();

      return { browser, page };
    } catch (error) {
      console.error(`Lỗi khi kết nối với profile ${profileId} bằng Puppeteer:`, error.message);
      throw error;
    }
  }
}

module.exports = MultiLoginAPI;