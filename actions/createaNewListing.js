async function createaNewListing(page) {
  // Đợi toàn bộ <kat-link> xuất hiện
  await page.waitForSelector("kat-link");

  // Tìm phần tử có text “Create a new listing”
  const linkHandle = await page.evaluateHandle(() => {
    const regex = /create\s+a\s+new\s+listing/i;

    // lấy tất cả kat-link và link role
    const elements = Array.from(
      document.querySelectorAll("kat-link, a, [role='link']")
    );

    for (const el of elements) {
      // kiểm tra text ngoài
      const text = (el.innerText || el.textContent || "").trim();
      if (regex.test(text)) return el;

      // nếu có shadowRoot — kiểm tra text bên trong shadow DOM
      if (el.shadowRoot) {
        const innerText = el.shadowRoot.textContent || "";
        if (regex.test(innerText.trim())) return el;
      }
    }
    return null;
  });

  if (linkHandle) {
    const element = linkHandle.asElement();
    if (element) {
      await element.scrollIntoViewIfNeeded();
      await element.click();
      console.log("✅ Clicked: Create a new listing");
    } else {
      console.log("❌ Không tìm thấy element hợp lệ");
    }
  } else {
    console.log("❌ Không tìm thấy link 'Create a new listing'");
  }

  // Thời gian đợi sau khi click create new listing (1-3 giây)
  const createWaitDelay = 1000 + Math.floor(Math.random() * 2000);
  console.log(`⏳ Đợi trang thêm sản phẩm load (${createWaitDelay}ms)...`);
  await page.waitForTimeout(createWaitDelay);
}
module.exports = {
  createaNewListing,
};
