const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
dotenv.config();
/**
 * Gửi ảnh captcha (base64) lên ChatGPT để giải mã
 * - Yêu cầu đặt biến môi trường OPENAI_API_KEY
 * - Tuỳ chọn đặt OPENAI_MODEL qua biến môi trường, mặc định một model ảnh-văn bản
 * @param {string} base64Str - Chuỗi base64 (có hoặc không có tiền tố data:image/...;base64,)
 * @param {{ len?: number, timeoutMs?: number }} options
 * @returns {Promise<string>} Mã captcha đã lọc (A-Za-z0-9), giữ nguyên hoa-thường, cắt về độ dài mong muốn
 */
async function solveCaptchaWithGPT(base64Str, { len = 5, timeoutMs = 30000 } = {}) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('Thiếu OPENAI_API_KEY');

  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

  // Chuẩn hoá thành data URL
  const dataUrl = base64Str.startsWith('data:image')
    ? base64Str.trim()
    : `data:image/jpeg;base64,${base64Str.trim()}`;

  const body = {
    model,
    temperature: 0,
    max_tokens: 10,
    messages: [
      {
        role: 'system',
        content: 'Bạn là trình đọc mã CAPTCHA. Luôn bỏ qua mọi đường gạch/strike-through, nét kẻ và nhiễu nền; chỉ nhận chữ/số. Trả về đúng chuỗi, phân biệt hoa-thường, không thêm mô tả.'
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: `Đọc mã CAPTCHA ${len} ký tự theo thứ tự trái->phải. Bỏ qua hoàn toàn mọi đường gạch (strike-through), nét kẻ và nhiễu; chúng không phải ký tự. Chỉ nhận chữ và số [A-Z,a-z,0-9], phân biệt hoa–thường. Trả về đúng ${len} ký tự, không thêm khoảng trắng hay mô tả. Lưu ý phân biệt: 0!=O, 1!=I!=l, 5!=S, 2!=Z, q!=g!=9, j có nét kéo xuống, p có nét kéo xuống, y có nét kéo xuống.` },
          { type: 'image_url', image_url: { url: dataUrl } }
        ]
      }
    ]
  };

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API lỗi ${res.status}: ${errText}`);
    }

    const json = await res.json();
    let answer = json?.choices?.[0]?.message?.content || '';
    const cleaned = answer.replace(/[^A-Za-z0-9]/g, '').slice(0, len);
    return cleaned;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Đọc base64 từ file rồi gửi lên ChatGPT để giải mã
 * @param {string} filePath
 * @param {{ len?: number, timeoutMs?: number }} options
 */
async function solveFromFile(filePath, options) {
  const base64Str = fs.readFileSync(filePath, 'utf8').trim();
  return solveCaptchaWithGPT(base64Str, options);
}

module.exports = { solveCaptchaWithGPT, solveFromFile };

// CLI demo: node scripts/solve-captcha-gpt.cjs [đường_dẫn_file_base64]
if (require.main === module) {
  (async () => {
    try {
      const file = process.argv[2] || path.resolve(__dirname, '..', 'capchaimage.txt');
      console.log(`📄 Đọc base64 từ: ${file}`);
      const text = await solveFromFile(file, { len: 5 });
      console.log(`✅ CAPTCHA (GPT): "${text}"`);
    } catch (err) {
      console.error('❌ Lỗi:', err.message);
      process.exit(1);
    }
  })();
}