// Cấu hình AI phía server (đọc từ .env). Phần gọi AI dùng chung với trình duyệt: public/js/shared/llm.js
const llm = () => import("../public/js/shared/llm.js");
const loadPrompts = () => import("../public/js/shared/prompts.js");

const PROVIDER = (process.env.AI_PROVIDER || "demo").toLowerCase();
const KEYS = { gemini: process.env.GEMINI_API_KEY, anthropic: process.env.ANTHROPIC_API_KEY };
const MODELS = {
  gemini: process.env.GEMINI_MODEL || "gemini-3.8-flash",
  anthropic: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
};

function activeProvider() {
  return KEYS[PROVIDER] ? PROVIDER : "demo";
}

function info() {
  const p = activeProvider();
  return { provider: p, model: MODELS[p] || "demo", demo: p === "demo" };
}

async function ask(o) {
  const p = activeProvider();
  return (await llm()).ask({ ...o, provider: p, apiKey: KEYS[p], model: MODELS[p] });
}

const tidy = async () => (await llm()).tidy;

module.exports = { ask, info, loadPrompts, tidy };
