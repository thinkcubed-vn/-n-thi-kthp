import { state, save, uid, docsOf } from "../store.js";
import { api } from "../api.js";
import { esc, $, $$, toast, needCourse, fmtDate, emptyState } from "../ui.js";

function render(root, { course }) {
  if (!course) return needCourse(root, "Tài liệu");
  const docs = docsOf(course.code);
  const selected = state.selected[course.code] || [];

  root.innerHTML = `
    <h1>📂 Tài liệu · ${esc(course.name)}</h1>
    <p class="muted">Tải slide bài giảng, giáo trình, đề cương, đề thi cũ… AI chỉ dùng tài liệu bạn đánh dấu ✓ (không đánh dấu = dùng tất cả).</p>

    <div class="grid-2">
      <section class="card">
        <h2>Tải file lên</h2>
        <label class="dropzone" id="drop">
          <input type="file" id="fileInput" multiple accept=".pdf,.docx,.pptx,.txt,.md" hidden />
          <div class="drop-icon">⬆️</div>
          <strong>Kéo thả file vào đây hoặc bấm để chọn</strong>
          <span class="muted small">PDF, Word (.docx), PowerPoint (.pptx), TXT · tối đa 25MB/file</span>
        </label>
        <div id="uploadLog" class="upload-log"></div>
      </section>

      <section class="card">
        <h2>Hoặc dán nội dung</h2>
        <input id="pasteName" placeholder="Tên tài liệu, ví dụ: Ghi chú chương 3" />
        <textarea id="pasteText" rows="7" placeholder="Dán nội dung bài học, ghi chép trên lớp…"></textarea>
        <button class="btn primary" id="pasteBtn">Lưu tài liệu</button>
      </section>
    </div>

    <section class="card">
      <div class="row between">
        <h2>Tài liệu của môn (${docs.length})</h2>
        ${docs.length ? `<span class="muted small">${selected.length ? `Đang dùng ${selected.length}/${docs.length} tài liệu` : "Đang dùng tất cả tài liệu"}</span>` : ""}
      </div>
      ${docs.length ? `<div class="doc-list">
        ${docs.map((d) => `
          <div class="doc">
            <label class="check"><input type="checkbox" data-sel="${d.id}" ${selected.includes(d.id) ? "checked" : ""}/></label>
            <div class="doc-info">
              <strong>${esc(d.name)}</strong>
              <span class="muted small">${d.chars.toLocaleString("vi-VN")} ký tự · ${fmtDate(d.createdAt)}</span>
            </div>
            <button class="btn ghost sm" data-view="${d.id}">Xem</button>
            <button class="btn ghost sm danger" data-del="${d.id}">Xoá</button>
          </div>
          <pre class="doc-preview hidden" id="pv-${d.id}"></pre>`).join("")}
      </div>
      <div class="row gap wrap next-steps">
        <a class="btn" href="#/summary">📝 Tóm tắt</a>
        <a class="btn" href="#/quiz">✅ Tạo đề trắc nghiệm</a>
        <a class="btn" href="#/flashcards">🃏 Tạo flashcards</a>
        <a class="btn" href="#/chat">💬 Hỏi gia sư AI</a>
      </div>` : emptyState("📭", "Chưa có tài liệu", "Tải file hoặc dán nội dung ở trên để bắt đầu.")}
    </section>`;

  const addDoc = (name, text) => {
    state.docs.push({ id: uid(), course: course.code, name, text, chars: text.length, createdAt: Date.now() });
    save();
  };

  async function handleFiles(files) {
    const log = $("#uploadLog", root);
    for (const f of files) {
      const line = document.createElement("div");
      line.innerHTML = `<span class="spinner"></span> Đang đọc ${esc(f.name)}…`;
      log.appendChild(line);
      try {
        const r = await api.extract(f);
        addDoc(r.name, r.text);
        line.innerHTML = `✅ ${esc(r.name)} – ${r.chars.toLocaleString("vi-VN")} ký tự${r.truncated ? " (dài, AI sẽ đọc phần đầu)" : ""}`;
      } catch (e) {
        line.innerHTML = `❌ ${esc(f.name)}: ${esc(e.message)}`;
        line.classList.add("err");
      }
    }
    setTimeout(() => render(root, { course }), 800);
  }

  const drop = $("#drop", root);
  $("#fileInput", root).onchange = (e) => handleFiles([...e.target.files]);
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
  drop.addEventListener("drop", (e) => handleFiles([...e.dataTransfer.files]));

  $("#pasteBtn", root).onclick = () => {
    const text = $("#pasteText", root).value.trim();
    if (text.length < 50) return toast("Nội dung quá ngắn (cần ít nhất 50 ký tự).", "error");
    addDoc($("#pasteName", root).value.trim() || `Ghi chú ${new Date().toLocaleString("vi-VN")}`, text);
    toast("Đã lưu tài liệu", "success");
    render(root, { course });
  };

  $$("[data-sel]", root).forEach((cb) =>
    cb.addEventListener("change", () => {
      const ids = $$("[data-sel]", root).filter((x) => x.checked).map((x) => x.dataset.sel);
      state.selected[course.code] = ids;
      save();
      render(root, { course });
    })
  );
  $$("[data-view]", root).forEach((b) =>
    b.addEventListener("click", () => {
      const pv = $(`#pv-${b.dataset.view}`, root);
      if (!pv.textContent) pv.textContent = state.docs.find((d) => d.id === b.dataset.view).text.slice(0, 5000);
      pv.classList.toggle("hidden");
    })
  );
  $$("[data-del]", root).forEach((b) =>
    b.addEventListener("click", () => {
      if (!confirm("Xoá tài liệu này?")) return;
      state.docs = state.docs.filter((d) => d.id !== b.dataset.del);
      state.selected[course.code] = (state.selected[course.code] || []).filter((id) => id !== b.dataset.del);
      save();
      render(root, { course });
    })
  );
}

export default { render };
