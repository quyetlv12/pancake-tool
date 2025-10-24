const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
dotenv.config();
const sharp = require("sharp");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Tính aHash (64-bit dưới dạng hex 16 ký tự) cho crop
async function computeAHash(buf) {
  const small = await sharp(buf).resize(8, 8, { fit: "fill" }).greyscale().raw().toBuffer();
  const pixels = [...small];
  const avg = pixels.reduce((a, b) => a + b, 0) / pixels.length;
  let bits = "";
  for (const p of pixels) bits += p >= avg ? "1" : "0";
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    const nibble = bits.slice(i, i + 4);
    hex += parseInt(nibble, 2).toString(16);
  }
  return hex;
}

// Lưu entries vào dataset/crops.json, tránh trùng theo cặp (hash, char)
function saveCropsDB(datasetDir, entries) {
  const dir = path.resolve(__dirname, "..", datasetDir);
  fs.mkdirSync(dir, { recursive: true });
  const dbPath = path.join(dir, "crops.json");
  let db = [];
  if (fs.existsSync(dbPath)) {
    try { db = JSON.parse(fs.readFileSync(dbPath, "utf8")); } catch {}
  }
  const exists = new Set(db.map((e) => `${e.hash}|${e.char ?? ""}`));
  const toAdd = entries.filter((e) => !exists.has(`${e.hash}|${e.char ?? ""}`));
  if (!toAdd.length) return;
  db.push(...toAdd);
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), "utf8");
}

// Tiện ích: lấy mime type từ data URL hoặc mặc định jpeg
function guessMime(base64Str) {
  let mime = "image/jpeg";
  if (base64Str.startsWith("data:image")) {
    const m = base64Str.match(/^data:(image\/[-a-zA-Z0-9.+]+);base64,/);
    if (m && m[1]) mime = m[1].toLowerCase();
  }
  // Chuẩn hoá một số biến thể không chuẩn
  if (mime === "image/jpg") mime = "image/jpeg";
  if (mime === "image/jpe") mime = "image/jpeg";
  if (mime === "image/x-png") mime = "image/png";
  return mime;
}

// Tiện ích: trích raw base64 (không có tiền tố data:...;base64,)
function extractRawBase64(base64Str) {
  return base64Str.includes("base64,") ? base64Str.split("base64,")[1] : base64Str.trim();
}

/**
 * Gửi ảnh captcha (base64) lên Gemini để giải mã và (ưu tiên) nhận về base64 từng ký tự
 * - Yêu cầu đặt biến môi trường GEMINI_API_KEY
 * - Tuỳ chọn đặt GEMINI_MODEL qua biến môi trường
 * @param {string} base64Str - Chuỗi base64 (có hoặc không có tiền tố data:image/...;base64,)
 * @param {{ len?: number, timeoutMs?: number, saveToDB?: boolean, datasetDir?: string, returnCrops?: boolean, preferRemoteB64?: boolean }} options
 * @returns {Promise<string|{ text: string, crops: Array<{ char: string, hash: string, b64: string, path: string }> }>} Chuỗi hoặc đối tượng gồm text và crops
 */
async function solveCaptchaWithGemini(
  base64Str,
  { len = 5, timeoutMs = 30000, saveToDB = false, datasetDir = "dataset", returnCrops = false, preferRemoteB64 = true } = {}
) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("Thiếu GEMINI_API_KEY");

  const modelName = process.env.GEMINI_MODEL || "gemini-1.5-flash"; // có thể đổi qua biến môi trường
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: modelName, systemInstruction: "Bạn là công cụ OCR. Nhiệm vụ: đọc văn bản trong ảnh và trả về JSON theo schema yêu cầu. Tránh thêm giải thích, chỉ trả JSON." });

  // Chuẩn hoá ảnh sang PNG để tăng tương thích
  let mimeType = guessMime(base64Str);
  let raw = extractRawBase64(base64Str);
  try {
    const buf = Buffer.from(raw, "base64");
    const pngBuf = await sharp(buf).png().toBuffer();
    raw = pngBuf.toString("base64");
    mimeType = "image/png";
  } catch {}
  const dataUrl = base64Str.startsWith("data:image") ? base64Str.trim() : `data:${mimeType};base64,${raw}`;

  // Prompt OCR tổng quát, tránh dùng từ khóa CAPTCHA
  const prompt = `Hãy đọc chuỗi văn bản gồm ${len} ký tự theo thứ tự trái→phải.\nBỏ qua toàn bộ đường gạch, nét kẻ và nhiễu nền; chỉ nhận chữ/số [A-Z,a-z,0-9] và phân biệt hoa–thường.\nTrả về JSON đúng định dạng sau, chỉ JSON, không kèm giải thích:\n{\n  \"text\": \"<chuỗi dài ${len} ký tự>\",\n  \"segments\": [\n    { \"char\": \"<kí tự 1>\", \"b64\": \"data:image/png;base64,<base64 crop ký tự 1>\" },\n    { \"char\": \"<kí tự 2>\", \"b64\": \"data:image/png;base64,<base64 crop ký tự 2>\" },\n    { \"char\": \"<kí tự 3>\", \"b64\": \"data:image/png;base64,<base64 crop ký tự 3>\" },\n    { \"char\": \"<kí tự 4>\", \"b64\": \"data:image/png;base64,<base64 crop ký tự 4>\" },\n    { \"char\": \"<kí tự 5>\", \"b64\": \"data:image/png;base64,<base64 crop ký tự 5>\" }\n  ]\n}`;

  const parts = [
    { text: prompt },
    { inlineData: { mimeType, data: raw } },
  ];

  const generationConfig = {
    temperature: 0,
    maxOutputTokens: 1024,
    responseMimeType: "application/json",
    responseSchema: {
      type: "object",
      properties: {
        text: { type: "string" },
        segments: {
          type: "array",
          items: {
            type: "object",
            properties: {
              char: { type: "string" },
              b64: { type: "string" },
            },
            required: ["char", "b64"],
          },
        },
      },
      required: ["text"],
    },
  };


  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const retryMax = Number(process.env.GEMINI_RETRY_MAX || "0");
    const result = await generateContentWithRetry(
      model,
      { contents: [{ role: "user", parts }], generationConfig },
      { maxRetries: retryMax }
    );
    const response = await result.response;
    const answer = response.text() || "";
    let cleaned = "";
    let crops = [];
    const partsDbg = response?.candidates?.[0]?.content?.parts ?? [];
  
    try {
      let parsed = null;
      if (answer && answer.trim().startsWith("{")) {
        parsed = JSON.parse(answer.trim());
      } else {
        for (const p of partsDbg) {
          if (typeof p.text === "string" && p.text.trim().startsWith("{")) {
            parsed = JSON.parse(p.text.trim());
            break;
          }
        }
      }
      if (parsed && typeof parsed.text === "string") {
        cleaned = parsed.text.replace(/[^A-Za-z0-9]/g, "").slice(0, len);
        if (preferRemoteB64 && Array.isArray(parsed.segments)) {
          for (let i = 0; i < Math.min(len, parsed.segments.length); i++) {
            const seg = parsed.segments[i] || {};
            const char = (seg.char || cleaned[i] || "").toString();
            const b64 = (seg.b64 || "").toString();
            const rawSeg = extractRawBase64(b64);
            if (rawSeg) {
              const buf = Buffer.from(rawSeg, "base64");
              const hash = await computeAHash(buf);
              const prefix = b64.startsWith("data:image") ? b64 : `data:image/png;base64,${rawSeg}`;
              crops.push({ char, hash, b64: prefix, path: "" });
            }
        }
      }
      }
    } catch (e) {
      // ignore parse errors
    }
  
    if (!cleaned) {
      const rx = /"text"\s*:\s*"([A-Za-z0-9]{1,20})"/;
      let m = rx.exec(answer);
      if (!m) {
        for (const p of partsDbg) {
          if (typeof p.text === "string") {
            m = rx.exec(p.text);
            if (m) break;
          }
        }
      }
      if (m) {
        cleaned = (m[1] || "").replace(/[^A-Za-z0-9]/g, "").slice(0, len);
      }
    }
    if (!cleaned) {
      cleaned = answer.replace(/[^A-Za-z0-9]/g, "").slice(0, len);
    }
  
    console.log("🔎 Raw Gemini response:", answer);
    if (partsDbg && partsDbg.length) {
      console.log("🔎 Response parts:", JSON.stringify(partsDbg, null, 2));
    }
  
    if (saveToDB && crops.length) {
      saveCropsDB(datasetDir, crops);
    }
  
    return returnCrops ? { text: cleaned, crops } : cleaned;
  } finally {
    clearTimeout(t);
  }
}

// Đọc base64 từ file rồi gửi lên Gemini để giải mã
// (Bỏ đọc base64, luôn dùng ảnh cố định uploads/captcha.png)
async function solveFromFile(_filePath, options) {
  const fixed = path.resolve(__dirname, "..", "uploads", "captcha.png");
  return solveFromImage(fixed, options);
}

// Đọc ảnh (jpg/png) rồi gửi lên Gemini
async function solveFromImage(filePath, options) {
  const buf = fs.readFileSync(filePath);
  let dataUrl = `data:image/jpeg;base64,${buf.toString("base64")}`;
  try {
    const pngBuf = await sharp(buf).png().toBuffer();
    dataUrl = `data:image/png;base64,${pngBuf.toString("base64")}`;
  } catch {}
  return solveCaptchaWithGemini(dataUrl, options);
}

module.exports = { solveCaptchaWithGemini, solveFromFile, solveFromImage };

// CLI demo: node scripts/solve-captcha-gemini.js
if (require.main === module) {
  (async () => {
    try {
      const file = path.resolve(__dirname, "..", "uploads", "captcha.png");
      console.log(`📄 Đọc từ: ${file}`);
      const opts = { len: 5, saveToDB: true, datasetDir: "dataset", returnCrops: true, preferRemoteB64: true };
      const result = await solveFromImage(file, opts);
      console.log(`✅ CAPTCHA (Gemini): "${result.text}"`);
      console.log(`📦 Segments (từ Gemini): ${result.crops?.length || 0}`);
      return result.text;
    } catch (err) {
      console.error("❌ Lỗi:", err.message);
      process.exit(1);
    }
  })();
}

// Sleep helper
function sleep(ms) { return new Promise((res) => setTimeout(res, ms)); }

// Xác định lỗi có thể retry
function isRetryableError(err) {
  const code = err?.response?.status || err?.status || err?.code;
  const msg = String(err?.message || err).toLowerCase();
  return (
    code === 503 ||
    msg.includes("503") ||
    msg.includes("service unavailable") ||
    msg.includes("overloaded") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("timeout") ||
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    err?.status === "UNAVAILABLE"
  );
}

// Gọi generateContent với retry vô hạn hoặc tối đa theo env GEMINI_RETRY_MAX
async function generateContentWithRetry(model, request, { baseDelayMs = 1500, maxDelayMs = 30000, maxRetries = 0 } = {}) {
  const limit = Number(maxRetries) && Number.isFinite(Number(maxRetries)) ? Number(maxRetries) : Infinity;
  let attempt = 0;
  while (attempt < limit) {
    attempt++;
    try {
      const result = await model.generateContent(request);
      if (attempt > 1) console.log(`✅ Thành công sau lần thử #${attempt}`);
      return result;
    } catch (err) {
      if (!isRetryableError(err)) {
        throw err;
      }
      const factor = Math.min(maxDelayMs, Math.round(baseDelayMs * Math.pow(1.7, attempt - 1)));
      const jitter = Math.floor(Math.random() * (baseDelayMs / 2));
      const delay = Math.min(maxDelayMs, factor + jitter);
      const brief = String(err?.message || err).split("\n")[0];
      console.log(`⏳ Lỗi tạm thời (retry #${attempt}): ${brief}. Đợi ${delay}ms...`);
      await sleep(delay);
    }
  }
  throw new Error("Hết số lần retry mà vẫn chưa thành công");
}