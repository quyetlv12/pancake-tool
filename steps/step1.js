import { solveFromFile } from '../scripts/solve-captcha-gemini.js';
import { solveCaptchaWithGPT } from '../scripts/solve-captcha-gpt.js';

export default async function step1(page) {
  if (!page) throw new Error('Thiếu biến page để chụp ảnh captcha');

  const selector = 'img[src^="data:image/"][src*="base64,"]';
  const captchaElement = await page.waitForSelector(selector);
  const captchaPath = 'uploads/captcha.png';
  await captchaElement.screenshot({ path: captchaPath });

  let code;
  while (true) {
    code = await solveFromFile(captchaPath);
    if (code) break;
    await page.reload();
    await page.waitForSelector(selector);
    await captchaElement.screenshot({ path: captchaPath });
  }

  console.log('mã captcha:', code);
  return code;
}