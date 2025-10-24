const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
dotenv.config();
const sharp = require("sharp");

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

/**
 * Gửi ảnh captcha (base64) lên ChatGPT để giải mã và (ưu tiên) nhận về base64 từng ký tự từ ChatGPT
 * - Yêu cầu đặt biến môi trường OPENAI_API_KEY
 * - Tuỳ chọn đặt OPENAI_MODEL qua biến môi trường, mặc định một model ảnh-văn bản
 * @param {string} base64Str - Chuỗi base64 (có hoặc không có tiền tố data:image/...;base64,)
 * @param {{ len?: number, timeoutMs?: number, saveToDB?: boolean, datasetDir?: string, returnCrops?: boolean, preferRemoteB64?: boolean }} options
 * @returns {Promise<string|{ text: string, crops: Array<{ char: string, hash: string, b64: string, path: string }> }>} Chuỗi hoặc đối tượng gồm text và crops
 */
async function solveCaptchaWithGPT(
  base64Str,
  { len = 5, timeoutMs = 30000, saveToDB = false, datasetDir = "dataset", returnCrops = false, preferRemoteB64 = true } = {}
) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Thiếu OPENAI_API_KEY");

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  // Chuẩn hoá thành data URL
  const dataUrl = base64Str.startsWith("data:image")
    ? base64Str.trim()
    : `data:image/jpeg;base64,${base64Str.trim()}`;

  const body = {
    model,
    temperature: 0,
    max_tokens: 100,
    messages: [
      {
        role: "system",
        content:
          "Bạn là trình đọc mã CAPTCHA. Luôn bỏ qua mọi đường gạch/strike-through, nét kẻ và nhiễu nền; chỉ nhận chữ/số. Trả về đúng chuỗi, phân biệt hoa-thường, không thêm mô tả.",
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Đọc mã CAPTCHA ${len} ký tự theo thứ tự trái->phải. Bỏ qua hoàn toàn mọi đường gạch (strike-through), nét kẻ và nhiễu; chúng không phải ký tự. Chỉ nhận chữ và số [A-Z,a-z,0-9], phân biệt hoa–thường. Trả về đúng ${len} ký tự, không thêm khoảng trắng. Sau đó, nếu có thể, hãy trả về JSON với dạng: {\"text\": \"<chuỗi>\", \"segments\": [{\"char\": \"<kí tự>\", \"b64\": \"<data:image/png;base64,...>\"}, ...] }. Mỗi phần tử segments tương ứng 1 ký tự từ trái sang phải (đã loại nhiễu). Nếu không thể trả về segments, chỉ trả về chuỗi ký tự.`,
          },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
  };

  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API lỗi ${res.status}: ${errText}`);
    }

    const json = await res.json();
    let answer = json?.choices?.[0]?.message?.content || "";
    let cleaned = answer.replace(/[^A-Za-z0-9]/g, "").slice(0, len);

    let crops = [];
    // Thử parse JSON từ câu trả lời nếu mô hình trả về segments
    try {
      const maybeObjStart = answer.indexOf("{");
      const maybeObjEnd = answer.lastIndexOf("}");
      if (maybeObjStart >= 0 && maybeObjEnd > maybeObjStart) {
        const jsonStr = answer.slice(maybeObjStart, maybeObjEnd + 1);
        const parsed = JSON.parse(jsonStr);
        if (parsed && typeof parsed === "object") {
          if (typeof parsed.text === "string") {
            cleaned = parsed.text.replace(/[^A-Za-z0-9]/g, "").slice(0, len);
          }
          if (preferRemoteB64 && Array.isArray(parsed.segments)) {
            for (let i = 0; i < Math.min(len, parsed.segments.length); i++) {
              const seg = parsed.segments[i] || {};
              const char = (seg.char || cleaned[i] || "").toString();
              const b64 = (seg.b64 || "").toString();
              const raw = b64.includes("base64,") ? b64.split("base64,")[1] : b64.trim();
              if (raw) {
                const buf = Buffer.from(raw, "base64");
                const hash = await computeAHash(buf);
                crops.push({ char, hash, b64, path: "" });
              }
            }
          }
        }
      }
    } catch (e) {
      // Bỏ qua nếu không parse được
    }

    // Nếu không có crops từ ChatGPT, giữ nguyên chỉ trả về text (không cắt local)
    if (saveToDB && crops.length) {
      saveCropsDB(datasetDir, crops);
    }

    return returnCrops ? { text: cleaned, crops } : cleaned;
  } finally {
    clearTimeout(t);
  }
}

/**
 * Đọc base64 từ file rồi gửi lên ChatGPT để giải mã
 * @param {string} filePath
 * @param {{ len?: number, timeoutMs?: number, saveToDB?: boolean, datasetDir?: string, returnCrops?: boolean, preferRemoteB64?: boolean }} options
 */
async function solveFromFile(filePath, options) {
  const base64Str = fs.readFileSync(filePath, "utf8").trim();
  return solveCaptchaWithGPT(base64Str, options);
}

module.exports = { solveCaptchaWithGPT, solveFromFile };

// CLI demo: node scripts/solve-captcha-gpt.cjs [đường_dẫn_file_base64]
if (require.main === module) {
  (async () => {
    try {
      const file =
        process.argv[2] || path.resolve(__dirname, "..", "capchaimage.txt");
      console.log(`📄 Đọc base64 từ: ${file}`);
      const result = await solveFromFile(file, { len: 5, saveToDB: true, datasetDir: "dataset", returnCrops: true, preferRemoteB64: true });
      console.log(`✅ CAPTCHA (GPT): "${result.text}"`);
      console.log(`📦 Segments (từ ChatGPT): ${result.crops?.length || 0}`);
      if (!result.crops?.length) console.log("ℹ️ GPT không trả về segments; chỉ có chuỗi.");
    } catch (err) {
      console.error("❌ Lỗi:", err.message);
      process.exit(1);
    }
  })();
}
