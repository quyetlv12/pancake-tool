const path = require("path");
const os = require("os");

/**
 * Click vào các hình ảnh sản phẩm với độ trễ tự nhiên
 * @param {Page} page - Puppeteer page object
 * @param {Object} config - Configuration object
 */
async function clickProductImages(page, config) {
  try {
    // Đợi trang tải hoàn toàn trước khi tương tác
    await page.waitForTimeout(1500 + Math.random() * 1000); // 1.5-2.5s
    console.log(`⏳ Đợi trang tải hoàn toàn...`);

    const imageButtons = await page.$$(".ux-image-grid-item");
    // cuộn xuống phần hình ảnh với độ trễ tự nhiên
    await page.evaluate(() => {
      document.querySelector(".x-photos-min-view").scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    });

    // Đợi sau khi cuộn đến phần hình ảnh
    await page.waitForTimeout(800 + Math.random() * 700); // 0.8-1.5s

    if (imageButtons && imageButtons.length > 0) {
      // Tính số hình ảnh cần click: tối thiểu 5, tối đa theo config hoặc số hình có sẵn
      const configImageCount = config.get("imageClickCount") || 3;
      const minImages = 5; // Tối thiểu 5 hình
      const maxImages = Math.max(configImageCount, minImages); // Ít nhất phải là 5

      // Nếu có nhiều hình thì click nhiều hơn (50-80% số hình có sẵn, nhưng ít nhất 5)
      let numImagesToClick;
      if (imageButtons.length >= 10) {
        // Nếu có từ 10 hình trở lên: click 50-80% số hình
        const percentage = 0.5 + Math.random() * 0.3; // 50-80%
        numImagesToClick = Math.max(
          minImages,
          Math.floor(imageButtons.length * percentage)
        );
      } else if (imageButtons.length >= 7) {
        // Nếu có 7-9 hình: click 60-90% số hình
        const percentage = 0.6 + Math.random() * 0.3; // 60-90%
        numImagesToClick = Math.max(
          minImages,
          Math.floor(imageButtons.length * percentage)
        );
      } else {
        // Nếu có ít hơn 7 hình: click tất cả hoặc tối thiểu 5 (nếu có đủ)
        numImagesToClick = Math.min(
          imageButtons.length,
          Math.max(minImages, imageButtons.length)
        );
      }

      // Đảm bảo không vượt quá số hình có sẵn
      numImagesToClick = Math.min(numImagesToClick, imageButtons.length);

      console.log(
        `🖼️  Tìm thấy ${imageButtons.length} hình ảnh, sẽ click ngẫu nhiên ${numImagesToClick} hình (tối thiểu ${minImages})...`
      );

      // Create array of random unique indices
      const indices = Array.from({ length: imageButtons.length }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }

      // Click random images với độ trễ tự nhiên
      for (let i = 0; i < numImagesToClick; i++) {
        const imgIndex = indices[i];

        // Đợi trước khi click mỗi hình (giống người dùng thật)
        const preClickDelay = 1000 + Math.random() * 1500; // 1-2.5s
        console.log(
          `⏳ Chuẩn bị click hình ${imgIndex + 1} (${Math.round(
            preClickDelay
          )}ms)...`
        );
        await page.waitForTimeout(preClickDelay);
        try {
          // Kiểm tra element có thể click được không
          const isClickable = await page.evaluate((element) => {
            if (!element || !element.isConnected) return false;

            // Kiểm tra element có visible không
            const rect = element.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) return false;

            // Kiểm tra element không bị ẩn
            const style = window.getComputedStyle(element);
            if (
              style.display === "none" ||
              style.visibility === "hidden" ||
              style.opacity === "0"
            )
              return false;

            return true;
          }, imageButtons[imgIndex]);

          if (!isClickable) {
            console.log(
              `⚠️  Hình ${
                imgIndex + 1
              } không thể click (không visible hoặc bị ẩn)`
            );
            continue;
          }

          // Click với retry logic và nhiều phương pháp
          let clickSuccess = false;
          for (let retry = 0; retry < 3; retry++) {
            try {
              // Thử click bằng Puppeteer trước
              await imageButtons[imgIndex].click();
              clickSuccess = true;
              console.log(
                `📸 Đã click hình ${imgIndex + 1}/${imageButtons.length}`
              );
              break;
            } catch (clickError) {
              console.log(
                `⚠️  Lỗi Puppeteer click hình ${imgIndex + 1}, lần ${
                  retry + 1
                }/3: ${clickError.message}`
              );

              // Thử click bằng JavaScript nếu Puppeteer thất bại
              try {
                await page.evaluate((element) => {
                  if (element && element.click) {
                    element.click();
                  }
                }, imageButtons[imgIndex]);
                clickSuccess = true;
                console.log(
                  `📸 Đã click hình ${imgIndex + 1}/${
                    imageButtons.length
                  } (JS click)`
                );
                break;
              } catch (jsClickError) {
                console.log(
                  `⚠️  Lỗi JS click hình ${imgIndex + 1}: ${
                    jsClickError.message
                  }`
                );
              }

              await page.waitForTimeout(300);
            }
          }
          if (!clickSuccess) {
            console.log(
              `❌ Không thể click hình ${imgIndex + 1} sau 3 lần thử`
            );
          } else {
            // Đợi hình tải với thời gian tự nhiên hơn
            const imageLoadDelay = 1200 + Math.random() * 1300; // 1.2-2.5s
            console.log(
              `🖼️  Đợi hình tải (${Math.round(imageLoadDelay)}ms)...`
            );
            await page.waitForTimeout(imageLoadDelay);
          }
        } catch (imgError) {
          console.log(
            `⚠️  Lỗi khi click hình ${imgIndex + 1}: ${imgError.message}`
          );
        }
      }
    } else {
      console.log("📷 Không tìm thấy hình ảnh để click");
    }
  } catch (imageError) {
    console.log(`⚠️  Lỗi khi xử lý hình ảnh: ${imageError.message}`);
  }
}

/**
 * Cuộn trang từ từ giống người dùng thật với tham số ngẫu nhiên cho mỗi tab
 * @param {Page} page - Puppeteer page object
 * @param {number} tabIndex - Index của tab để tạo pattern cuộn khác nhau
 */
async function scrollPageNaturally(page, tabIndex = 0) {
  try {
    // Đợi trước khi bắt đầu cuộn với thời gian khác nhau cho mỗi tab
    const baseDelay = 1200 + Math.random() * 800; // 1.2-2s
    const tabVariation = (tabIndex % 5) * 200; // Mỗi tab có delay khác nhau
    await page.waitForTimeout(baseDelay + tabVariation);
    console.log(
      `📜 Tab ${tabIndex + 1}: Bắt đầu cuộn trang chi tiết sản phẩm tự nhiên...`
    );

    // Cuộn từ từ xuống trang với tốc độ tự nhiên
    const pageHeight = await page.evaluate(() => document.body.scrollHeight);
    let currentPosition = 0;
    let scrollStepCount = 0;

    // Tạo pattern cuộn khác nhau cho mỗi tab dựa trên tabIndex
    const scrollPattern = tabIndex % 4; // 4 pattern khác nhau

    while (currentPosition < pageHeight - 800) {
      // Dừng trước cuối trang một chút
      scrollStepCount++;

      // Tốc độ cuộn ngẫu nhiên đa dạng (80-380px) với phân phối không đều
      let scrollStep;
      const speedVariation = Math.random();

      // Điều chỉnh pattern cuộn dựa trên tabIndex
      switch (scrollPattern) {
        case 0: // Pattern chậm và đều
          if (speedVariation < 0.4) {
            scrollStep = 120 + Math.floor(Math.random() * 80); // 120-200px
          } else if (speedVariation < 0.8) {
            scrollStep = 180 + Math.floor(Math.random() * 120); // 180-300px
          } else {
            scrollStep = 250 + Math.floor(Math.random() * 150); // 250-400px
          }
          break;
        case 1: // Pattern trung bình
          if (speedVariation < 0.25) {
            scrollStep = 180 + Math.floor(Math.random() * 120); // 180-300px
          } else if (speedVariation < 0.65) {
            scrollStep = 280 + Math.floor(Math.random() * 170); // 280-450px
          } else {
            scrollStep = 380 + Math.floor(Math.random() * 170); // 380-550px
          }
          break;
        case 2: // Pattern nhanh
          if (speedVariation < 0.2) {
            scrollStep = 250 + Math.floor(Math.random() * 150); // 250-400px
          } else if (speedVariation < 0.6) {
            scrollStep = 350 + Math.floor(Math.random() * 200); // 350-550px
          } else {
            scrollStep = 480 + Math.floor(Math.random() * 170); // 480-650px
          }
          break;
        case 3: // Pattern hỗn hợp
          if (speedVariation < 0.3) {
            scrollStep = 120 + Math.floor(Math.random() * 130); // 120-250px
          } else if (speedVariation < 0.7) {
            scrollStep = 280 + Math.floor(Math.random() * 170); // 280-450px
          } else {
            scrollStep = 450 + Math.floor(Math.random() * 150); // 450-600px
          }
          break;
        default:
          // Fallback pattern
          if (speedVariation < 0.25) {
            scrollStep = 120 + Math.floor(Math.random() * 80);
          } else if (speedVariation < 0.55) {
            scrollStep = 180 + Math.floor(Math.random() * 120);
          } else if (speedVariation < 0.85) {
            scrollStep = 250 + Math.floor(Math.random() * 150);
          } else {
            scrollStep = 350 + Math.floor(Math.random() * 200);
          }
      }

      currentPosition = Math.min(
        currentPosition + scrollStep,
        pageHeight - 800
      );

      // Thỉnh thoảng cuộn ngược lại một chút (9% chance)
      if (scrollStepCount > 1 && Math.random() < 0.09) {
        const backStep = 40 + Math.floor(Math.random() * 120); // 40-160px
        const backPos = Math.max(0, currentPosition - backStep);
        console.log(`📜 Cuộn ngược ${backStep}px...`);
        await page.evaluate((pos) => {
          window.scrollTo({
            top: pos,
            behavior: "smooth",
          });
        }, backPos);
        await page.waitForTimeout(350 + Math.random() * 650); // 0.35-1s
      }

      await page.evaluate((scrollY) => {
        window.scrollTo({
          top: scrollY,
          behavior: "smooth",
        });
      }, currentPosition);

      // Thời gian đọc ngẫu nhiên đa dạng (0.5-2.8 giây)
      let scrollDelay;
      const readingSpeed = Math.random();
      if (readingSpeed < 0.3) {
        // 30% chance: đọc rất nhanh (500-1000ms)
        scrollDelay = 500 + Math.random() * 500;
      } else if (readingSpeed < 0.6) {
        // 30% chance: đọc nhanh (800-1500ms)
        scrollDelay = 800 + Math.random() * 700;
      } else if (readingSpeed < 0.9) {
        // 30% chance: đọc bình thường (1200-2000ms)
        scrollDelay = 1200 + Math.random() * 800;
      } else {
        // 10% chance: đọc chậm (1800-2800ms)
        scrollDelay = 1800 + Math.random() * 1000;
      }

      await page.waitForTimeout(scrollDelay);
      console.log(
        `📜 Cuộn ${scrollStep}px - bước ${scrollStepCount} (${Math.round(
          scrollDelay
        )}ms)`
      );

      // Thỉnh thoảng dừng lại lâu hơn như đang đọc kỹ (14% chance)
      if (Math.random() < 0.14) {
        const readingPause = 1600 + Math.floor(Math.random() * 2400); // 1.6-4s
        console.log(`📖 Dừng lại đọc nội dung kỹ (${readingPause}ms)...`);
        await page.waitForTimeout(readingPause);
      }
    }

    console.log(
      `📊 Đã cuộn tổng cộng ${scrollStepCount} bước trong trang chi tiết`
    );
  } catch (scrollError) {
    console.log(`⚠️  Lỗi khi cuộn trang: ${scrollError.message}`);
  }
}

/**
 * Xem chi tiết sản phẩm
 * @param {Page} page - Puppeteer page object
 * @param {Object} config - Configuration object
 * @param {number} tabIndex - Index của tab hiện tại
 */
async function viewProductDetails(page, config, tabIndex) {
  if (config.get("viewProduct")) {
    try {
      const detailPosition = await page.evaluate(() => {
        const detailSection = document.querySelector(".tabs__content");
        return detailSection ? detailSection.offsetTop : null;
      });

      if (detailPosition) {
        await page.evaluate((pos) => {
          window.scrollTo({
            top: pos - 100, // Offset một chút để không bị che
            behavior: "smooth",
          });
        }, detailPosition);
        console.log("📋 Đã cuộn đến phần chi tiết sản phẩm");
      }

      // Đợi ở phần chi tiết
      await page.waitForTimeout(config.getTimeMs("detailWait"));
    } catch (detailError) {
      console.log(
        `⚠️  Lỗi khi xem chi tiết sản phẩm ${tabIndex + 1}: ${
          detailError.message
        }`
      );
    }
  }
}

/**
 * Xem đánh giá sản phẩm
 * @param {Page} page - Puppeteer page object
 * @param {Object} config - Configuration object
 * @param {number} tabIndex - Index của tab hiện tại
 */
async function viewProductReviews(page, config, tabIndex) {
  if (config.get("viewReviews")) {
    try {
      const reviewPosition = await page.evaluate(() => {
        const reviewSection = document.querySelector(
          ".x-evo-btf-seller-card-river__wrapper"
        );
        return reviewSection ? reviewSection.offsetTop : null;
      });

      if (reviewPosition) {
        await page.evaluate((pos) => {
          window.scrollTo({
            top: pos - 100,
            behavior: "smooth",
          });
        }, reviewPosition);
        console.log("⭐ Đã cuộn đến phần đánh giá");
      }

      // Đợi ở phần đánh giá
      await page.waitForTimeout(1500 + Math.random() * 1000); // 1.5-2.5s ngẫu nhiên
    } catch (reviewError) {
      console.log(
        `⚠️  Lỗi khi xem đánh giá sản phẩm ${tabIndex + 1}: ${
          reviewError.message
        }`
      );
    }
  }
}

/**
 * Thực hiện Save Seller
 * @param {Page} page - Puppeteer page object
 * @returns {boolean} - Trả về true nếu thành công
 */
async function performSaveSeller(page) {
  try {
    // Tìm nút Save Seller
    const saveSellerButton = await page.$(
      'button[data-testid="ux-call-to-action"][aria-label*="Save seller"], button[aria-label*="Save seller"], .follow-ebay button'
    );

    if (saveSellerButton) {
      // Cuộn đến nút Save Seller
      await page.evaluate((element) => {
        element.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, saveSellerButton);

      // Đợi trước khi click
      await page.waitForTimeout(800 + Math.random() * 700); // 0.8-1.5s

      await saveSellerButton.click();
      console.log("✅ Đã Save Seller thành công");

      // Đợi sau khi click
      await page.waitForTimeout(1000 + Math.random() * 1000); // 1-2s
      return true;
    } else {
      console.log("⚠️  Không tìm thấy nút Save Seller");
      return false;
    }
  } catch (saveError) {
    console.log(`⚠️  Lỗi khi Save Seller: ${saveError.message}`);
    return false;
  }
}

/**
 * Thực hiện Add to Watchlist
 * @param {Page} page - Puppeteer page object
 * @returns {boolean} - Trả về true nếu thành công
 */
async function performAddToWatchlist(page) {
  try {
    // Tìm nút Add to Watchlist
    const watchlistButton = await page.$(
      'button[data-testid="ux-call-to-action"]:has(span.ux-call-to-action__text:contains("Add to Watchlist"))'
    );

    if (watchlistButton) {
      // Cuộn đến nút Watchlist
      await page.evaluate((element) => {
        element.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, watchlistButton);

      // Đợi trước khi click
      await page.waitForTimeout(800 + Math.random() * 700); // 0.8-1.5s

      await watchlistButton.click();
      console.log("✅ Đã Add to Watchlist thành công");

      // Đợi sau khi click
      await page.waitForTimeout(1000 + Math.random() * 1000); // 1-2s
      return true;
    } else {
      console.log("⚠️  Không tìm thấy nút Add to Watchlist");
      return false;
    }
  } catch (watchlistError) {
    console.log(`⚠️  Lỗi khi Add to Watchlist: ${watchlistError.message}`);
    return false;
  }
}

/**
 * Click vào nút "Add to cart"
 * @param {Page} page - Puppeteer page object
 * @returns {boolean} - Trả về true nếu thành công
 */
async function clickAddToCart(page) {
  try {
    console.log("🔍 Bắt đầu tìm nút Add to cart");

    // Tìm nút Add to cart theo selector cụ thể
    // Use XPath to find the "Add to cart" link that contains a span with the exact text
    const [addToCartBtn] = await page.$x(
      "//a[.//span[normalize-space(text())='Add to cart']]"
    );

    if (!addToCartBtn) {
      console.log("⚠️ Không tìm thấy nút Add to cart");
      return false;
    }

    console.log("✅ Tìm thấy nút Add to cart");

    // Cuộn đến nút Add to cart
    await page.evaluate((element) => {
      element.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, addToCartBtn);
    await page.waitForTimeout(800 + Math.random() * 700); // 0.8-1.5s

    // Di chuyển chuột đến nút
    const btnBox = await addToCartBtn.boundingBox();
    if (btnBox) {
      await page.mouse.move(
        btnBox.x + btnBox.width / 2 + (Math.random() - 0.5) * 10,
        btnBox.y + btnBox.height / 2 + (Math.random() - 0.5) * 10,
        { steps: Math.floor(Math.random() * 5) + 3 }
      );
      await page.waitForTimeout(500 + Math.random() * 800); // 0.5-1.3s
    }

    // Click vào nút
    await addToCartBtn.click();
    console.log("✅ Đã click nút Add to cart thành công");

    // Đợi modal xuất hiện sau khi click
    try {
      // Wait for any modal dialog that may appear after clicking Add to cart
      await page.waitForSelector(".lightbox-dialog__window", { timeout: 3000 });

      // Check if the modal contains the "This item is for parts or not working" message
      const modalTitle = await page
        .$eval(".lightbox-dialog__title", (el) => el.textContent.trim())
        .catch(() => null);

      if (
        modalTitle &&
        /This item is for parts or not working/i.test(modalTitle)
      ) {
        console.log(
          "⚠️  Detected 'This item is for parts or not working' modal"
        );

        // Find the "Add to cart" button inside the modal and click it
        const continueBtn = await page.$(
          "button.x-returns-interstitial__continue-btn.btn--primary"
        );
        if (continueBtn) {
          await continueBtn.click();
          console.log("✅ Clicked 'Add to cart' inside the modal");
          await page.waitForTimeout(1000 + Math.random() * 1000); // 1-2s
        } else {
          console.log("⚠️  Could not find the continue button in the modal");
        }
      } else {
        // Normal "Added to cart" modal: just close it
        console.log("🛒 Modal 'Added to cart' appeared");
        const closeModalBtn = await page.$(".lightbox-dialog__close");
        if (closeModalBtn) {
          await closeModalBtn.click();
          console.log("✅ Closed 'Added to cart' modal");
        } else {
          console.log("⚠️  Could not find close button in modal");
        }
      }
    } catch (modalError) {
      console.log("⚠️  No modal detected after clicking Add to cart");
    }

    // Đợi sau khi click
    await page.waitForTimeout(1500 + Math.random() * 1500); // 1.5-3s
    return true;
  } catch (error) {
    console.log(`⚠️ Lỗi khi click Add to cart: ${error.message}`);
    return false;
  }
}

/**
 * Thực hiện Contact Seller với tối ưu hóa giống người dùng thật
 * @param {Page} page - Puppeteer page object
 */
async function performContactSeller(page, config = null) {
  try {
    const currentUrl = await page.url();
    console.log(`📧 Bắt đầu Contact Seller trên trang: ${currentUrl}`);

    // Đợi trước khi tìm nút Contact Seller (giống người thật đọc trang)
    await page.waitForTimeout(3000 + Math.random() * 4000); // 3-7s

    // Cuộn trang một chút để giống người thật
    await page.evaluate(() => {
      window.scrollBy(0, Math.random() * 300 + 100);
    });
    await page.waitForTimeout(1000 + Math.random() * 1500); // 1-2.5s

    // Find "Contact seller" link with ShowSellerFAQ in href
    const [contactButton] = await page.$x(
      "//a[contains(@href, 'ShowSellerFAQ')]"
    );

    if (contactButton) {
      // Di chuyển chuột đến nút một cách tự nhiên
      const buttonBox = await contactButton.boundingBox();
      if (buttonBox) {
        await page.mouse.move(
          buttonBox.x + buttonBox.width / 2 + (Math.random() - 0.5) * 10,
          buttonBox.y + buttonBox.height / 2 + (Math.random() - 0.5) * 10,
          { steps: Math.floor(Math.random() * 5) + 3 }
        );
        await page.waitForTimeout(500 + Math.random() * 800); // 0.5-1.3s
      }

      const href = await page.evaluate(
        (el) => el.getAttribute("href"),
        contactButton
      );

      // Click với delay tự nhiên
      await contactButton.click();
      console.log("✅ Đã click vào link Contact Seller");

      // Đợi navigation hoàn thành
      await page.waitForNavigation({
        waitUntil: "networkidle0",
        timeout: 10000,
      });
      await page.waitForTimeout(2000 + Math.random() * 2000); // 2-4s

      // Wait for form wrapper to load
      await page.waitForSelector(".app-page-form-wrapper", { timeout: 10000 });

      // Cuộn trang để xem form
      await page.evaluate(() => {
        window.scrollBy(0, Math.random() * 200 + 100);
      });
      await page.waitForTimeout(1500 + Math.random() * 1000); // 1.5-2.5s

      // Find form title element
      const formTitle = await page.$(".app-page-form__title");

      if (formTitle) {
        // Find parent form element
        const formWrapper = await page.$(".app-page-form-wrapper");

        if (formWrapper) {
          // Find actions container
          const actionsContainer = await formWrapper.$(
            ".app-page-form__actions"
          );

          if (actionsContainer) {
            // Find contact seller button with specific classes
            const contactBtn = await actionsContainer.$(
              "button.btn.btn--secondary"
            );

            if (contactBtn) {
              // Scroll button into view naturally
              await page.evaluate((element) => {
                element.scrollIntoView({ behavior: "smooth", block: "center" });
              }, contactBtn);
              await page.waitForTimeout(1500 + Math.random() * 1000); // 1.5-2.5s

              // Di chuyển chuột đến nút
              const btnBox = await contactBtn.boundingBox();
              if (btnBox) {
                await page.mouse.move(
                  btnBox.x + btnBox.width / 2 + (Math.random() - 0.5) * 8,
                  btnBox.y + btnBox.height / 2 + (Math.random() - 0.5) * 8,
                  { steps: Math.floor(Math.random() * 4) + 2 }
                );
                await page.waitForTimeout(800 + Math.random() * 1200); // 0.8-2s
              }

              // Click the button
              await contactBtn.click();
              console.log("✅ Đã click nút Contact Seller");

              // Wait for textarea with specific class to be visible
              await page.waitForSelector("textarea.textbox__control", {
                visible: true,
                timeout: 10000,
              });
              await page.waitForTimeout(1000 + Math.random() * 1500); // 1-2.5s

              // Find the textarea element with exact class
              const textarea = await page.$("textarea.textbox__control");

              if (textarea) {
                // Scroll textarea into view
                await page.evaluate((element) => {
                  element.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                  });
                }, textarea);
                await page.waitForTimeout(1000 + Math.random() * 1000); // 1-2s

                // Di chuyển chuột đến textarea
                const textareaBox = await textarea.boundingBox();
                if (textareaBox) {
                  await page.mouse.move(
                    textareaBox.x +
                      textareaBox.width / 2 +
                      (Math.random() - 0.5) * 20,
                    textareaBox.y +
                      textareaBox.height / 2 +
                      (Math.random() - 0.5) * 10,
                    { steps: Math.floor(Math.random() * 6) + 3 }
                  );
                  await page.waitForTimeout(500 + Math.random() * 800); // 0.5-1.3s
                }

                // Click the textarea
                await textarea.click();
                await page.waitForTimeout(500 + Math.random() * 500); // 0.5-1s

                // Clear any existing content
                await page.keyboard.down("Control");
                await page.keyboard.press("KeyA");
                await page.keyboard.up("Control");
                await page.waitForTimeout(100 + Math.random() * 200); // 0.1-0.3s
                await page.keyboard.press("Delete");
                await page.waitForTimeout(300 + Math.random() * 500); // 0.3-0.8s

                // Get random message from config or fallback to message.js
                let randomMessage;
                if (
                  config &&
                  config.contactQuestions &&
                  config.contactQuestions.length > 0
                ) {
                  randomMessage =
                    config.contactQuestions[
                      Math.floor(Math.random() * config.contactQuestions.length)
                    ];
                  console.log(
                    `📝 Sử dụng câu hỏi từ config: "${randomMessage}"`
                  );
                } else {
                  const { message } = require("./message.js");
                  randomMessage =
                    message[Math.floor(Math.random() * message.length)];
                  console.log(
                    `📝 Sử dụng tin nhắn mặc định: "${randomMessage}"`
                  );
                }

                // Type message with natural human-like speed
                for (let i = 0; i < randomMessage.length; i++) {
                  const char = randomMessage[i];
                  await page.keyboard.type(char);

                  // Tốc độ gõ tự nhiên: nhanh hơn cho các ký tự thường, chậm hơn cho dấu câu
                  let delay;
                  if (char === " ") {
                    delay = 150 + Math.random() * 200; // 150-350ms cho space
                  } else if (/[.,!?;:]/.test(char)) {
                    delay = 200 + Math.random() * 300; // 200-500ms cho dấu câu
                  } else if (/[A-Z]/.test(char)) {
                    delay = 120 + Math.random() * 180; // 120-300ms cho chữ hoa
                  } else {
                    delay = 80 + Math.random() * 120; // 80-200ms cho ký tự thường
                  }

                  // Thỉnh thoảng có pause dài hơn (giống như suy nghĩ)
                  if (Math.random() < 0.05) {
                    delay += 500 + Math.random() * 1000; // Thêm 0.5-1.5s
                  }

                  await page.waitForTimeout(delay);
                }

                console.log("✅ Đã nhập tin nhắn thành công");
                await page.waitForTimeout(1000 + Math.random() * 2000); // 1-3s để "đọc lại"

                // Find and click the send button
                const sendButtonWrapper = await page.$(
                  ".imageupload__send-btn-wrapper"
                );
                if (sendButtonWrapper) {
                  const sendButton = await sendButtonWrapper.$(
                    ".imageupload__sendbutton"
                  );

                  if (sendButton) {
                    // Scroll button into view
                    await page.evaluate((element) => {
                      element.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                      });
                    }, sendButton);
                    await page.waitForTimeout(1000 + Math.random() * 1000); // 1-2s

                    // Di chuyển chuột đến nút send
                    const sendBox = await sendButton.boundingBox();
                    if (sendBox) {
                      await page.mouse.move(
                        sendBox.x +
                          sendBox.width / 2 +
                          (Math.random() - 0.5) * 8,
                        sendBox.y +
                          sendBox.height / 2 +
                          (Math.random() - 0.5) * 8,
                        { steps: Math.floor(Math.random() * 4) + 2 }
                      );
                      await page.waitForTimeout(800 + Math.random() * 1200); // 0.8-2s
                    }

                    // Click the send button
                    await sendButton.click();
                    console.log("✅ Đã gửi tin nhắn thành công");
                    await page.waitForTimeout(2000 + Math.random() * 2000); // 2-4s
                  } else {
                    console.log("⚠️ Không tìm thấy nút send");
                  }
                } else {
                  console.log("⚠️ Không tìm thấy wrapper của nút send");
                }
              } else {
                console.log("⚠️ Không tìm thấy textarea");
              }
            } else {
              console.log("⚠️ Không tìm thấy nút Contact Seller trong form");
            }
          } else {
            console.log("⚠️ Không tìm thấy actions container");
          }
        } else {
          console.log("⚠️ Không tìm thấy form wrapper");
        }
      } else {
        console.log("⚠️ Không tìm thấy form title");
      }
    } else {
      console.log("⚠️ Không tìm thấy link Contact Seller");
    }
  } catch (contactError) {
    console.log(`⚠️ Lỗi trong Contact Seller: ${contactError.message}`);
    console.log(`📋 Chi tiết lỗi: ${contactError.stack}`);
  }
}

/**
 * Thực hiện các hành động ngẫu nhiên (Save Seller hoặc Add to Watchlist) và Contact Seller ngẫu nhiên
 * @param {Page} page - Puppeteer page object
 * @param {Object} config - Configuration object
 * @param {number} tabIndex - Chỉ số tab hiện tại (để tạo % ngẫu nhiên khác nhau cho mỗi tab)
 */
async function performRandomActions(page, config, tabIndex = 0) {
  try {
    const actionDelay = 2000 + Math.random() * 2000; // 2-4s trước khi thực hiện hành động
    console.log(
      `⏳ Chuẩn bị thực hiện hành động ngẫu nhiên (${Math.round(
        actionDelay
      )}ms)...`
    );
    await page.waitForTimeout(actionDelay);

    // Xác định tỷ lệ contact seller dựa trên config hoặc random theo tab
    let contactChance;
    if (config && typeof config.get === "function") {
      const configuredChance = config.get("contactSellerChance");
      if (typeof configuredChance === "number") {
        contactChance = configuredChance;
      }
    }

    if (contactChance === undefined || contactChance === null) {
      // Fallback: tạo % ngẫu nhiên cho mỗi tab (30-70%)
      const randomSeed = (tabIndex + 1) * Math.random();
      contactChance = Math.floor(40 + (randomSeed % 1) * 60); // 30-70%
    }

    console.log(
      `🎲 Tab ${tabIndex + 1}: Contact Seller chance = ${contactChance}%`
    );

    // Kiểm tra xem trang có class listbox__options không
    // Kiểm tra xem có listbox-button__control với đầy đủ thuộc tính đặc trưng hay không
    const hasListboxOptions = await page.$(
      'button.listbox-button__control[type="button"][aria-haspopup="listbox"] span.btn__text'
    );
    if (hasListboxOptions) {
      // Nếu có listbox__options, chỉ thực hiện Save Seller
      console.log(
        "📋 Phát hiện listbox__options, random giữa Save Seller và Add to Cart..."
      );

      // Random chọn 1 trong 2 hành động: Save Seller hoặc Add to Cart
      const randomChoice = Math.random();
      if (randomChoice < 0.5) {
        await performSaveSeller(page);
      } else {
        await clickAddToCart(page);
      }

      // Contact Seller ngẫu nhiên với % ngẫu nhiên cho tab này
      const contactEnabled =
        !config || typeof config.get !== "function"
          ? true
          : !!config.get("enableContactSeller");
      const shouldContact =
        contactEnabled && Math.random() < contactChance / 100;
      if (shouldContact) {
        console.log(
          `📞 Tab ${
            tabIndex + 1
          }: Thực hiện Contact Seller (${contactChance}% cơ hội)...`
        );
        await performContactSeller(page, config);
      } else {
        console.log(
          `📞 Tab ${
            tabIndex + 1
          }: Bỏ qua Contact Seller (${contactChance}% cơ hội)...`
        );
      }
    } else {
      // Nếu không có listbox__options, random với tỷ lệ biến đổi giữa Save Seller và Add to Watchlist
      const randomAction = Math.random();
      // Tạo tỷ lệ ngẫu nhiên từ 40-60% cho Save Seller để tạo sự đa dạng
      const saveSellerThreshold = 0.4 + Math.random() * 0.2; // 40-60%

      if (randomAction < saveSellerThreshold) {
        // Thực hiện Save Seller (40-60% cơ hội ngẫu nhiên)
        console.log(
          `💾 Thử Save Seller (${Math.round(
            saveSellerThreshold * 100
          )}% cơ hội)...`
        );
        await performSaveSeller(page);

        // Contact Seller ngẫu nhiên với % ngẫu nhiên cho tab này
        const contactEnabled =
          !config || typeof config.get !== "function"
            ? true
            : !!config.get("enableContactSeller");
        const shouldContact =
          contactEnabled && Math.random() < contactChance / 100;
        if (shouldContact) {
          console.log(
            `📞 Tab ${
              tabIndex + 1
            }: Thực hiện Contact Seller (${contactChance}% cơ hội)...`
          );
          await performContactSeller(page, config);
        } else {
          console.log(
            `📞 Tab ${
              tabIndex + 1
            }: Bỏ qua Contact Seller (${contactChance}% cơ hội)...`
          );
        }
      } else {
        // Thực hiện Add to Watchlist (40-60% cơ hội ngẫu nhiên)
        console.log(
          `👁️ Thử Add to Watchlist (${Math.round(
            (1 - saveSellerThreshold) * 100
          )}% cơ hội)...`
        );
        const watchlistSuccess = await performAddToWatchlist(page);

        if (watchlistSuccess) {
          // Contact Seller ngẫu nhiên với % ngẫu nhiên cho tab này
          const contactEnabled =
            !config || typeof config.get !== "function"
              ? true
              : !!config.get("enableContactSeller");
          const shouldContact =
            contactEnabled && Math.random() < contactChance / 100;
          if (shouldContact) {
            console.log(
              `📞 Tab ${
                tabIndex + 1
              }: Thực hiện Contact Seller sau Add to Watchlist (${contactChance}% cơ hội)...`
            );
            await performContactSeller(page, config);
          } else {
            console.log(
              `📞 Tab ${
                tabIndex + 1
              }: Bỏ qua Contact Seller sau Add to Watchlist (${contactChance}% cơ hội)...`
            );
          }
        } else {
          // Kiểm tra nếu trang có select nhưng không có nút Add to Watchlist
          const hasSelect = await page.$("select");
          if (hasSelect) {
            console.log(
              "⚠️  Không tìm thấy nút Add to Watchlist nhưng có select, thử Save Seller..."
            );
            // Fallback: thực hiện Save Seller
            await performSaveSeller(page);

            // Contact Seller ngẫu nhiên với % ngẫu nhiên cho tab này
            const contactEnabled =
              !config || typeof config.get !== "function"
                ? true
                : !!config.get("enableContactSeller");
            const shouldContact =
              contactEnabled && Math.random() < contactChance / 100;
            if (shouldContact) {
              console.log(
                `📞 Tab ${
                  tabIndex + 1
                }: Thực hiện Contact Seller (${contactChance}% cơ hội)...`
              );
              await performContactSeller(page, config);
            } else {
              console.log(
                `📞 Tab ${
                  tabIndex + 1
                }: Bỏ qua Contact Seller (${contactChance}% cơ hội)...`
              );
            }
          } else {
            console.log("⚠️  Không tìm thấy nút Add to Watchlist");
          }
        }
      }
    }
  } catch (actionError) {
    console.log(
      `⚠️  Lỗi khi thực hiện hành động ngẫu nhiên: ${actionError.message}`
    );
  }
}

/**
 * Xử lý một tab sản phẩm hoàn chỉnh
 * @param {Browser} browser - Puppeteer browser object
 * @param {Object} product - Thông tin sản phẩm
 * @param {number} tabIndex - Index của tab
 * @param {number} totalTabs - Tổng số tab
 * @param {Object} config - Configuration object
 * @param {Object} toolInstance - Instance của EbaySearchTool để kiểm tra trạng thái policy
 * @param {Object} productPosition - Vị trí sản phẩm trong trang tìm kiếm
 */
async function processProductTab(
  browser,
  product,
  tabIndex,
  totalTabs,
  config,
  toolInstance = null,
  productPosition = null
) {
  try {
    console.log(`🔗 Đang mở tab ${tabIndex + 1}/${totalTabs}...`);
    const newPage = await browser.newPage();

    // Đợi trước khi navigate
    await newPage.waitForTimeout(500 + Math.random() * 500); // 0.5-1s

    await newPage.goto(product.link, {
      waitUntil: "networkidle2",
      timeout: 30000, // Tăng timeout cho trang tải chậm
    });
    console.log(
      `✅ Đã mở tab ${tabIndex + 1}: ${product.title.substring(0, 50)}...`
    );

    // Cuộn đến vị trí tương ứng với vị trí sản phẩm trong trang tìm kiếm
    if (productPosition && productPosition.relativePosition) {
      await newPage.waitForTimeout(800 + Math.random() * 400); // Đợi trang tải hoàn toàn

      const targetScrollPosition = await newPage.evaluate((relativePos) => {
        const pageHeight = document.body.scrollHeight;
        const viewportHeight = window.innerHeight;
        const maxScroll = pageHeight - viewportHeight;

        // Tính toán vị trí cuộn tương ứng (với một chút biến thể ngẫu nhiên)
        const basePosition = relativePos * maxScroll;
        const variation = (Math.random() - 0.5) * 200; // ±100px biến thể
        const targetPosition = Math.max(
          0,
          Math.min(maxScroll, basePosition + variation)
        );

        return {
          target: targetPosition,
          pageHeight: pageHeight,
          maxScroll: maxScroll,
        };
      }, productPosition.relativePosition);

      // if (targetScrollPosition.target > 0) {
      //   console.log(
      //     `📍 Cuộn đến vị trí tương ứng: ${Math.round(
      //       productPosition.relativePosition * 100
      //     )}% trang (${Math.round(targetScrollPosition.target)}px)`
      //   );

      //   await newPage.evaluate((scrollPos) => {
      //     window.scrollTo({
      //       top: scrollPos,
      //       behavior: "smooth",
      //     });
      //   }, targetScrollPosition.target);

      //   await newPage.waitForTimeout(1000 + Math.random() * 500); // Đợi cuộn hoàn thành
      // }
    }

    // Mở tab chính sách song song (chỉ 1 lần trong phiên)
    if (toolInstance && !toolInstance.policyReadInSession) {
      openPolicyTab(browser, config, toolInstance).catch((error) => {
        console.log(`⚠️  Lỗi mở tab chính sách: ${error.message}`);
      });
    }

    // Click vào từng hình ảnh sản phẩm (nếu có)
    await clickProductImages(newPage, config);

    // Cuộn xuống từ từ giống người dùng thật với pattern ngẫu nhiên cho mỗi tab
    await scrollPageNaturally(newPage, tabIndex);

    // Cuộn xuống phần chi tiết sản phẩm (nếu được bật)
    await viewProductDetails(newPage, config, tabIndex);

    // Cuộn xuống phần đánh giá (nếu được bật)
    await viewProductReviews(newPage, config, tabIndex);

    // Thực hiện ngẫu nhiên 1 trong 2 hành động: Save Seller hoặc Add to Watchlist
    await performRandomActions(newPage, config, tabIndex);

    await newPage.waitForTimeout(config.getTimeMs("tabDelay")); // Đợi giữa các tab

    return newPage;
  } catch (error) {
    console.log(
      `⚠️  Không thể mở tab cho sản phẩm ${tabIndex + 1}: ${error.message}`
    );
    return null;
  }
}

/**
 * Mở tab chính sách ngẫu nhiên từ danh sách polices
 * @param {Object} browser - Browser instance
 * @param {Object} config - Configuration object
 */
// Hàm scroll và mở link con khi cuộn đến vị trí của chúng
async function scrollAndOpenSubLinks(policyPage, browser, selectedLinks) {
  try {
    console.log(
      `📜 Bắt đầu cuộn trang và mở ${selectedLinks.length} link con khi đến vị trí...`
    );

    // Lấy chiều cao trang
    const pageHeight = await policyPage.evaluate(
      () => document.body.scrollHeight
    );
    const viewportHeight = await policyPage.evaluate(() => window.innerHeight);

    let currentScrollPosition = 0;
    let linkIndex = 0;

    while (
      currentScrollPosition < pageHeight - viewportHeight &&
      linkIndex < selectedLinks.length
    ) {
      // Tính toán bước cuộn ngẫu nhiên giống người thật (120-350px)
      const scrollStep = 120 + Math.random() * 230;

      // Thỉnh thoảng cuộn ngược lại một chút (8% chance)
      if (currentScrollPosition > 0 && Math.random() < 0.08) {
        const backStep = 60 + Math.floor(Math.random() * 100); // 60-160px
        const backPos = Math.max(0, currentScrollPosition - backStep);
        console.log(`📜 Cuộn ngược ${backStep}px trong trang chính sách...`);
        await policyPage.evaluate((pos) => {
          window.scrollTo({
            top: pos,
            behavior: "smooth",
          });
        }, backPos);
        await policyPage.waitForTimeout(400 + Math.random() * 600); // 0.4-1s
      }

      currentScrollPosition = Math.min(
        currentScrollPosition + scrollStep,
        pageHeight - viewportHeight
      );

      // Cuộn xuống với tốc độ tự nhiên
      await policyPage.evaluate((scrollY) => {
        window.scrollTo({
          top: scrollY,
          behavior: "smooth",
        });
      }, currentScrollPosition);

      // Đợi ngẫu nhiên sau khi cuộn (giống người đọc nội dung)
      const readingTime = 700 + Math.random() * 1300; // 0.7-2s
      await policyPage.waitForTimeout(readingTime);

      // Thỉnh thoảng dừng lại lâu hơn như đang đọc kỹ (12% chance)
      if (Math.random() < 0.12) {
        const deepReadingTime = 1500 + Math.floor(Math.random() * 2000); // 1.5-3.5s
        console.log(
          `📖 Dừng lại đọc kỹ trang chính sách (${deepReadingTime}ms)...`
        );
        await policyPage.waitForTimeout(deepReadingTime);
      }

      // Kiểm tra xem có link nào trong viewport hiện tại không
      while (
        linkIndex < selectedLinks.length &&
        selectedLinks[linkIndex].offsetTop <=
          currentScrollPosition + viewportHeight
      ) {
        const link = selectedLinks[linkIndex];
        console.log(
          `🔗 Cuộn đến link con ${linkIndex + 1}/${selectedLinks.length}: ${
            link.text
          }`
        );

        try {
          // Mở link con trong tab mới
          const subPage = await browser.newPage();
          await subPage.setUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
          );
          await subPage.setViewport({ width: 1366, height: 768 });

          await subPage.goto(link.href, {
            waitUntil: "networkidle2",
            timeout: 30000,
          });
          // Thời gian tải trang tự nhiên
          await subPage.waitForTimeout(800 + Math.random() * 1200);

          // Scroll và đọc trang con
          await scrollAndReadPage(subPage, `link con "${link.text}"`);

          await subPage.close();
          console.log(`✅ Đã đóng tab link con: ${link.text}`);

          // Đợi tự nhiên trước khi tiếp tục (giống người thật chuyển tab)
          await policyPage.waitForTimeout(500 + Math.random() * 1000);
        } catch (subError) {
          console.error(
            `❌ Lỗi khi mở link con "${link.text}":`,
            subError.message
          );
        }

        linkIndex++;
      }
    }

    // Mở các link còn lại nếu có (những link ở cuối trang)
    while (linkIndex < selectedLinks.length) {
      const link = selectedLinks[linkIndex];
      console.log(
        `🔗 Mở link con cuối trang ${linkIndex + 1}/${selectedLinks.length}: ${
          link.text
        }`
      );

      try {
        const subPage = await browser.newPage();
        await subPage.setUserAgent(
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        );
        await subPage.setViewport({ width: 1366, height: 768 });

        await subPage.goto(link.href, {
          waitUntil: "networkidle2",
          timeout: 30000,
        });
        // Thời gian tải trang tự nhiên
        await subPage.waitForTimeout(800 + Math.random() * 1200);

        await scrollAndReadPage(subPage, `link con "${link.text}"`);

        await subPage.close();
        console.log(`✅ Đã đóng tab link con: ${link.text}`);

        // Đợi tự nhiên giữa các tab
        await policyPage.waitForTimeout(500 + Math.random() * 1000);
      } catch (subError) {
        console.error(
          `❌ Lỗi khi mở link con "${link.text}":`,
          subError.message
        );
      }

      linkIndex++;
    }

    console.log(`✅ Hoàn thành mở tất cả ${selectedLinks.length} link con`);
  } catch (error) {
    console.error(`❌ Lỗi trong scrollAndOpenSubLinks:`, error.message);
  }
}

// Hàm helper để scroll và đọc trang
async function scrollAndReadPage(page, pageDescription) {
  try {
    // Scroll page naturally like a human with variable speed
    const pageHeight = await page.evaluate(() => document.body.scrollHeight);
    const viewportHeight = await page.evaluate(() => window.innerHeight);

    console.log(`📜 Bắt đầu đọc ${pageDescription}...`);

    let currentPosition = 0;
    let scrollCount = 0;

    while (currentPosition < pageHeight - viewportHeight) {
      scrollCount++;

      // Tốc độ cuộn ngẫu nhiên đa dạng (70-350px) với phân phối không đều
      let scrollStep;
      const scrollVariation = Math.random();
      if (scrollVariation < 0.35) {
        // 35% chance: cuộn rất chậm (40-90px)
        scrollStep = 40 + Math.random() * 50;
      } else if (scrollVariation < 0.65) {
        // 30% chance: cuộn chậm (80-140px)
        scrollStep = 80 + Math.random() * 60;
      } else if (scrollVariation < 0.85) {
        // 20% chance: cuộn trung bình (130-190px)
        scrollStep = 130 + Math.random() * 70;
      } else {
        // 15% chance: cuộn nhanh (180-250px)
        scrollStep = 180 + Math.random() * 90;
      }

      // Thỉnh thoảng cuộn ngược lại một chút (8% chance - giống người thật)
      if (scrollCount > 1 && Math.random() < 0.08 && currentPosition > 200) {
        const backScroll = 40 + Math.random() * 140; // 40-180px
        const backPos = Math.max(currentPosition - backScroll, 0);
        console.log(
          `📜 Cuộn ngược ${Math.round(
            backScroll
          )}px trong ${pageDescription}...`
        );
        await page.evaluate((scrollY) => {
          window.scrollTo({
            top: scrollY,
            behavior: "smooth",
          });
        }, backPos);
        await page.waitForTimeout(400 + Math.random() * 600); // 0.4-1s
        currentPosition = backPos;
      }

      currentPosition = Math.min(
        currentPosition + scrollStep,
        pageHeight - viewportHeight
      );

      await page.evaluate((scrollY) => {
        window.scrollTo({
          top: scrollY,
          behavior: "smooth",
        });
      }, currentPosition);

      // Thời gian đọc ngẫu nhiên đa dạng (0.4-3s)
      let readingTime;
      const readingVariation = Math.random();
      if (readingVariation < 0.35) {
        // 35% chance: đọc rất nhanh (400-900ms)
        readingTime = 400 + Math.random() * 500;
      } else if (readingVariation < 0.65) {
        // 30% chance: đọc nhanh (700-1400ms)
        readingTime = 700 + Math.random() * 700;
      } else if (readingVariation < 0.9) {
        // 25% chance: đọc bình thường (1100-2000ms)
        readingTime = 1100 + Math.random() * 900;
      } else {
        // 10% chance: đọc chậm (1800-3000ms)
        readingTime = 1800 + Math.random() * 1200;
      }

      await page.waitForTimeout(readingTime);
      console.log(
        `📜 Cuộn ${Math.round(
          scrollStep
        )}px - bước ${scrollCount} trong ${pageDescription} (${Math.round(
          readingTime
        )}ms)`
      );

      // Dừng đọc kỹ hơn (12% chance)
      if (Math.random() < 0.12) {
        const deepReadingPause = 1500 + Math.random() * 2500; // 1.5-4s
        console.log(
          `📖 Đọc kỹ nội dung ${pageDescription} (${Math.round(
            deepReadingPause
          )}ms)...`
        );
        await page.waitForTimeout(deepReadingPause);
      }
    }

    console.log(`📜 Đã cuộn ${scrollCount} lần để đọc hết trang`);

    // Scroll back to top smoothly
    await page.evaluate(() => {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    });

    // Final reading time before closing
    const readTime = 5000 + Math.random() * 10000; // 5-15 giây
    console.log(
      `📖 Đọc ${pageDescription} trong ${Math.round(readTime / 1000)} giây...`
    );
    await page.waitForTimeout(readTime);
  } catch (error) {
    console.error(`❌ Lỗi khi đọc ${pageDescription}:`, error.message);
  }
}

async function openPolicyTab(browser, config, toolInstance = null) {
  try {
    // Kiểm tra đã đọc policy trong phiên này chưa
    if (toolInstance && toolInstance.policyReadInSession) {
      console.log("📋 Đã đọc policy trong phiên này rồi, bỏ qua...");
      return;
    }

    // Danh sách các đường link chính sách (tăng tỷ lệ cho eBay rules để test link con)
    const policies = [
      "https://www.ebay.com/help/home",
      "https://pages.ebay.com/returns/",
      "https://pages.ebay.com/ebay-money-back-guarantee/",
      "https://www.ebay.com/help/policies/default/ebays-rules-policies?id=4205",
    ];

    // Random tỉ lệ mở tab chính sách từ config
    const openChance = Math.random();
    const openProbability = (config.get("policyChance") || 30) / 100; // Mặc định 30%

    if (openChance >= openProbability) {
      console.log(
        `⏭️  Bỏ qua mở tab chính sách lần này (${Math.round(
          (1 - openProbability) * 100
        )}% chance)...`
      );
      return;
    }

    // Đánh dấu đã đọc policy trong phiên này
    if (toolInstance) {
      toolInstance.policyReadInSession = true;
      console.log("🔒 Đánh dấu đã đọc policy trong phiên này");
    }

    // Chọn ngẫu nhiên một đường link chính sách
    const randomPolicy = policies[Math.floor(Math.random() * policies.length)];
    console.log(
      `📋 Mở tab chính sách: ${randomPolicy} (${Math.round(
        openProbability * 100
      )}% chance)...`
    );

    // Tạo tab mới cho chính sách
    const policyPage = await browser.newPage();

    // Thiết lập user agent và viewport
    await policyPage.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );
    await policyPage.setViewport({ width: 1366, height: 768 });

    // Điều hướng đến trang chính sách
    await policyPage.goto(randomPolicy, {
      waitUntil: "networkidle2",
      timeout: 30000,
    });

    // Đợi trang tải xong
    await policyPage.waitForTimeout(2000 + Math.random() * 3000); // 2-5 giây

    // Kiểm tra nếu là trang eBay rules để tìm link con
    if (randomPolicy.includes("ebays-rules-policies?id=4205")) {
      console.log("🔍 Tìm kiếm các link con trong trang eBay rules...");

      // Tìm tất cả link có class 'link_blue tier1_pullout_link' với vị trí của chúng
      const subLinks = await policyPage.evaluate(() => {
        const links = Array.from(
          document.querySelectorAll("a.link_blue.tier1_pullout_link")
        );
        return links
          .map((link) => {
            const rect = link.getBoundingClientRect();
            const scrollTop =
              window.pageYOffset || document.documentElement.scrollTop;
            return {
              href: link.href,
              text: link.textContent.trim(),
              offsetTop: rect.top + scrollTop,
            };
          })
          .filter((link) => link.href && link.href.startsWith("http"));
      });

      if (subLinks.length > 0) {
        // Random số lượng tab con mở ra (từ 1 đến tối đa 70% tổng số link)
        const maxLinks = Math.max(1, Math.floor(subLinks.length * 0.5));
        const minLinks = Math.max(1, Math.floor(subLinks.length * 0.2));
        const numLinksToOpen = Math.min(
          minLinks + Math.floor(Math.random() * (maxLinks - minLinks + 1)),
          subLinks.length
        );

        console.log(
          `🎲 Random mở ${numLinksToOpen}/${
            subLinks.length
          } link con (${Math.round((numLinksToOpen / subLinks.length) * 100)}%)`
        );
        const selectedLinks = [];

        for (let i = 0; i < numLinksToOpen; i++) {
          const randomIndex = Math.floor(Math.random() * subLinks.length);
          const selectedLink = subLinks.splice(randomIndex, 1)[0];
          selectedLinks.push(selectedLink);
        }

        // Sắp xếp các link theo vị trí từ trên xuống dưới
        selectedLinks.sort((a, b) => a.offsetTop - b.offsetTop);

        console.log(
          `📋 Tìm thấy ${
            subLinks.length + selectedLinks.length
          } link con, sẽ mở ${selectedLinks.length} link khi cuộn đến`
        );

        // Scroll và mở link con khi cuộn đến vị trí của chúng
        await scrollAndOpenSubLinks(policyPage, browser, selectedLinks);
      } else {
        console.log(
          '⚠️  Không tìm thấy link con nào với class "link_blue tier1_pullout_link"'
        );
      }
    }

    // Scroll và đọc trang chính
    await scrollAndReadPage(policyPage, "trang chính sách chính");

    await policyPage.close();
    console.log(`✅ Đã đóng tab chính sách chính`);
  } catch (error) {
    console.error("❌ Lỗi khi mở tab chính sách:", error.message);
  }
}
async function findInputByRegex(page, regex) {
  const handle = await page.evaluateHandle((pattern) => {
    const re = new RegExp(pattern, "i");
    const all = Array.from(document.querySelectorAll("[placeholder]"));
    for (const el of all) {
      if (re.test(el.getAttribute("placeholder") || "")) return el;
      if (el.shadowRoot) {
        const shadowInput = el.shadowRoot.querySelector("input");
        if (shadowInput && re.test(shadowInput.placeholder || ""))
          return shadowInput;
      }
    }
    return null;
  }, regex);
  return handle.asElement();
}

async function configProduct(page) {
  // Đợi <kat-button> xuất hiện
  await page.waitForSelector('kat-button[data-testid="generateButton"]', {
    timeout: 10000,
  });

  // click upload hình

  // 2️⃣ Upload hình ảnh
  // Smooth scroll to file input before interacting
  const fileInput = await page.$('input[data-testid="FileUpload-FileInput"]');
  if (fileInput) {
    await page.evaluate((el) => {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, fileInput);
    await page.waitForTimeout(600 + Math.random() * 400); // 0.6–1s pause after scroll

    const downloadFolder = path.join(os.homedir(), "Downloads");

    const files = [
      path.join(downloadFolder, "ChatGPT-Image-Oct-22,-2025,-09_02_03-AM-Photoroom.png"),
      path.join(downloadFolder, "hinh-anh-tho-cute-chibi-tuyet-dep_105035983.jpg"),
    ];
    await fileInput.uploadFile(...files);
    console.log("✅ Hình đã upload");
  }

  await page.waitForTimeout(5000 + Math.random() * 5000);

  // 3️⃣ Click nút Generate content
  const generateBtn = await page.$('kat-button[data-testid="generateButton"]');
  if (generateBtn) {
    // Smooth scroll to button before clicking
    await page.evaluate((btn) => {
      btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
      btn.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

  // dừng lại khoảng 5 giây

  await page.waitForTimeout(5000 + Math.random() * 5000);
}

module.exports = {
  clickProductImages,
  scrollPageNaturally,
  viewProductDetails,
  viewProductReviews,
  performSaveSeller,
  performAddToWatchlist,
  performContactSeller,
  performRandomActions,
  processProductTab,
  openPolicyTab,
  findInputByRegex,
  configProduct,
};
