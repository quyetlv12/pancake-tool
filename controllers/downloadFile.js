export default (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, "results", filename);

  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: "File không tồn tại" });
  }
};
