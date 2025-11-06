async function clickToAddProduct(page) {
  // Click nút thêm sản phẩm
  const addButton = await page.waitForSelector(
    'a[href="/productsearch/ref=xx_catadd_favb_xx"]'
  );
  await addButton.click();

  // Đợi kết quả tải với thời gian chờ tự nhiên hơn
  console.log("⏳ Đang tải trang...");
}
module.exports = {
  clickToAddProduct,
};
