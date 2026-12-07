// Chế độ DEMO: không cần API key (dùng chung cho server và trình duyệt).
// để tạo dữ liệu mẫu, giúp bạn thử toàn bộ giao diện trước khi gắn AI thật.

function sentences(text) {
  return (text || "")
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?;:])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40 && s.length < 260);
}

function pick(arr, n) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

// Tìm câu dạng "X là Y" để làm định nghĩa
function definitions(text) {
  return sentences(text)
    .map((s) => {
      const m = s.match(/^(.{3,60}?)\s+(là|được hiểu là|được định nghĩa là|gồm|bao gồm)\s+(.{10,})$/i);
      return m ? { term: m[1].replace(/^[-•\d.\s]+/, ""), definition: `${m[2]} ${m[3]}` } : null;
    })
    .filter(Boolean);
}

export function respond(task, p = {}) {
  const text = p.text || "";
  const sents = sentences(text);
  const defs = definitions(text);

  if (task === "summary") {
    const chunk = Math.max(1, Math.ceil(sents.length / 4));
    return {
      title: `Tóm tắt (DEMO) – ${p.course || "tài liệu"}`,
      overview: "Đây là bản tóm tắt giả lập, lấy các câu tiêu biểu trong tài liệu. Hãy cấu hình API key trong file .env để có bản tóm tắt AI thật.",
      sections: [0, 1, 2, 3]
        .map((i) => ({ heading: `Phần ${i + 1}`, points: sents.slice(i * chunk, i * chunk + 3) }))
        .filter((s) => s.points.length),
      keyTerms: defs.slice(0, 8),
      formulas: [],
      examTips: ["Ôn kỹ định nghĩa và ví dụ minh hoạ.", "Làm lại các câu sai trong phần Trắc nghiệm."],
      likelyQuestions: defs.slice(0, 3).map((d) => `Trình bày khái niệm ${d.term}.`),
    };
  }

  if (task === "quiz") {
    const count = Math.min(p.count || 10, sents.length || 1);
    const questions = pick(sents, count).map((s) => {
      const words = s.split(" ");
      const idx = words.findIndex((w, i) => i > 2 && w.replace(/[^\p{L}\d]/gu, "").length > 5);
      const key = idx >= 0 ? words[idx].replace(/[^\p{L}\d]/gu, "") : words[words.length - 1];
      const others = pick(
        [...new Set(text.split(/\s+/).map((w) => w.replace(/[^\p{L}\d]/gu, "")).filter((w) => w.length > 5 && w !== key))],
        3
      );
      const options = pick([key, ...others], 4);
      return {
        type: "mcq",
        question: `Điền vào chỗ trống: "${s.replace(key, "_____")}"`,
        options,
        answer: options.indexOf(key),
        explanation: `Câu gốc trong tài liệu: "${s}"`,
        topic: "Demo",
        difficulty: "de",
      };
    });
    return { questions };
  }

  if (task === "flashcards") {
    const cards = (defs.length ? defs : sents.map((s) => ({ term: s.split(" ").slice(0, 6).join(" ") + "…", definition: s })))
      .slice(0, p.count || 15)
      .map((d) => ({ front: d.term, back: d.definition, hint: "" }));
    return { cards };
  }

  if (task === "grade") {
    const exp = (p.expected || "").toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const ans = (p.studentAnswer || "").toLowerCase();
    const hit = exp.filter((w) => ans.includes(w)).length;
    const score = exp.length ? Math.round((hit / exp.length) * 10) : 0;
    return { score, feedback: "Chấm DEMO theo từ khoá trùng với đáp án mẫu.", missing: [] };
  }

  if (task === "chat") {
    return "**(DEMO)** Mình là gia sư AI giả lập. Hãy thêm `GEMINI_API_KEY` hoặc `ANTHROPIC_API_KEY` vào file `.env` rồi khởi động lại server để trò chuyện thật nhé.";
  }
  return {};
}

