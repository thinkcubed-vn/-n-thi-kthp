import { state, save, uid, activeDocs, contextText } from "../store.js";
import { api } from "../api.js";
import { esc, $, $$, busy, needCourse, needDocs, renderMath, fmtDate, toast, shuffle } from "../ui.js";

let session = null;   // bài đang làm
let result = null;    // kết quả vừa nộp
let timerId = null;

const TYPE_LABEL = { mcq: "Trắc nghiệm", tf: "Đúng/Sai", short: "Tự luận ngắn" };
const DIFF_LABEL = { de: "Dễ", vua: "Vừa", kho: "Khó" };
const LETTERS = ["A", "B", "C", "D", "E", "F"];

// Chuẩn hoá câu hỏi AI trả về (đáp án có thể là số, chữ cái hoặc nội dung)
function normalize(q) {
  const type = ["mcq", "tf", "short"].includes(q.type) ? q.type : "mcq";
  let options = Array.isArray(q.options) ? q.options.map(String) : [];
  if (type === "tf") options = ["Đúng", "Sai"];
  let answer = q.answer;
  if (type !== "short") {
    if (typeof answer === "string") {
      const a = answer.trim();
      if (/^[A-F]$/i.test(a)) answer = LETTERS.indexOf(a.toUpperCase());
      else if (type === "tf") answer = /^(đúng|true|dung)/i.test(a) ? 0 : 1;
      else answer = Math.max(0, options.findIndex((o) => o.trim().toLowerCase() === a.toLowerCase()));
    } else if (typeof answer === "boolean") answer = answer ? 0 : 1;
    answer = Number(answer) || 0;
  } else answer = String(answer ?? "");
  return {
    id: q.id || uid(), type, question: q.question, options, answer,
    explanation: q.explanation || "", topic: q.topic || "Chung", difficulty: q.difficulty || "vua",
  };
}

// Xáo trộn thứ tự đáp án để tránh nhớ vị trí
function shuffleOptions(q) {
  if (q.type !== "mcq") return { ...q };
  const order = shuffle(q.options.map((_, i) => i));
  return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
}

function stopTimer() { clearInterval(timerId); timerId = null; }

function startSession(root, course, quiz, questions, mode) {
  const qs = shuffle(questions).map(shuffleOptions);
  session = {
    quizId: quiz?.id || null, title: quiz?.title || "Ôn câu sai", mode, course: course.code,
    questions: qs, answers: qs.map(() => null), checked: qs.map(() => false), grades: {}, idx: 0,
    endAt: mode === "exam" ? Date.now() + Math.ceil(qs.length * 1.5) * 60000 : null,
  };
  result = null;
  render(root, { course });
}

// ================= Màn hình chính =================
function renderHome(root, course) {
  const quizzes = state.quizzes.filter((q) => q.course === course.code).sort((a, b) => b.createdAt - a.createdAt);
  const attempts = state.attempts.filter((a) => a.course === course.code).sort((a, b) => b.date - a.date);
  const wrong = state.wrongBank[course.code] || [];

  root.innerHTML = `
    <h1>✅ Trắc nghiệm · ${esc(course.name)}</h1>
    <section class="card">
      <h2>Tạo bộ câu hỏi mới từ tài liệu</h2>
      <div class="form-row">
        <label>Số câu <input type="number" id="count" min="3" max="40" value="15" /></label>
        <label>Độ khó
          <select id="difficulty">
            <option value="tron">Trộn đều</option><option value="de">Dễ</option>
            <option value="vua">Vừa</option><option value="kho">Khó</option>
          </select>
        </label>
        <fieldset class="types">
          <legend>Loại câu</legend>
          <label class="check"><input type="checkbox" value="mcq" checked /> Trắc nghiệm 4 đáp án</label>
          <label class="check"><input type="checkbox" value="tf" /> Đúng / Sai</label>
          <label class="check"><input type="checkbox" value="short" /> Tự luận ngắn (AI chấm)</label>
        </fieldset>
      </div>
      <button class="btn primary" id="genBtn">✨ Tạo đề bằng AI</button>
      <span class="muted small">Dùng ${activeDocs(course.code).length} tài liệu đã chọn.</span>
    </section>

    ${wrong.length ? `
    <section class="card wrong-bank">
      <div class="row between wrap">
        <div><h2>🔁 Ngân hàng câu sai (${wrong.length})</h2>
        <p class="muted small">Câu bạn làm sai sẽ vào đây; làm đúng lại thì tự rời khỏi danh sách.</p></div>
        <div class="row gap"><button class="btn primary" id="wrongBtn">Ôn câu sai</button>
        <button class="btn ghost sm" id="clearWrong">Xoá hết</button></div>
      </div>
    </section>` : ""}

    <section class="card">
      <h2>Bộ đề đã tạo (${quizzes.length})</h2>
      ${quizzes.length ? `<div class="quiz-list">${quizzes.map((q) => {
        const best = attempts.filter((a) => a.quizId === q.id).reduce((m, a) => Math.max(m, a.percent), -1);
        return `<div class="quiz-item">
          <div><strong>${esc(q.title)}</strong>
          <div class="muted small">${q.questions.length} câu · ${fmtDate(q.createdAt)}${best >= 0 ? ` · Cao nhất ${best}%` : ""}</div></div>
          <div class="row gap wrap">
            <button class="btn sm" data-practice="${q.id}">Luyện tập</button>
            <button class="btn sm primary" data-exam="${q.id}">⏱ Thi thử</button>
            <button class="btn sm ghost danger" data-del="${q.id}">Xoá</button>
          </div></div>`;
      }).join("")}</div>` : `<p class="muted">Chưa có bộ đề nào.</p>`}
    </section>

    ${attempts.length ? `
    <section class="card">
      <h2>Lịch sử làm bài</h2>
      <div class="history">${attempts.slice(0, 12).map((a) => `
        <div class="hist"><div class="bar"><span style="width:${a.percent}%"></span></div>
        <span>${a.percent}%</span><span class="muted small">${esc(a.title)} · ${a.mode === "exam" ? "Thi thử" : "Luyện tập"} · ${fmtDate(a.date)}</span></div>`).join("")}
      </div>
    </section>` : ""}`;

  $("#genBtn", root).onclick = (e) =>
    busy(e.currentTarget, "AI đang ra đề…", async () => {
      const types = $$(".types input:checked", root).map((x) => x.value);
      if (!types.length) return toast("Chọn ít nhất một loại câu hỏi", "error");
      const count = Number($("#count", root).value) || 15;
      const difficulty = $("#difficulty", root).value;
      const { questions } = await api.quiz({ course: course.name, text: contextText(course.code), count, difficulty, types });
      if (!questions.length) throw new Error("AI chưa tạo được câu hỏi, thử lại nhé.");
      const n = state.quizzes.filter((q) => q.course === course.code).length + 1;
      state.quizzes.push({
        id: uid(), course: course.code, createdAt: Date.now(),
        title: `Đề số ${n} · ${questions.length} câu · ${{ tron: "Trộn", de: "Dễ", vua: "Vừa", kho: "Khó" }[difficulty]}`,
        questions: questions.map(normalize),
      });
      save();
      toast(`Đã tạo ${questions.length} câu hỏi`, "success");
      render(root, { course });
    });

  const find = (id) => state.quizzes.find((q) => q.id === id);
  $$("[data-practice]", root).forEach((b) => b.onclick = () => { const q = find(b.dataset.practice); startSession(root, course, q, q.questions, "practice"); });
  $$("[data-exam]", root).forEach((b) => b.onclick = () => { const q = find(b.dataset.exam); startSession(root, course, q, q.questions, "exam"); });
  $$("[data-del]", root).forEach((b) => b.onclick = () => {
    if (!confirm("Xoá bộ đề này?")) return;
    state.quizzes = state.quizzes.filter((q) => q.id !== b.dataset.del); save(); render(root, { course });
  });
  if (wrong.length) {
    $("#wrongBtn", root).onclick = () => startSession(root, course, null, wrong, "practice");
    $("#clearWrong", root).onclick = () => { if (confirm("Xoá toàn bộ câu sai?")) { state.wrongBank[course.code] = []; save(); render(root, { course }); } };
  }
}

// ================= Làm bài =================
function isCorrect(q, ans, grade) {
  if (q.type === "short") return grade ? grade.score >= 5 : false;
  return ans === q.answer;
}

function renderRunner(root, course) {
  const s = session;
  const q = s.questions[s.idx];
  const ans = s.answers[s.idx];
  const showFeedback = s.mode === "practice" && s.checked[s.idx];
  const grade = s.grades[s.idx];

  root.innerHTML = `
    <div class="runner">
      <div class="runner-head">
        <div><strong>${esc(s.title)}</strong> <span class="tag">${s.mode === "exam" ? "Thi thử" : "Luyện tập"}</span></div>
        ${s.endAt ? `<div class="timer" id="timer"></div>` : ""}
        <button class="btn ghost sm" id="quitBtn">Thoát</button>
      </div>
      <div class="progress"><span style="width:${((s.answers.filter((a) => a !== null && a !== "").length) / s.questions.length) * 100}%"></span></div>
      <div class="qnav">${s.questions.map((qq, i) => {
        const done = s.answers[i] !== null && s.answers[i] !== "";
        let cls = i === s.idx ? "cur" : done ? "done" : "";
        if (s.mode === "practice" && s.checked[i]) cls += isCorrect(qq, s.answers[i], s.grades[i]) ? " ok" : " bad";
        return `<button class="${cls}" data-go="${i}">${i + 1}</button>`;
      }).join("")}</div>

      <article class="card question" id="qcard">
        <div class="q-meta"><span>Câu ${s.idx + 1}/${s.questions.length}</span>
          <span class="tag">${TYPE_LABEL[q.type]}</span><span class="tag alt">${esc(q.topic)}</span>
          <span class="tag muted-tag">${DIFF_LABEL[q.difficulty] || ""}</span></div>
        <h2 class="q-text">${esc(q.question)}</h2>
        ${q.type === "short"
          ? `<textarea id="shortAns" rows="6" placeholder="Viết câu trả lời của bạn…" ${showFeedback ? "disabled" : ""}>${esc(ans || "")}</textarea>`
          : `<div class="options">${q.options.map((o, i) => {
              let cls = ans === i ? "chosen" : "";
              if (showFeedback) cls += i === q.answer ? " correct" : ans === i ? " wrong" : "";
              return `<button class="option ${cls}" data-opt="${i}" ${showFeedback ? "disabled" : ""}>
                <span class="letter">${LETTERS[i]}</span><span>${esc(o)}</span></button>`;
            }).join("")}</div>`}

        ${showFeedback ? `
          <div class="feedback ${isCorrect(q, ans, grade) ? "ok" : "bad"}">
            <strong>${q.type === "short" ? `Điểm AI chấm: ${grade?.score ?? "?"}/10` : isCorrect(q, ans) ? "🎉 Chính xác!" : `❌ Chưa đúng. Đáp án: ${LETTERS[q.answer]}`}</strong>
            ${grade?.feedback ? `<p>${esc(grade.feedback)}</p>` : ""}
            ${grade?.missing?.length ? `<p>Còn thiếu: ${grade.missing.map(esc).join("; ")}</p>` : ""}
            ${q.type === "short" ? `<p><em>Đáp án mẫu:</em> ${esc(q.answer)}</p>` : ""}
            ${q.explanation ? `<p class="explain">💡 ${esc(q.explanation)}</p>` : ""}
          </div>` : ""}
      </article>

      <div class="row between">
        <button class="btn" id="prevBtn" ${s.idx === 0 ? "disabled" : ""}>← Câu trước</button>
        <div class="row gap">
          ${s.mode === "practice" && !s.checked[s.idx] ? `<button class="btn primary" id="checkBtn">${q.type === "short" ? "🤖 AI chấm" : "Kiểm tra"}</button>` : ""}
          ${s.idx < s.questions.length - 1 ? `<button class="btn" id="nextBtn">Câu sau →</button>` : ""}
          <button class="btn ${s.idx === s.questions.length - 1 ? "primary" : "ghost"}" id="submitBtn">Nộp bài</button>
        </div>
      </div>
      <p class="muted small center">Phím tắt: 1–4 chọn đáp án · ← → chuyển câu · Enter kiểm tra</p>
    </div>`;

  renderMath($("#qcard", root));
  const rerender = () => renderRunner(root, course);

  $$("[data-opt]", root).forEach((b) => b.onclick = () => { s.answers[s.idx] = Number(b.dataset.opt); rerender(); });
  const sa = $("#shortAns", root);
  if (sa) sa.oninput = () => { s.answers[s.idx] = sa.value; };
  $$("[data-go]", root).forEach((b) => b.onclick = () => { s.idx = Number(b.dataset.go); rerender(); });
  $("#prevBtn", root).onclick = () => { s.idx--; rerender(); };
  const next = $("#nextBtn", root);
  if (next) next.onclick = () => { s.idx++; rerender(); };
  const check = $("#checkBtn", root);
  if (check) check.onclick = async (e) => {
    if (s.answers[s.idx] === null || s.answers[s.idx] === "") return toast("Bạn chưa trả lời câu này", "error");
    if (q.type === "short") {
      await busy(e.currentTarget, "Đang chấm…", async () => {
        s.grades[s.idx] = await api.grade({ course: course.name, question: q.question, expected: q.answer, studentAnswer: s.answers[s.idx] });
      });
    }
    s.checked[s.idx] = true;
    rerender();
  };
  $("#submitBtn", root).onclick = (e) => {
    const blank = s.answers.filter((a) => a === null || a === "").length;
    if (blank && !confirm(`Còn ${blank} câu chưa làm. Vẫn nộp bài?`)) return;
    submit(root, course, e.currentTarget);
  };
  $("#quitBtn", root).onclick = () => {
    if (!confirm("Thoát bài đang làm? Kết quả sẽ không được lưu.")) return;
    stopTimer(); session = null; render(root, { course });
  };

  document.onkeydown = (ev) => {
    if (!session || !location.hash.startsWith("#/quiz") || ev.target.tagName === "TEXTAREA" || ev.target.tagName === "INPUT") return;
    const n = Number(ev.key);
    if (n >= 1 && n <= q.options.length && !showFeedback) { s.answers[s.idx] = n - 1; rerender(); }
    else if (ev.key === "ArrowRight" && s.idx < s.questions.length - 1) { s.idx++; rerender(); }
    else if (ev.key === "ArrowLeft" && s.idx > 0) { s.idx--; rerender(); }
    else if (ev.key === "Enter" && check) check.click();
  };

  if (s.endAt && !timerId) {
    timerId = setInterval(() => {
      const el = document.getElementById("timer");
      if (!el || !session) return stopTimer();
      const left = Math.max(0, session.endAt - Date.now());
      const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
      el.textContent = `⏱ ${m}:${String(sec).padStart(2, "0")}`;
      el.classList.toggle("urgent", left < 60000);
      if (left <= 0) { stopTimer(); toast("Hết giờ! Bài đã được nộp tự động."); submit(root, course); }
    }, 500);
  }
}

async function submit(root, course, btn) {
  stopTimer();
  document.onkeydown = null;
  const s = session;
  const grading = async () => {
    await Promise.all(s.questions.map(async (q, i) => {
      if (q.type === "short" && !s.grades[i] && s.answers[i]) {
        try {
          s.grades[i] = await api.grade({ course: course.name, question: q.question, expected: q.answer, studentAnswer: s.answers[i] });
        } catch { s.grades[i] = { score: 0, feedback: "Không chấm được (lỗi kết nối AI)." }; }
      }
    }));
  };
  if (btn) await busy(btn, "Đang chấm bài…", grading); else await grading();

  let score = 0;
  const items = s.questions.map((q, i) => {
    const g = s.grades[i];
    const pts = q.type === "short" ? (g ? g.score / 10 : 0) : s.answers[i] === q.answer ? 1 : 0;
    score += pts;
    return { q, ans: s.answers[i], grade: g, pts, ok: isCorrect(q, s.answers[i], g) };
  });
  const percent = Math.round((score / s.questions.length) * 100);

  // Cập nhật ngân hàng câu sai
  const bank = (state.wrongBank[course.code] ||= []);
  items.forEach(({ q, ok }) => {
    const pos = bank.findIndex((b) => b.question === q.question);
    if (!ok && pos < 0) bank.push(q);
    if (ok && pos >= 0) bank.splice(pos, 1);
  });

  state.attempts.push({
    id: uid(), quizId: s.quizId, course: course.code, title: s.title, mode: s.mode,
    score: Math.round(score * 10) / 10, total: s.questions.length, percent, date: Date.now(),
  });
  save();
  result = { title: s.title, items, score, percent, total: s.questions.length };
  session = null;
  render(root, { course });
}

// ================= Kết quả =================
function renderResult(root, course) {
  const r = result;
  const topics = {};
  r.items.forEach(({ q, pts }) => {
    const t = (topics[q.topic] ||= { pts: 0, n: 0 });
    t.pts += pts; t.n++;
  });
  const wrongItems = r.items.filter((x) => !x.ok);
  const grade10 = Math.round((r.score / r.total) * 100) / 10;

  root.innerHTML = `
    <h1>📊 Kết quả · ${esc(r.title)}</h1>
    <section class="card result-top">
      <div class="score-ring" style="--p:${r.percent}"><span>${grade10}<small>/10</small></span></div>
      <div>
        <h2>${r.percent >= 80 ? "Xuất sắc! 🎉" : r.percent >= 50 ? "Khá ổn, cố thêm chút nữa 💪" : "Cần ôn lại kỹ hơn 📚"}</h2>
        <p>Đúng ${r.items.filter((x) => x.ok).length}/${r.total} câu (${r.percent}%).</p>
        <div class="row gap wrap">
          ${wrongItems.length ? `<button class="btn primary" id="retryWrong">🔁 Làm lại ${wrongItems.length} câu sai</button>
          <button class="btn" id="wrongCards">🃏 Tạo flashcards từ câu sai</button>` : ""}
          <button class="btn ghost" id="backBtn">Về danh sách đề</button>
        </div>
      </div>
    </section>

    <section class="card">
      <h2>Theo chủ đề</h2>
      ${Object.entries(topics).map(([t, v]) => {
        const p = Math.round((v.pts / v.n) * 100);
        return `<div class="hist"><div class="bar ${p < 50 ? "low" : ""}"><span style="width:${p}%"></span></div><span>${p}%</span><span class="small">${esc(t)} (${v.n} câu)</span></div>`;
      }).join("")}
    </section>

    <section class="card" id="review">
      <h2>Xem lại bài làm</h2>
      ${r.items.map(({ q, ans, grade, ok }, i) => `
        <div class="review-item ${ok ? "ok" : "bad"}">
          <div class="q-meta"><strong>Câu ${i + 1}</strong> ${ok ? "✅" : "❌"} <span class="tag alt">${esc(q.topic)}</span></div>
          <p class="q-text">${esc(q.question)}</p>
          ${q.type === "short" ? `
            <p><em>Bạn trả lời:</em> ${esc(ans || "(bỏ trống)")}</p>
            <p><em>Đáp án mẫu:</em> ${esc(q.answer)}</p>
            ${grade ? `<p><em>AI chấm ${grade.score}/10:</em> ${esc(grade.feedback || "")}</p>` : ""}`
          : `<ul class="review-opts">${q.options.map((o, k) => `<li class="${k === q.answer ? "correct" : k === ans ? "wrong" : ""}">${LETTERS[k]}. ${esc(o)}</li>`).join("")}</ul>
            ${ans === null ? `<p class="muted small">Bạn bỏ trống câu này.</p>` : ""}`}
          ${q.explanation ? `<p class="explain">💡 ${esc(q.explanation)}</p>` : ""}
        </div>`).join("")}
    </section>`;

  renderMath($("#review", root));
  $("#backBtn", root).onclick = () => { result = null; render(root, { course }); };
  if (wrongItems.length) {
    $("#retryWrong", root).onclick = () => startSession(root, course, { title: `Làm lại câu sai – ${r.title}` }, wrongItems.map((x) => x.q), "practice");
    $("#wrongCards", root).onclick = () => {
      const cards = wrongItems.map(({ q }) => ({
        id: uid(), front: q.question,
        back: (q.type === "short" ? q.answer : `${q.options[q.answer]}`) + (q.explanation ? `\n\n${q.explanation}` : ""),
        hint: "", due: 0, interval: 0, ease: 2.5, reps: 0,
      }));
      state.decks.push({ id: uid(), course: course.code, title: `Câu sai – ${r.title}`, cards, createdAt: Date.now() });
      save();
      toast(`Đã tạo ${cards.length} flashcards từ câu sai`, "success");
    };
  }
}

function render(root, { course }) {
  if (!course) return needCourse(root, "Trắc nghiệm");
  if (session && session.course !== course.code) { stopTimer(); session = null; }
  if (session) return renderRunner(root, course);
  document.onkeydown = null;
  if (result) return renderResult(root, course);
  if (!activeDocs(course.code).length && !state.quizzes.some((q) => q.course === course.code)) return needDocs(root, course.name);
  renderHome(root, course);
}

export default { render };
