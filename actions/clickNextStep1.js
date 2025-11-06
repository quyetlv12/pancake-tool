/**
 * Click vào kat-button bất kỳ (dùng cho các nút web component)
 * @param {object} page - Puppeteer Page instance
 * @param {string} selector - CSS selector (ví dụ: 'kat-button[data-testid="generateButton"]')
 * @param {string} label - Log label để dễ debug
 */
async function clickKatButton(page, selector, label = "button") {
  try {
    // Đợi phần tử xuất hiện
    await page.waitForSelector(selector, { visible: true, timeout: 10000 });
    const buttonHandle = await page.$(selector);

    if (!buttonHandle) {
      console.log(`❌ Không tìm thấy ${label}`);
      return false;
    }

    // Cuộn tới nút
    await page.evaluate((btn) => {
      btn.scrollIntoView({ behavior: "smooth", block: "center" });
    }, buttonHandle);

    // Dừng nhẹ trước khi click
    await page.waitForTimeout(600 + Math.random() * 400);

    // Click qua shadowRoot nếu có
    await page.evaluate((btn) => {
      const shadowBtn = btn.shadowRoot
        ? btn.shadowRoot.querySelector("button")
        : btn;
      if (shadowBtn) shadowBtn.click();
    }, buttonHandle);

    console.log(`✅ Clicked '${label}'`);
    return true;
  } catch (err) {
    console.error(`⚠️ Lỗi khi click '${label}':`, err.message);
    return false;
  }
}



async function clickNextStep1(page) {
  await page.waitForTimeout(Math.random() * 5000);
  await clickKatButton(page, "kat-button#next-button", "Next");
}

async function clickNextStep2(page) {
  await page.waitForTimeout(Math.random() * 5000);
  await clickKatButton(page, "kat-button#submit-button", "Next");
}
module.exports = {
  clickNextStep1,
  clickNextStep2
};
