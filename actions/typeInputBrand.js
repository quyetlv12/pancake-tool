async function typeInputBrand(page, product) {
  console.log("bắt đầu nhập từ khoá");

  // brand
  // Wait for the kat-input with name="brand-0-value" to be visible
  await page.waitForSelector('kat-input[name="brand-0-value"]', {
    visible: true,
  });
  const brandInput = await page.$('kat-input[name="brand-0-value"]');

  if (!brandInput) {
    throw new Error("Không tìm thấy input phù hợp");
  }

  // Focus the inner input inside the shadowRoot
  await page.evaluate((katInput) => {
    const innerInput = katInput.shadowRoot
      ? katInput.shadowRoot.querySelector("input")
      : katInput;
    innerInput?.focus();
  }, brandInput);

  // Clear the input
  await page.evaluate((katInput) => {
    const innerInput = katInput.shadowRoot
      ? katInput.shadowRoot.querySelector("input")
      : katInput;
    if (innerInput) innerInput.value = "";
  }, brandInput);

  // Giả lập người thật gõ từng ký tự với tốc độ chậm
  const brandHumanDelay = () => 120 + Math.floor(Math.random() * 180); // 120-300ms
  for (const char of product.brand) {
    await page.keyboard.type(char, { delay: brandHumanDelay() });
    // Thỉnh thoảng dừng như đang suy nghĩ
    if (Math.random() < 0.12) {
      await page.waitForTimeout(300 + Math.floor(Math.random() * 500)); // 300-800ms
    }
  }
  console.log("✅ Đã nhập text thành công!");
}

module.exports = {
  typeInputBrand,
};
