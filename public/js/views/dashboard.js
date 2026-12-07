import { state, save, docsOf, dueCards, bestPercent } from "../store.js";
import { SEMESTER_NAMES, TRACKS, findCourse } from "../courses.js";
import { esc, $, $$, daysUntil, fmtDate } from "../ui.js";
import { visibleCourses, setCourse, navigate } from "../app.js";

let semFilter = "all";
let onlyWithDocs = false;

function render(root) {
  const attempts = state.attempts;
  const avg = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.percent, 0) / attempts.length) : null;
  const upcoming = Object.entries(state.exams)
    .filter(([, d]) => daysUntil(d) >= 0)
    .sort((a, b) => a[1].localeCompare(b[1]));

  let courses = visibleCourses();
  if (semFilter !== "all") courses = courses.filter((c) => String(c.sem) === semFilter);
  if (onlyWithDocs) courses = courses.filter((c) => docsOf(c.code).length);

  root.innerHTML = `
    <section class="hero">
      <div>
        <h1>Chào bạn 👋</h1>
        <p>Tải tài liệu môn học lên, AI sẽ tóm tắt, ra đề trắc nghiệm và tạo flashcards để bạn ôn thi kết thúc học phần.</p>
      </div>
      <div class="hero-steps">
        <span>1. Chọn môn</span><span>2. Tải tài liệu</span><span>3. Tóm tắt · Làm đề · Flashcards</span>
      </div>
    </section>

    <section class="stats">
      <div class="stat"><div class="stat-num">${state.docs.length}</div><div class="stat-label">Tài liệu</div></div>
      <div class="stat"><div class="stat-num">${attempts.length}</div><div class="stat-label">Lượt làm đề</div></div>
      <div class="stat"><div class="stat-num">${avg ?? "–"}${avg != null ? "%" : ""}</div><div class="stat-label">Điểm TB trắc nghiệm</div></div>
      <div class="stat"><div class="stat-num">${dueCards().length}</div><div class="stat-label">Flashcard cần ôn hôm nay</div></div>
    </section>

    ${upcoming.length ? `
    <section class="card">
      <h2>📅 Lịch thi sắp tới</h2>
      <div class="exam-list">
        ${upcoming.map(([code, d]) => {
          const n = daysUntil(d);
          const c = findCourse(code);
          return `<button class="exam-item ${n <= 3 ? "urgent" : n <= 10 ? "soon" : ""}" data-open="${code}">
            <strong>${esc(c?.name || code)}</strong>
            <span>${fmtDate(d + "T00:00:00")} · ${n === 0 ? "Hôm nay" : `còn ${n} ngày`}</span>
          </button>`;
        }).join("")}
      </div>
    </section>` : ""}

    <section class="card">
      <div class="row between wrap">
        <h2>📚 Môn học trong chương trình</h2>
        <div class="row gap wrap">
          <select id="semFilter">
            <option value="all">Tất cả học kỳ</option>
            ${Object.entries(SEMESTER_NAMES).map(([k, v]) => `<option value="${k}" ${semFilter === k ? "selected" : ""}>${v}</option>`).join("")}
          </select>
          <label class="check"><input type="checkbox" id="onlyDocs" ${onlyWithDocs ? "checked" : ""}/> Chỉ môn đã có tài liệu</label>
        </div>
      </div>
      ${!state.track ? `<p class="muted small">Mẹo: chọn chuyên ngành (Quản lý sản xuất / Thiết kế hệ thống) trong <a href="#/settings">Cài đặt</a> để ẩn môn tự chọn không học.</p>` : ""}
      <div class="course-grid">
        ${courses.map((c) => {
          const nDocs = docsOf(c.code).length;
          const best = bestPercent(c.code);
          const due = dueCards(c.code).length;
          return `<article class="course ${state.currentCourse === c.code ? "current" : ""}">
            <div class="course-top">
              <span class="tag">${esc(SEMESTER_NAMES[c.sem])}</span>
              ${c.group ? `<span class="tag alt">${esc(TRACKS[c.group])}</span>` : ""}
              ${c.practice ? `<span class="tag muted-tag">Thực hành</span>` : ""}
            </div>
            <h3>${esc(c.name)}</h3>
            <div class="muted small">${c.code} · ${c.credits} tín chỉ${c.prereq ? ` · Học trước: ${c.prereq.join(", ")}` : ""}</div>
            <div class="course-meta">
              <span title="Tài liệu">📄 ${nDocs}</span>
              <span title="Điểm cao nhất">🏆 ${best != null ? best + "%" : "–"}</span>
              <span title="Flashcard đến hạn">🃏 ${due}</span>
            </div>
            <label class="exam-input">Ngày thi
              <input type="date" data-exam="${c.code}" value="${state.exams[c.code] || ""}" />
            </label>
            <button class="btn ${nDocs ? "" : "primary"} full" data-open="${c.code}">${nDocs ? "Ôn môn này" : "Bắt đầu ôn"}</button>
          </article>`;
        }).join("") || `<p class="muted">Không có môn phù hợp bộ lọc.</p>`}
      </div>
    </section>`;

  $("#semFilter", root).onchange = (e) => { semFilter = e.target.value; render(root); };
  $("#onlyDocs", root).onchange = (e) => { onlyWithDocs = e.target.checked; render(root); };
  $$("[data-open]", root).forEach((b) =>
    b.addEventListener("click", () => {
      setCourse(b.dataset.open);
      navigate(docsOf(b.dataset.open).length ? "summary" : "docs");
    })
  );
  $$("[data-exam]", root).forEach((inp) =>
    inp.addEventListener("change", () => {
      if (inp.value) state.exams[inp.dataset.exam] = inp.value;
      else delete state.exams[inp.dataset.exam];
      save();
      setCourse(state.currentCourse);
      render(root);
    })
  );
}

export default { render };
