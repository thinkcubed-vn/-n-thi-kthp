import { state, save, uid, activeDocs, contextText } from "../store.js";
import { api } from "../api.js";
import { esc, $, $$, busy, needCourse, needDocs, renderMath, download, fmtDate, toast } from "../ui.js";

let openId = null;

function toMarkdown(s) {
  const d = s.data;
  let out = `# ${d.title}\n\n${d.overview}\n\n`;
  (d.sections || []).forEach((sec) => {
    out += `## ${sec.heading}\n${(sec.points || []).map((p) => `- ${p}`).join("\n")}\n\n`;
  });
  if (d.keyTerms?.length) out += `## Thuật ngữ quan trọng\n${d.keyTerms.map((k) => `- **${k.term}**: ${k.definition}`).join("\n")}\n\n`;
  if (d.formulas?.length) out += `## Công thức\n${d.formulas.map((f) => `- ${f.name}: $${f.expression}$ — ${f.note || ""}`).join("\n")}\n\n`;
  if (d.examTips?.length) out += `## Mẹo ôn thi\n${d.examTips.map((t) => `- ${t}`).join("\n")}\n\n`;
  if (d.likelyQuestions?.length) out += `## Câu hỏi có thể ra thi\n${d.likelyQuestions.map((t, i) => `${i + 1}. ${t}`).join("\n")}\n`;
  return out;
}

function summaryHtml(s) {
  const d = s.data;
  return `
    <article class="summary" id="summaryBody">
      <h2>${esc(d.title)}</h2>
      <p class="lead">${esc(d.overview)}</p>
      ${(d.sections || []).map((sec) => `
        <div class="sum-section">
          <h3>${esc(sec.heading)}</h3>
          <ul>${(sec.points || []).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
        </div>`).join("")}
      ${d.keyTerms?.length ? `<h3>🔑 Thuật ngữ quan trọng</h3>
        <dl class="terms">${d.keyTerms.map((k) => `<dt>${esc(k.term)}</dt><dd>${esc(k.definition)}</dd>`).join("")}</dl>` : ""}
      ${d.formulas?.length ? `<h3>🧮 Công thức</h3>
        <div class="formulas">${d.formulas.map((f) => `
          <div class="formula"><strong>${esc(f.name)}</strong><div class="math">$$${esc(f.expression)}$$</div><span class="muted small">${esc(f.note || "")}</span></div>`).join("")}</div>` : ""}
      ${d.examTips?.length ? `<h3>💡 Mẹo ôn thi</h3><ul class="tips">${d.examTips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      ${d.likelyQuestions?.length ? `<h3>❓ Câu hỏi có thể ra thi</h3><ol>${d.likelyQuestions.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>` : ""}
    </article>`;
}

function render(root, { course }) {
  if (!course) return needCourse(root, "Tóm tắt");
  if (!activeDocs(course.code).length) return needDocs(root, course.name);

  const list = state.summaries.filter((s) => s.course === course.code).sort((a, b) => b.createdAt - a.createdAt);
  const current = list.find((s) => s.id === openId) || list[0];

  root.innerHTML = `
    <h1>📝 Tóm tắt · ${esc(course.name)}</h1>
    <section class="card row gap wrap center-y">
      <span>Dùng ${activeDocs(course.code).length} tài liệu.</span>
      <label>Mức chi tiết
        <select id="level">
          <option value="ngắn gọn (1 trang)">Ngắn gọn</option>
          <option value="vừa" selected>Vừa</option>
          <option value="chi tiết, đầy đủ từng chương">Chi tiết</option>
        </select>
      </label>
      <button class="btn primary" id="genBtn">✨ Tạo tóm tắt bằng AI</button>
    </section>

    ${list.length ? `
    <div class="layout-side">
      <aside class="card side-list">
        <h3>Bản tóm tắt đã lưu</h3>
        ${list.map((s) => `<button class="side-item ${s.id === current.id ? "active" : ""}" data-open="${s.id}">
          ${esc(s.data.title)}<small>${fmtDate(s.createdAt)} · ${esc(s.level)}</small></button>`).join("")}
      </aside>
      <section class="card">
        <div class="row gap wrap toolbar">
          <button class="btn sm" id="mdBtn">⬇️ Tải Markdown</button>
          <button class="btn sm" id="printBtn">🖨️ In / Lưu PDF</button>
          <button class="btn sm" id="toCards">🃏 Biến thuật ngữ thành flashcards</button>
          <button class="btn sm ghost danger" id="delBtn">Xoá</button>
        </div>
        ${summaryHtml(current)}
      </section>
    </div>` : `<p class="muted">Chưa có bản tóm tắt nào. Bấm “Tạo tóm tắt bằng AI”.</p>`}`;

  $("#genBtn", root).onclick = (e) =>
    busy(e.currentTarget, "AI đang đọc tài liệu…", async () => {
      const level = $("#level", root).value;
      const data = await api.summary({ course: course.name, text: contextText(course.code), level });
      const s = {
        id: uid(), course: course.code, level, data, createdAt: Date.now(),
        docNames: activeDocs(course.code).map((d) => d.name),
      };
      state.summaries.push(s);
      openId = s.id;
      save();
      render(root, { course });
    });

  if (!current) return;
  renderMath($("#summaryBody", root));
  $$("[data-open]", root).forEach((b) => b.addEventListener("click", () => { openId = b.dataset.open; render(root, { course }); }));
  $("#mdBtn", root).onclick = () => download(`Tom-tat-${course.code}.md`, toMarkdown(current), "text/markdown");
  $("#printBtn", root).onclick = () => window.print();
  $("#delBtn", root).onclick = () => {
    if (!confirm("Xoá bản tóm tắt này?")) return;
    state.summaries = state.summaries.filter((s) => s.id !== current.id);
    openId = null; save(); render(root, { course });
  };
  $("#toCards", root).onclick = () => {
    const terms = current.data.keyTerms || [];
    const formulas = current.data.formulas || [];
    const cards = [
      ...terms.map((k) => ({ front: k.term, back: k.definition })),
      ...formulas.map((f) => ({ front: `Công thức: ${f.name}`, back: `$${f.expression}$ — ${f.note || ""}` })),
    ].map((c) => ({ ...c, id: uid(), hint: "", due: 0, interval: 0, ease: 2.5, reps: 0 }));
    if (!cards.length) return toast("Bản tóm tắt không có thuật ngữ/công thức.", "error");
    state.decks.push({ id: uid(), course: course.code, title: `Thuật ngữ – ${current.data.title}`, cards, createdAt: Date.now() });
    save();
    toast(`Đã tạo bộ ${cards.length} flashcards`, "success");
  };
}

export default { render };
