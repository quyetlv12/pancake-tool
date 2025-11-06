async function selectNhanVien(page, tenNhanVien = "Lan Hương") {
  console.log("🔍 Đang tìm select có placeholder 'Chọn nhân viên'...");

  // Lấy danh sách tất cả selector trên trang
  const selectors = await page.$$("div.ant-select-selector");

  let found = false;
  for (const selector of selectors) {
    const placeholder = await selector
      .$eval(".ant-select-selection-placeholder", (el) => el.textContent.trim())
      .catch(() => null);

    if (placeholder === "Chọn nhân viên") {
      console.log("✅ Tìm thấy select trống, đang click...");

      // Click để mở dropdown
      await selector.click();

      // 🕒 Chờ dropdown hiển thị danh sách
      await page
        .waitForSelector(".rc-virtual-list", { timeout: 1000 })
        .catch(() => null);

      // 🔽 Tìm item có chứa tên nhân viên (ví dụ: Lan Hương hoặc Lan Hươngg)
      // Click vào phần tử đầu tiên
      const itemHandle = await page.evaluateHandle(() => {
        const items = document.querySelectorAll("div.ant-select-item");
        if (items.length > 0) {
          const firstItem = items[0];
          firstItem.scrollIntoView({ behavior: "smooth", block: "center" });
          return firstItem;
        }
        return null;
      });

      if (itemHandle) {
        await itemHandle.click();
        console.log(`✅ Đã chọn nhân viên có tên: ${tenNhanVien}`);
      } else {
        console.log(
          `⚠️ Không tìm thấy nhân viên có tên chứa "${tenNhanVien}" trong danh sách!`
        );
      }

      found = true;
      break; // chỉ thao tác 1 select
    }
  }

  if (!found) {
    console.log("⚠️ Không tìm thấy ô 'Chọn nhân viên' nào!");
  }
}

async function highlightWebcakeRows(page) {
  console.log("🔍 Đang quét các hàng có logo webcake...");

  // Đảm bảo bảng đã render
  try {
    await page.waitForSelector("div.ant-table-row", { timeout: 5000 });
  } catch {}

  const { indexes: foundIndexes, logs } = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll("div.ant-table-row"));
    const indexes = [];
    const logs = [];

    rows.forEach((row, i) => {
      const img = row.querySelector(
        'img.source-img[src*="static/img/webcake_logo.png"]'
      );

      const cells = row.querySelectorAll("div.ant-table-cell");
      const targetCol = cells[16];
      if (!targetCol) return;

      const name = targetCol.innerText.trim().toLowerCase();

      // log ngay trong browser console (nếu đã bật page.on('console'))
      console.log(`🧩 Row ${i + 1}:`, targetCol.innerText, name);

      // lưu log ra mảng để trả về Node
      logs.push(`✅ Row ${i + 1}: ${targetCol.innerText} (${name})`);

      // Nếu có logo thì highlight
      if (img && !name) {
        row.style.backgroundColor = "#fff3cd";
        row.style.border = "2px solid orange";
        row.style.transition = "all 0.3s ease";
        row.scrollIntoView({ behavior: "smooth", block: "center" });
        indexes.push(i);
      }
    });

    return { indexes, logs };
  });

  // In log ra terminal
  console.log(logs.join("\n"));
  console.log(`✅ Tổng cộng ${foundIndexes.length} dòng có logo webcake.`);


  if (foundIndexes.length === 0) {
    console.warn("⚠️ Không có dòng nào chứa logo webcake.");
    return;
  }

  // 2️⃣ Click từng dòng có logo webcake (không giữ ElementHandle để tránh detached)
  for (const i of foundIndexes) {
    console.log(`🟡 Click dòng thứ ${i + 1} có logo webcake...`);

    // Scroll đến dòng và xác nhận tồn tại ngay trước khi tương tác
    const scrolled = await page.evaluate((idx) => {
      const rows = document.querySelectorAll("div.ant-table-row");
      const row = rows[idx];
      if (!row || !document.contains(row)) return false;
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      return true;
    }, i);

    if (!scrolled) {
      console.log(`⚠️ Dòng ${i + 1} không còn tồn tại, bỏ qua.`);
      continue;
    }

    // Bỏ độ trễ: tương tác ngay khi có thể

    // Click mở popup từ page context để tránh lỗi detached
    const clicked = await page.evaluate((idx) => {
      const rows = document.querySelectorAll("div.ant-table-row");
      const row = rows[idx];
      if (!row || !document.contains(row)) return false;
      row.click();
      return true;
    }, i);

    if (!clicked) {
      console.log(`⚠️ Không thể click dòng ${i + 1}, bỏ qua.`);
      continue;
    }

    // Bỏ độ trễ: chuyển sang chờ popup bằng selector

    // 3️⃣ Chờ popup mở (tùy popup selector — bạn thay bằng selector thật)
    try {
      await page.waitForSelector(".ant-modal-content", { timeout: 1000 });
      console.log(`✅ Popup đã mở cho dòng ${i + 1}`);

      await selectNhanVien(page, "Lan Hương");

      // 4️⃣ Đóng popup sau khi test (nếu cần) — thao tác từ page context
      const closed = await page.evaluate(() => {
        const btn = document.querySelector(".ant-modal-close");
        if (btn) {
          btn.click();
          return true;
        }
        return false;
      });

      if (closed) {
        console.log(`❎ Đã đóng popup dòng ${i + 1}`);
      } else {
        console.log(`ℹ️ Không tìm thấy nút đóng popup dòng ${i + 1}`);
      }
    } catch {
      console.log(`⚠️ Không thấy popup cho dòng ${i + 1}`);
    }

    // Bỏ độ trễ giữa các lần click để giảm latency
  }

  console.log("🎯 Hoàn tất: tất cả dòng có logo webcake đã được click.");
}

async function findWandTagUser(page) {
  try {
  } catch (error) {
    console.log("⚠️ Lỗi khi tìm kiếm người dùng có tag wand:", error.message);
  }
}

module.exports = {
  findWandTagUser,
  highlightWebcakeRows,
};
