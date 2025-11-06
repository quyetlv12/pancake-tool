async function uploadImage(page, product) {
  if (product && Array.isArray(product.images) && product.images.length > 0) {
    try {
      await page.waitForSelector('input[data-testid="FileUpload-FileInput"]', {
        timeout: 15000,
      });
      const fileInput = await page.$(
        'input[data-testid="FileUpload-FileInput"]'
      );
      if (fileInput) {
        await page.evaluate((el) => {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, fileInput);
        await page.waitForTimeout(600 + Math.random() * 400);

        const tempDir = path.join(os.tmpdir(), "amz-tool-images");
        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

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
            const filePath = path.join(
              tempDir,
              `image_${Date.now()}_${i}${ext}`
            );
            fs.writeFileSync(filePath, buf);
            downloadedPaths.push(filePath);
          } catch (e) {
            console.log(`⚠️ Không thể tải ảnh từ URL: ${url} -> ${e.message}`);
          }
        }

        if (downloadedPaths.length > 0) {
          await fileInput.uploadFile(...downloadedPaths);
          console.log(`✅ Đã upload ${downloadedPaths.length} hình từ Excel`);
        } else {
          console.log("⚠️ Không có hình hợp lệ để upload");
        }
      } else {
        console.log("⚠️ Không tìm thấy input upload hình");
      }
    } catch (e) {
      console.log("⚠️ Lỗi trong quá trình upload hình:", e.message);
    }
  }
}

module.exports = {
  uploadImage,
};
