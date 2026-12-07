require("dotenv").config();
const path = require("path");
const express = require("express");
const multer = require("multer");
const { extractText } = require("./extract");
const ai = require("./ai");

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
const MAX_CHARS = Number(process.env.MAX_CHARS || 120000);

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

const clip = (t = "") => (t.length > MAX_CHARS ? t.slice(0, MAX_CHARS) : t);
const clamp = (n, lo, hi, d) => Math.min(hi, Math.max(lo, Number(n) || d));
const wrap = (fn) => (req, res) =>
  fn(req, res).catch((e) => {
    console.error(e);
    res.status(e.status || 500).json({ error: e.message || "Lỗi máy chủ" });
  });

app.get("/api/health", (_req, res) => res.json({ ok: true, ...ai.info(), maxChars: MAX_CHARS }));

// 1) Tải tài liệu lên -> trả về văn bản
app.post("/api/extract", upload.single("file"), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Chưa chọn file" });
  // multer đọc tên file dạng latin1, đổi lại sang utf8 để giữ dấu tiếng Việt
  req.file.originalname = Buffer.from(req.file.originalname, "latin1").toString("utf8");
  const text = await extractText(req.file);
  res.json({ name: req.file.originalname, text, chars: text.length, truncated: text.length > MAX_CHARS });
}));

// 2) Tóm tắt
app.post("/api/summary", wrap(async (req, res) => {
  const { course, text, level } = req.body;
  if (!text) return res.status(400).json({ error: "Thiếu nội dung tài liệu" });
  const prompts = await ai.loadPrompts();
  const payload = { course, text: clip(text), level };
  res.json(await ai.ask({ ...prompts.summary(payload), task: "summary", payload }));
}));

// 3) Bộ câu hỏi ôn tập
app.post("/api/quiz", wrap(async (req, res) => {
  const { course, text, difficulty = "tron", types = ["mcq"] } = req.body;
  if (!text) return res.status(400).json({ error: "Thiếu nội dung tài liệu" });
  const prompts = await ai.loadPrompts();
  const payload = { course, text: clip(text), count: clamp(req.body.count, 3, 40, 10), difficulty, types };
  const out = await ai.ask({ ...prompts.quiz(payload), task: "quiz", payload });
  res.json((await ai.tidy()).quiz(out));
}));

// 4) Flashcards
app.post("/api/flashcards", wrap(async (req, res) => {
  const { course, text } = req.body;
  if (!text) return res.status(400).json({ error: "Thiếu nội dung tài liệu" });
  const prompts = await ai.loadPrompts();
  const payload = { course, text: clip(text), count: clamp(req.body.count, 5, 60, 20) };
  const out = await ai.ask({ ...prompts.flashcards(payload), task: "flashcards", payload });
  res.json((await ai.tidy()).flashcards(out));
}));

// 5) Chấm câu tự luận
app.post("/api/grade", wrap(async (req, res) => {
  const prompts = await ai.loadPrompts();
  const payload = req.body;
  res.json(await ai.ask({ ...prompts.grade(payload), task: "grade", payload }));
}));

// 6) Hỏi gia sư AI
app.post("/api/chat", wrap(async (req, res) => {
  const { course, text, messages = [], mode } = req.body;
  const prompts = await ai.loadPrompts();
  const payload = { course, text: text ? clip(text) : "", messages, mode };
  const reply = await ai.ask({ ...prompts.chat(payload), task: "chat", payload });
  res.json({ reply });
}));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  const i = ai.info();
  console.log(`\n✅ Web ôn thi KTHP đang chạy: http://localhost:${PORT}`);
  console.log(`   AI: ${i.provider} (${i.model})${i.demo ? "  ← chế độ DEMO, hãy thêm API key vào .env" : ""}\n`);
});
