async function clickCheckbox(page, selector) {
  // Đợi phần tử xuất hiện trên trang
  await page.waitForSelector('kat-checkbox[data-cy="upc-exemption-checkbox"]', {
    visible: true,
  });
  // click checkbox
  await page.waitForSelector("span.product-id-checkbox", { visible: true });
  await page.click("span.product-id-checkbox");
}

module.exports = {
  clickCheckbox,
};
