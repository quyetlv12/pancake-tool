import { solveCaptchaWithGPT } from '../scripts/solve-captcha-gpt.js';

export default async function step1(page) {
  if (!page) throw new Error('Thiếu biến page để chụp ảnh captcha');

  const selector = 'img[src^="data:image/"][src*="base64,"]';

  // Đợi phần tử ảnh captcha dạng base64 xuất hiện
  await page.waitForSelector(selector, { timeout: 15000 });

  // Lấy trực tiếp chuỗi data URL base64 từ thuộc tính src
  let base64DataUrl = await page.$eval(selector, (img) => img.getAttribute('src'));

  // Fallback: duyệt tất cả <img> nếu selector trên không trả về hợp lệ
  if (!base64DataUrl || base64DataUrl.length < 50) {
    base64DataUrl = await page.$$eval('img', (imgs) => {
      const match = imgs
        .map((img) => img.getAttribute('src') || '')
        .find((src) => src && src.startsWith('data:image/') && src.includes('base64,'));
      return match || '';
    });
  }

  if (!base64DataUrl) throw new Error('Không tìm thấy ảnh captcha dạng base64');

  // Lưu ảnh captcha để debug (nếu phần tử tồn tại)
  try {
    const el = await page.$(selector);
    if (el) await el.screenshot({ path: 'uploads/captcha.jpg', type: 'jpeg' });
  } catch (e) {
    console.warn('Không thể lưu ảnh captcha:', e.message);
  }

  // Gọi GPT để giải mã, giữ đúng 5 ký tự, phân biệt hoa-thường
  const code = await solveCaptchaWithGPT(base64DataUrl, { len: 5 });

  console.log('mã captcha:', code);
  return code;
}