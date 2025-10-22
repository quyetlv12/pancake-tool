const path = require("path");
const { processFile } = require("../utils/processor"); // adjust path if needed
const { io } = require("../server"); // adjust path if needed

module.exports = async (req, res) => {
  const { filename } = req.body;
  if (!filename) {
    return res.status(400).json({ error: "Thiếu tên file" });
  }

  const inputFile = path.join(__dirname, "..", "uploads", filename);
  const outputFile = path.join(__dirname, "..", "results", `processed_${filename}`);

  // Respond immediately so client knows processing started
  res.json({
    success: true,
    message: "Đã bắt đầu xử lý",
    outputFilename: `processed_${filename}`,
  });

  // Run async processing after response
  processFile(inputFile, outputFile, io).catch(err => {
    console.error("Processing error:", err);
    // Optionally emit error via socket if needed
  });
};
