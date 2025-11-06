async function clickGenerateContent(page) {
  await page.waitForSelector('kat-button[data-testid="generateButton"]', {
    timeout: 10000,
  });
  await page.waitForTimeout(5000 + Math.random() * 5000);
  // 3️⃣ Click nút Generate content
  const generateBtn = await page.$('kat-button[data-testid="generateButton"]');
  if (generateBtn) {
    // Smooth scroll to button before clicking
    await page.evaluate((btn) => {
      btn.scrollIntoView({ behavior: "smooth", block: "center" });
    }, generateBtn);
    await page.waitForTimeout(600 + Math.random() * 400); // 0.6–1s pause after scroll

    await page.evaluate((btn) => {
      const shadowBtn = btn.shadowRoot
        ? btn.shadowRoot.querySelector("button")
        : btn;
      if (shadowBtn) shadowBtn.click();
    }, generateBtn);
    console.log("✅ Clicked 'Generate content'");
  }

  // Lấy handle element
  const buttonHandle = await page.$('kat-button[data-testid="generateButton"]');

  if (buttonHandle) {
    // Smooth scroll to button before clicking (redundant but safe)
    await page.evaluate((btn) => {
      btn.scrollIntoView({ behavior: "smooth", block: "center" });
    }, buttonHandle);
    await page.waitForTimeout(600 + Math.random() * 400); // 0.6–1s pause after scroll

    // Click qua shadowRoot nếu cần
    await page.evaluate((btn) => {
      // btn là kat-button
      const shadowBtn = btn.shadowRoot
        ? btn.shadowRoot.querySelector("button")
        : btn;
      if (shadowBtn) shadowBtn.click();
    }, buttonHandle);

    console.log("✅ Clicked 'Generate content'");
  } else {
    console.log("❌ Không tìm thấy nút 'Generate content'");
  }
}

module.exports = {
  clickGenerateContent,
};
