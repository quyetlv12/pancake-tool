async function clickConfirmButton(page) {
  // Đợi <kat-button> xuất hiện
  await page.waitForSelector('kat-button[label="Confirm"]', {
    timeout: 10000,
  });

  // dừng lại khoảng 5 giây
  // Tìm kat-button theo thuộc tính label
  const confirmButton = await page.$('kat-button[label="Confirm"]');

  if (confirmButton) {
    // Một số kat-button nằm trong shadowRoot, nên dùng evaluate
    await page.evaluate((btn) => {
      // Nếu có shadowRoot thì click vào phần tử button bên trong
      const innerButton = btn.shadowRoot
        ? btn.shadowRoot.querySelector("button")
        : btn;
      innerButton?.click();
    }, confirmButton);

    console.log("✅ Clicked Confirm button");
  } else {
    console.log("⚠️ Không tìm thấy nút Confirm");
  }
}

module.exports = {
  clickConfirmButton,
};
