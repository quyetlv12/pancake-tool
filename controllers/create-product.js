/**
 * Điền dữ liệu từ màn hình vào các ô input đăng nhập.
 * @param {import('puppeteer').Page} page
 * @param {{ email?: string, password?: string, otp?: string }} creds
 * @returns {Promise<{ success: boolean, details: string[] }>} Kết quả thao tác
 */
async function createProduct(page, creds = {}) {
  const details = [];
  console.log("Bắt đầu nhập liệu...", creds);

  try {
    // ===== Email =====
    const emailSelectors = [
      "#ap_email",
      'input[name="email"]',
      'input[type="email"]',
      'input[placeholder*="Email" i]',
    ];

    if (creds.email) {
      try {
        await page.waitForSelector(emailSelectors.join(", "), {
          visible: true,
          timeout: 15000,
        });
      } catch (e) {
        details.push("Không tìm thấy ô nhập email: " + e.message);
      }

      let emailEl = null;
      for (const sel of emailSelectors) {
        emailEl = await page.$(sel);
        if (emailEl) break;
      }
      if (emailEl) {
        await emailEl.click({ clickCount: 3 });
        await emailEl.type(creds.email, { delay: 150 });
        details.push("Đã nhập email");
      } else {
        details.push("Không tìm thấy ô nhập email để điền");
      }
    }

    // ===== Continue =====
    const continueSelectors = [
      "input#continue",
      "#continue",
      'input[name="continue"]',
    ];
    let continueBtn = null;
    for (const sel of continueSelectors) {
      continueBtn = await page.$(sel);
      if (continueBtn) break;
    }
    if (continueBtn) {
      await continueBtn.click();
      details.push("Đã click nút Continue");
    } else {
      details.push("Không tìm thấy nút Continue");
    }

    // ===== Password =====
    const passwordSelectors = [
      "input#ap_password",
      'input[name="password"]',
      'input[type="password"]',
    ];
    if (creds.password) {
      try {
        await page.waitForSelector(passwordSelectors.join(", "), {
          visible: true,
          timeout: 15000,
        });
      } catch (e) {
        details.push("Không thấy ô mật khẩu ngay sau Continue: " + e.message);
      }
      let passEl = null;
      for (const sel of passwordSelectors) {
        passEl = await page.$(sel);
        if (passEl) break;
      }
      if (passEl) {
        await passEl.click({ clickCount: 3 });
        await passEl.type(creds.password, { delay: 80 });
        details.push("Đã nhập mật khẩu");
      } else {
        details.push("Không tìm thấy ô nhập mật khẩu");
      }
    }

    // ===== Sign-In =====
    const signInSelectors = [
      "#signInSubmit",
      "input#signInSubmit",
      "span#signInSubmit",
    ];
    let signInBtn = null;
    for (const sel of signInSelectors) {
      signInBtn = await page.$(sel);
      if (signInBtn) break;
    }
    if (signInBtn) {
      await signInBtn.click();
      details.push("Đã click nút Sign-In");
    } else {
      details.push("Không tìm thấy nút Sign-In");
    }

    // ===== OTP =====
    const otpSelectors = [
      "#auth-mfa-otpcode",
      'input[name="otp"]',
      'input[name="code"]',
      'input[type="tel"]',
    ];
    if (creds.otp) {
      try {
        await page.waitForSelector(otpSelectors.join(", "), {
          visible: true,
          timeout: 20000,
        });
      } catch (e) {
        details.push("Không thấy ô nhập OTP: " + e.message);
      }
      let otpEl = null;
      for (const sel of otpSelectors) {
        otpEl = await page.$(sel);
        if (otpEl) break;
      }
      if (otpEl) {
        await otpEl.click({ clickCount: 3 });
        await otpEl.type(creds.otp, { delay: 80 });
        details.push("Đã nhập mã xác thực");
      } else {
        details.push("Không tìm thấy ô nhập mã xác thực");
      }

      // Xác nhận OTP nếu có nút
      const confirmSelectors = [
        "#auth-signin-button",
        "span#auth-signin-button",
        "#signInSubmit",
      ];
      let confirmBtn = null;
      for (const sel of confirmSelectors) {
        confirmBtn = await page.$(sel);
        if (confirmBtn) break;
      }
      if (confirmBtn) {
        await confirmBtn.click();
        details.push("Đã xác nhận đăng nhập sau OTP");
      }
    }

    // đợi trang ổn định

    // Giả sử bạn đã có page
    await page.waitForSelector(".full-page-account-switcher-accounts", {
      visible: true,
      timeout: 10000,
    });

    const targetCountry = "Canada";

    // Tìm tất cả các phần tử label quốc gia
    const buttons = await page.$$(
      ".full-page-account-switcher-account-details"
    );

    let found = false;
    for (const btn of buttons) {
      const label = await btn.$(".full-page-account-switcher-account-label");
      if (label) {
        const text = await page.evaluate((el) => el.innerText.trim(), label);
        console.log("🔍 Found label:", text);

        if (text.toLowerCase().includes(targetCountry.toLowerCase())) {
          console.log(`✅ Click vào quốc gia: ${text}`);
          await btn.click();
          found = true;
          break;
        }
      }
    }

    if (!found) {
      console.log(`❌ Không tìm thấy quốc gia "${targetCountry}"`);
    }

    // ===== Add Products =====
    const addProductSelectors = [
      'a[href="/productsearch/ref=xx_catadd_favb_xx"]',
      'a[data-page-id="add-products"]',
    ];
    let addProductLink = null;
    for (const sel of addProductSelectors) {
      addProductLink = await page.$(sel);
      if (addProductLink) break;
    }
    if (addProductLink) {
      await addProductLink.click();
      details.push("Đã click vào nút Add Products");
    } else {
      details.push("Không tìm thấy nút Add Products");
    }

    return { success: true, details };
  } catch (error) {
    console.error("createProduct error:", error);
    return { success: false, details: ["Lỗi: " + error.message] };
  }
}

module.exports = { createProduct };
