const puppeteer = require("puppeteer-core");
const http = require("http");

class PuppeteerActions {
  constructor(port, profileId, token) {
    this.port = port;
    this.profileId = profileId;
    this.token = token;
    this.browser = null;
    this.page = null;
  }

  async connectToBrowser() {
    return new Promise((resolve, reject) => {
      const url = `http://127.0.0.1:${this.port}/api/v1/profile/start?automation=true&puppeteer=true&profileId=${this.profileId}`;

      http
        .get(url, (resp) => {
          let data = "";

          // Nhận data theo chunks
          resp.on("data", (chunk) => {
            data += chunk;
          });

          resp.on("end", () => {
            try {
              const json = JSON.parse(data);
              // Lấy ws endpoint từ key khả dĩ
              const ws = json.ws || json.wsUrl || json.value;
              if (!ws) throw new Error("WebSocket URL not found in response");
              resolve(ws);
            } catch (err) {
              reject(err);
            }
          });
        })
        .on("error", (err) => {
          reject(err);
        });
    });
  }

  async run(ws) {
    try {
      //Connecting Puppeteer with Mimic instance and performing simple automation.
      const browser = await puppeteer.connect({
        browserWSEndpoint: ws,
        defaultViewport: null,
      });
      const page = await browser.newPage();
      await page.goto("https://sellercentral.amazon.com/home");
      await page.screenshot({
        path: `/home/${process.env.USER}/Desktop/multiloginScreenshot.png`,
      });


      // Find the password input field and type the password
      await page.waitForSelector('input[type="password"][name="password"]', { visible: true });

      // Prompt the user for the password
      const password = await page.evaluate(() => {
        return prompt("Please enter your password:");
      });

      // Type the password into the password field
      await page.type('input[type="password"][name="password"]', password);

      await browser.close();
    } catch (err) {
      console.log(err.message);
    }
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
