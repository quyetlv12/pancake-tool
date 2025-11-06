const path = require("path");
const os = require("os");
const fs = require("fs");
const fetch = require("node-fetch");
const { clickGenerateContent } = require("./actions/clickGenerateContent");
const { clickConfirmButton } = require("./actions/clickConfirmButton");
const { clickCheckbox } = require("./actions/clickCheckbox");
const { uploadImage } = require("./actions/uploadImage");
const { typeInputBrand } = require("./actions/typeInputBrand");
const { clickNextStep1 } = require("./actions/clickNextStep1");
const { uploadNineImages } = require("./actions/uploadNineImages");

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


/**
 * Click vào nút  bất kỳ (dùng cho các nút web component)
 * @param {object} page - Puppeteer Page instance
 * @param {string} selector - CSS selector (ví dụ: 'kat-button[data-testid="generateButton"]')
 * @param {string} label - Log label để dễ debug
 */

async function configProduct(page, product = {}) {

  // await uploadImage(
  //   page,
  //   product
  // );

  await clickGenerateContent(page);

  await clickConfirmButton(page);

  await typeInputBrand(page, product);

  await clickCheckbox(page);

  await clickNextStep1(page);

  // Chờ một chút để xem kết quả
  await page.waitForTimeout(Math.random() * 5000);
}

async function followStep2(page, product) {
  
  await uploadNineImages(page, product);

  await clickNextStep2(page);
}

module.exports = {
  findInputByRegex,
  configProduct,
  followStep2,
};
