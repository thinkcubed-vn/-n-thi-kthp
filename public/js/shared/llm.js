// Gọi AI (Gemini / Claude / demo). Dùng chung cho server Node và trình duyệt (chế độ Live Server).
import { respond as demoRespond } from "./demo.js";

export const DEFAULT_MODELS = {
  gemini: "gemini-3.8-flash",
  anthropic: "claude-sonnet-5-5",
};

async function callGemini({ apiKey, model, system, messages, json, maxTokens }) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model || DEFAULT_MODELS.gemini}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          maxOutputTokens: maxTokens,
          ...(json ? { responseMimeType: "application/json" } : {}),
        },
      }),
    }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Gemini lỗi ${res.status}`);
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || "").join("");
}

async function callAnthropic({ apiKey, model, system, messages, maxTokens }) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      // Cho phép gọi trực tiếp từ trình duyệt (chế độ Live Server)
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({ model: model || DEFAULT_MODELS.anthropic, max_tokens: maxTokens, system, messages }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `Claude lỗi ${res.status}`);
  return (data.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
}

export function parseJson(raw) {
  const s = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(s);
  } catch {
    const a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("AI trả về dữ liệu không đúng định dạng JSON");
  }
}

/**
 * o: { provider, apiKey, model, system, messages, json, maxTokens, task, payload }
 * provider = "gemini" | "anthropic" | "demo". Không có key thì tự chuyển sang demo.
 */
export async function ask(o) {
  const { json = false, maxTokens = 8000 } = o;
  const provider = o.apiKey ? o.provider : "demo";
  if (provider !== "gemini" && provider !== "anthropic") return demoRespond(o.task, o.payload);
  const call = provider === "gemini" ? callGemini : callAnthropic;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await call({ ...o, maxTokens });
      return json ? parseJson(raw) : raw;
    } catch (e) {
      lastErr = e instanceof TypeError && /fetch/i.test(e.message)
        ? new Error("Không kết nối được tới máy chủ AI. Kiểm tra mạng Internet.")
        : e;
    }
  }
  throw lastErr;
}

// Dọn kết quả để giao diện dùng an toàn
export const tidy = {
  quiz: (out) => ({ questions: (out?.questions || []).filter((q) => q && q.question) }),
  flashcards: (out) => ({ cards: (out?.cards || []).filter((c) => c && c.front && c.back) }),
};
