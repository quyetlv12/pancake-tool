const puppeteer = require("puppeteer-core");

class PuppeteerActions {
  constructor(port, profileId, token) {
    this.port = port;
    this.profileId = profileId;
    this.token = token;
    this.browser = null;
    this.page = null;
  }

  async connectToBrowser(sessionId) {
    // MultiLogin cung cấp cổng debugging cho profile
    const browserWSEndpoint = `ws://127.0.0.1:${this.port}/devtools/browser/${sessionId}`;
    this.browser = await puppeteer.connect({
      browserWSEndpoint,
      defaultViewport: null,
    });
    const pages = await this.browser.pages();
    this.page = pages[0] || (await this.browser.newPage()); 
  }

  async runDemo() {
    if (!this.page) throw new Error("Chưa kết nối tới trình duyệt");
    await this.page.goto("https://example.com", { waitUntil: "networkidle2" });
    return "Demo hoàn tất";
  }

  async close() {
    if (this.browser) {
      await this.browser.disconnect();
      this.browser = null;
      this.page = null;
    }
  }
}

module.exports = PuppeteerActions;
