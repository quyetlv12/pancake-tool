const fs = require("fs");
const os = require("os");
const path = require("path");
const fetch = require("node-fetch");

/**
 * Upload nhiều hình lần lượt vào các input ProductImage_MAIN, ProductImage_PT01...PT08
 */
async function uploadNineImages(page, product) {
  if (
    !product ||
    !Array.isArray(product.images) ||
    product.images.length === 0
  ) {
    console.log("⚠️ Không có hình hợp lệ để upload");
    return;
  }

  const inputSelectors = [
    "#ProductImage_MAIN-input_input",
    "#ProductImage_PT01-input_input",
    "#ProductImage_PT02-input_input",
    "#ProductImage_PT03-input_input",
    "#ProductImage_PT04-input_input",
    "#ProductImage_PT05-input_input",
    "#ProductImage_PT06-input_input",
    "#ProductImage_PT07-input_input",
    "#ProductImage_PT08-input_input",
  ];

  try {
    const tempDir = path.join(os.tmpdir(), "amz-tool-images");
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    // 🖼️ Tải ảnh từ URL về thư mục tạm
    const downloadedPaths = [];
    for (let i = 0; i < product.images.length; i++) {
      const url = product.images[i];
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const buf = await resp.buffer();

        let ext = ".jpg";
        try {
          const pathname = new URL(url).pathname;
          const guessed = path.extname(pathname);
          if (guessed) ext = guessed;
        } catch (_) {}

        const filePath = path.join(tempDir, `image_${Date.now()}_${i}${ext}`);
        fs.writeFileSync(filePath, buf);
        downloadedPaths.push(filePath);
      } catch (e) {
        console.log(`⚠️ Không thể tải ảnh từ URL: ${url} -> ${e.message}`);
      }
    }

    if (downloadedPaths.length === 0) {
      console.log("⚠️ Không có hình hợp lệ để upload");
      return;
    }

    // 📤 Upload từng ảnh vào từng input
    for (
      let i = 0;
      i < downloadedPaths.length && i < inputSelectors.length;
      i++
    ) {
      const selector = inputSelectors[i];
      const filePath = downloadedPaths[i];

      try {
        await page.waitForSelector(selector, { timeout: 8000 });
        const fileInput = await page.$(selector);

        if (fileInput) {
          // 🔽 Cuộn đến vị trí input
          await page.evaluate(
            (el) => el.scrollIntoView({ behavior: "smooth", block: "center" }),
            fileInput
          );

          // 🕐 Delay ngẫu nhiên trước khi upload
          const delayBefore = 500 + Math.random() * 700;
          await page.waitForTimeout(delayBefore);

          // 📁 Upload file
          await fileInput.uploadFile(filePath);
          console.log(
            `✅ Uploaded hình ${i + 1}/${
              downloadedPaths.length
            } → ${selector} (delay ${delayBefore.toFixed(0)}ms)`
          );

          // 🔽 Cuộn nhẹ xuống hình tiếp theo (mô phỏng người thao tác)
          await page.evaluate(() => {
            window.scrollBy({
              top: window.innerHeight / 2,
              behavior: "smooth",
            });
          });

          // 🕓 Delay ngẫu nhiên sau upload để mô phỏng tải lên thật
          const delayAfter = 800 + Math.random() * 1200;
          await page.waitForTimeout(delayAfter);
        } else {
          console.log(`⚠️ Không tìm thấy input: ${selector}`);
        }
      } catch (e) {
        console.log(`⚠️ Lỗi upload hình ${i + 1}: ${e.message}`);
      }
    }

    console.log("🎉 Hoàn tất upload toàn bộ hình!");
  } catch (err) {
    console.log("⚠️ Lỗi trong quá trình upload hình:", err.message);
  }
}

module.exports = { uploadNineImages };
