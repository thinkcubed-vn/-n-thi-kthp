// Lớp gọi API. Tự chọn 1 trong 2 chế độ:
//  - "server": chạy bằng `npm start` (Node). AI key nằm trong file .env, an toàn hơn.
//  - "local" : chạy bằng Live Server (chỉ có file tĩnh). Trình duyệt tự đọc file và gọi AI
//              bằng API key bạn nhập trong trang Cài đặt (lưu trong trình duyệt này).
import * as prompts from "./shared/prompts.js";
import { ask, tidy, DEFAULT_MODELS } from "./shared/llm.js";
import { extractFile } from "./local/extract.js";

const MAX_CHARS = 120000;
const CONFIG_KEY = "ueh-on-thi-ai";

// ---------- Cấu hình AI cho chế độ Live Server ----------
export function getAiConfig() {
  try {
    return { provider: "gemini", apiKey: "", model: "", ...JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}") };
  } catch {
    return { provider: "gemini", apiKey: "", model: "" };
  }
}
export function setAiConfig(cfg) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

// ---------- Phát hiện chế độ ----------
let modePromise;
export function getMode() {
  modePromise ??= fetch("/api/health")
    .then(async (r) => {
      const ct = r.headers.get("content-type") || "";
      if (!r.ok || !ct.includes("application/json")) return { mode: "local" };
      return { mode: "server", ...(await r.json()) };
    })
    .catch(() => ({ mode: "local" }));
  return modePromise;
}

// ---------- Chế độ server ----------
async function request(url, options) {
  const res = await fetch(url, options);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Máy chủ trả về lỗi ${res.status}`);
  }
  if (!res.ok) throw new Error(data.error || `Lỗi ${res.status}`);
  return data;
}
const post = (url, body) =>
  request(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

// ---------- Chế độ Live Server ----------
const clip = (t = "") => (t.length > MAX_CHARS ? t.slice(0, MAX_CHARS) : t);
const clamp = (n, lo, hi, d) => Math.min(hi, Math.max(lo, Number(n) || d));

async function localAsk(task, payload) {
  const cfg = getAiConfig();
  const built = prompts[task](payload);
  return ask({ ...built, task, payload, provider: cfg.provider, apiKey: cfg.apiKey, model: cfg.model || DEFAULT_MODELS[cfg.provider] });
}

const local = {
  health: () => {
    const c = getAiConfig();
    const p = c.apiKey ? c.provider : "demo";
    return { ok: true, mode: "local", provider: p, model: p === "demo" ? "demo" : c.model || DEFAULT_MODELS[p], demo: p === "demo", maxChars: MAX_CHARS };
  },
  extract: (file) => extractFile(file, MAX_CHARS),
  summary: (b) => localAsk("summary", { ...b, text: clip(b.text) }),
  quiz: async (b) => tidy.quiz(await localAsk("quiz", { ...b, text: clip(b.text), count: clamp(b.count, 3, 40, 10) })),
  flashcards: async (b) => tidy.flashcards(await localAsk("flashcards", { ...b, text: clip(b.text), count: clamp(b.count, 5, 60, 20) })),
  grade: (b) => localAsk("grade", b),
  chat: async (b) => ({ reply: await localAsk("chat", { ...b, text: b.text ? clip(b.text) : "" }) }),
};

const server = {
  health: () => request("/api/health"),
  extract: (file) => {
    const fd = new FormData();
    fd.append("file", file);
    return request("/api/extract", { method: "POST", body: fd });
  },
  summary: (b) => post("/api/summary", b),
  quiz: (b) => post("/api/quiz", b),
  flashcards: (b) => post("/api/flashcards", b),
  grade: (b) => post("/api/grade", b),
  chat: (b) => post("/api/chat", b),
};

const pick = (name) => async (arg) => {
  const { mode } = await getMode();
  return (mode === "server" ? server : local)[name](arg);
};

export const api = {
  health: async () => ({ mode: (await getMode()).mode, ...(await pick("health")()) }),
  extract: pick("extract"),
  summary: pick("summary"),
  quiz: pick("quiz"),
  flashcards: pick("flashcards"),
  grade: pick("grade"),
  chat: pick("chat"),
};
