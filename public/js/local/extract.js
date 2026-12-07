// Đọc chữ từ tài liệu ngay trong trình duyệt (dùng khi chạy bằng Live Server).
// Thư viện được tải từ CDN khi cần, nên máy phải có mạng.
const CDN = {
  pdf: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs",
  pdfWorker: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs",
  mammoth: "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js",
  jszip: "https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js",
};

const loaded = {};
function loadScript(src, globalName) {
  if (window[globalName]) return Promise.resolve(window[globalName]);
  loaded[src] ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve(window[globalName]);
    s.onerror = () => reject(new Error("Không tải được thư viện đọc file. Kiểm tra kết nối mạng."));
    document.head.appendChild(s);
  });
  return loaded[src];
}

async function readPdf(buf) {
  const pdfjs = await import(CDN.pdf);
  pdfjs.GlobalWorkerOptions.workerSrc = CDN.pdfWorker;
  const doc = await pdfjs.getDocument({ data: buf }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = "", out = "";
    let lastY = null;
    for (const item of content.items) {
      const y = item.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) { out += line + "\n"; line = ""; }
      line += item.str;
      if (item.hasEOL) { out += line + "\n"; line = ""; }
      lastY = y;
    }
    pages.push(out + line);
  }
  return pages.join("\n\n");
}

async function readDocx(buf) {
  const mammoth = await loadScript(CDN.mammoth, "mammoth");
  const { value } = await mammoth.extractRawText({ arrayBuffer: buf });
  return value;
}

async function readPptx(buf) {
  const JSZip = await loadScript(CDN.jszip, "JSZip");
  const zip = await JSZip.loadAsync(buf);
  const slides = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => Number(a.match(/(\d+)/)[1]) - Number(b.match(/(\d+)/)[1]));
  const out = [];
  for (let i = 0; i < slides.length; i++) {
    const xml = new DOMParser().parseFromString(await zip.file(slides[i]).async("string"), "application/xml");
    const paras = [...xml.getElementsByTagName("a:p")]
      .map((p) => [...p.getElementsByTagName("a:t")].map((t) => t.textContent).join(""))
      .filter((t) => t.trim());
    if (paras.length) out.push(`--- Slide ${i + 1} ---\n${paras.join("\n")}`);
  }
  return out.join("\n\n");
}

export async function extractFile(file, maxChars) {
  const ext = file.name.split(".").pop().toLowerCase();
  const buf = await file.arrayBuffer();
  let text;
  if (ext === "pdf") text = await readPdf(buf);
  else if (ext === "docx") text = await readDocx(buf);
  else if (ext === "pptx") text = await readPptx(buf);
  else if (["txt", "md", "csv"].includes(ext)) text = new TextDecoder("utf-8").decode(buf);
  else throw new Error(`Chưa hỗ trợ định dạng .${ext}. Hãy dùng PDF, DOCX, PPTX hoặc TXT.`);
  text = text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 50) {
    throw new Error("Không đọc được chữ trong tài liệu (có thể là PDF scan dạng ảnh). Hãy dán nội dung vào ô văn bản.");
  }
  return { name: file.name, text, chars: text.length, truncated: text.length > maxChars };
}
