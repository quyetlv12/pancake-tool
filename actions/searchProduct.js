async function searchProduct(page, searchTerm) {
  // Thời gian đợi sau khi click search (1-3 giây)
  const addProductWaitDelay = 1000 + Math.floor(Math.random() * 2000);
  console.log(`⏳ Đợi trang thêm sản phẩm load (${addProductWaitDelay}ms)...`);
  await page.waitForTimeout(addProductWaitDelay);

  // Thời gian nghỉ sau khi trang load (2-4 giây)
  const addProductDelay = 2000 + Math.floor(Math.random() * 2000);
  console.log(`⏳ Đợi trang ổn định (${addProductDelay}ms)...`);
  await page.waitForTimeout(addProductDelay);

  const inputHandle = await page.evaluateHandle(() => {
    const re = /product title|description|keywords/i;
    // Tìm tất cả thẻ input hoặc custom component có placeholder
    const elements = Array.from(document.querySelectorAll("[placeholder]"));
    return (
      elements.find((el) => re.test(el.getAttribute("placeholder") || "")) ||
      null
    );
  });

  if (!inputHandle) {
    throw new Error("Không tìm thấy input phù hợp");
  }

  const searchSelector = inputHandle.asElement();
  await searchSelector.focus();
  // Giả lập người thật gõ từng ký tự với tốc độ ngẫu nhiên
  const humanDelay = () => 40 + Math.floor(Math.random() * 120); // 40-160ms
  for (const char of searchTerm) {
    await page.keyboard.type(char, { delay: humanDelay() });
    // Thỉnh thoảng dừng như đang suy nghĩ
    if (Math.random() < 0.08) {
      await page.waitForTimeout(180 + Math.floor(Math.random() * 320)); // 180-500ms
    }
  }
  console.log("✅ Đã nhập text thành công!");
  // đợi khoảng 5 giây

  await page.waitForTimeout(Math.random() * 3000);

  // khi nhập xong thì click ra ngoài ô input để bỏ focus
  await page.keyboard.press("Enter");

  // Tìm button có text khớp regex “Search”
  const buttonHandle = await page.evaluateHandle(() => {
    const keyword = /search/i;
    const allButtons = Array.from(
      document.querySelectorAll(
        "button, [role='button'], kat-button, amzn-button"
      )
    );
    for (const btn of allButtons) {
      const text = btn.innerText || btn.textContent || "";
      if (keyword.test(text.trim())) {
        return btn;
      }
      // Nếu là web component có shadow DOM
      if (btn.shadowRoot) {
        const innerText = btn.shadowRoot.textContent || "";
        if (keyword.test(innerText.trim())) {
          return btn.shadowRoot.querySelector("button") || btn;
        }
      }
    }
    return null;
  });

  console.log("⏳ Đang tải trang...");

  const searchWaitDelay = 1000 + Math.floor(Math.random() * 2000);
  console.log(`⏳ Đợi trang thêm sản phẩm load (${searchWaitDelay}ms)...`);
  await page.waitForTimeout(searchWaitDelay);

  const searchDelay = 2000 + Math.floor(Math.random() * 2000);
  console.log(`⏳ Đợi trang ổn định (${searchDelay}ms)...`);
  await page.waitForTimeout(searchDelay);
}
module.exports = {
  searchProduct,
};
