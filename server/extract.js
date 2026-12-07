// Trích xuất văn bản từ tài liệu học tập: PDF, DOCX, PPTX, TXT, MD
const path = require("path");
const mammoth = require("mammoth");
const JSZip = require("jszip");
// Gọi thẳng file lib để tránh lỗi "test/data" của pdf-parse 1.1.1
const pdfParse = require("pdf-parse/lib/pdf-parse.js");

function decodeXml(s) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, "&");
}

async function extractPptx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const slides = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => Number(a.match(/(\d+)/)[1]) - Number(b.match(/(\d+)/)[1]));
  const out = [];
  for (let i = 0; i < slides.length; i++) {
    const xml = await zip.file(slides[i]).async("string");
    const paragraphs = xml.split(/<\/a:p>/).map((p) =>
      [...p.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => decodeXml(m[1])).join("")
    );
    const text = paragraphs.filter((t) => t.trim()).join("\n");
    if (text) out.push(`--- Slide ${i + 1} ---\n${text}`);
  }
  return out.join("\n\n");
}

function clean(text) {
  return text
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function extractText(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  let text = "";
  if (ext === ".pdf") {
    const data = await pdfParse(file.buffer);
    text = data.text;
  } else if (ext === ".docx") {
    const { value } = await mammoth.extractRawText({ buffer: file.buffer });
    text = value;
  } else if (ext === ".pptx") {
    text = await extractPptx(file.buffer);
  } else if ([".txt", ".md", ".csv"].includes(ext)) {
    text = file.buffer.toString("utf8");
  } else {
    const err = new Error(`Chưa hỗ trợ định dạng ${ext}. Hãy dùng PDF, DOCX, PPTX hoặc TXT.`);
    err.status = 400;
    throw err;
  }
  text = clean(text);
  if (text.length < 50) {
    const err = new Error(
      "Không đọc được chữ trong tài liệu (có thể là PDF scan dạng ảnh). Hãy dùng bản có thể bôi đen chữ hoặc dán nội dung vào ô văn bản."
    );
    err.status = 422;
    throw err;
  }
  return text;
}

module.exports = { extractText };
