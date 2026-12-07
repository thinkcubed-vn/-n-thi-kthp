import { state, save, uid, activeDocs, contextText } from "../store.js";
import { api } from "../api.js";
import { esc, $, $$, md, busy, needCourse, needDocs, renderMath, toast, shuffle, emptyState } from "../ui.js";

let study = null;     // phiên học
let editDeckId = null;

const DAY = 86400000;

// Lặp lại ngắt quãng (rút gọn từ thuật toán SM-2 của Anki)
// rating: 0 = Quên, 1 = Khó, 2 = Nhớ, 3 = Dễ
function schedule(card, rating) {
  const c = { ...card };
  c.ease = c.ease || 2.5;
  if (rating === 0) {
    c.reps = 0; c.interval = 0; c.ease = Math.max(1.3, c.ease - 0.2);
    c.due = Date.now() + 60 * 1000;
  } else {
    if (rating === 1) { c.interval = Math.max(1, Math.round((c.interval || 1) * 1.2)); c.ease = Math.max(1.3, c.ease - 0.15); }
    if (rating === 2) c.interval = c.reps === 0 ? 1 : c.reps === 1 ? 3 : Math.round(c.interval * c.ease);
    if (rating === 3) { c.interval = c.reps === 0 ? 3 : Math.round((c.interval || 1) * c.ease * 1.3); c.ease += 0.15; }
    c.reps = (c.reps || 0) + 1;
    c.due = Date.now() + c.interval * DAY;
  }
  return c;
}

const preview = (card, r) => {
  const n = schedule(card, r);
  return r === 0 ? "1 phút" : `${n.interval} ngày`;
};

const newCard = (front, back, hint = "") => ({ id: uid(), front, back, hint, due: 0, interval: 0, ease: 2.5, reps: 0 });

function startStudy(root, course, decks, onlyDue) {
  const now = Date.now();
  const queue = decks.flatMap((d) => d.cards.filter((c) => !onlyDue || (c.due || 0) <= now).map((c) => ({ deckId: d.id, cardId: c.id })));
  if (!queue.length) return toast("Không có thẻ nào cần ôn lúc này 🎉", "success");
  study = { queue: shuffle(queue), idx: 0, flipped: false, stats: [0, 0, 0, 0], course: course.code };
  render(root, { course });
}

function getCard(ref) {
  const deck = state.decks.find((d) => d.id === ref.deckId);
  return deck && { deck, card: deck.cards.find((c) => c.id === ref.cardId) };
}

// ================= Học thẻ =================
function renderStudy(root, course) {
  const s = study;
  if (s.idx >= s.queue.length) {
    const total = s.stats.reduce((a, b) => a + b, 0);
    root.innerHTML = `
      <section class="card center done-box">
        <div class="big-emoji">🎉</div>
        <h1>Hoàn thành phiên ôn!</h1>
        <p>Bạn đã ôn ${total} lượt thẻ: ${s.stats[3]} dễ · ${s.stats[2]} nhớ · ${s.stats[1]} khó · ${s.stats[0]} quên.</p>
        <button class="btn primary" id="backBtn">Về danh sách bộ thẻ</button>
      </section>`;
    $("#backBtn", root).onclick = () => { study = null; render(root, { course }); };
    return;
  }
  const found = getCard(s.queue[s.idx]);
  if (!found?.card) { s.idx++; return renderStudy(root, course); }
  const { deck, card } = found;

  root.innerHTML = `
    <div class="study">
      <div class="row between">
        <span class="muted">${esc(deck.title)} · Thẻ ${s.idx + 1}/${s.queue.length}</span>
        <button class="btn ghost sm" id="quitBtn">Kết thúc</button>
      </div>
      <div class="progress"><span style="width:${(s.idx / s.queue.length) * 100}%"></span></div>
      <div class="flip ${s.flipped ? "flipped" : ""}" id="flip" tabindex="0">
        <div class="flip-inner">
          <div class="face front"><div class="face-label">Câu hỏi</div><div class="face-text">${md(card.front)}</div>
            ${card.hint ? `<div class="hint muted small">Gợi ý: ${esc(card.hint)}</div>` : ""}
            <div class="muted small tap">Bấm thẻ hoặc phím Space để lật</div></div>
          <div class="face back"><div class="face-label">Đáp án</div><div class="face-text">${md(card.back)}</div></div>
        </div>
      </div>
      ${s.flipped ? `
      <div class="ratings">
        <button class="rate r0" data-rate="0">Quên<small>${preview(card, 0)}</small></button>
        <button class="rate r1" data-rate="1">Khó<small>${preview(card, 1)}</small></button>
        <button class="rate r2" data-rate="2">Nhớ<small>${preview(card, 2)}</small></button>
        <button class="rate r3" data-rate="3">Dễ<small>${preview(card, 3)}</small></button>
      </div>
      <p class="muted small center">Phím tắt: 1 Quên · 2 Khó · 3 Nhớ · 4 Dễ</p>` : `<button class="btn primary full" id="showBtn">Lật thẻ</button>`}
    </div>`;

  renderMath($("#flip", root));
  const flip = () => { s.flipped = true; renderStudy(root, course); };
  const rate = (r) => {
    const i = deck.cards.findIndex((c) => c.id === card.id);
    deck.cards[i] = schedule(card, r);
    s.stats[r]++;
    if (r === 0) s.queue.push(s.queue[s.idx]); // quên thì gặp lại cuối phiên
    s.idx++; s.flipped = false;
    save();
    renderStudy(root, course);
  };
  $("#flip", root).onclick = () => !s.flipped && flip();
  const show = $("#showBtn", root);
  if (show) show.onclick = flip;
  $$("[data-rate]", root).forEach((b) => b.onclick = () => rate(Number(b.dataset.rate)));
  $("#quitBtn", root).onclick = () => { s.idx = s.queue.length; renderStudy(root, course); };
  document.onkeydown = (ev) => {
    if (!study || !location.hash.startsWith("#/flashcards") || ev.target.tagName === "INPUT" || ev.target.tagName === "TEXTAREA") return;
    if (ev.code === "Space") { ev.preventDefault(); if (!s.flipped) flip(); }
    if (s.flipped && ["1", "2", "3", "4"].includes(ev.key)) rate(Number(ev.key) - 1);
  };
}

// ================= Xem / sửa bộ thẻ =================
function renderEdit(root, course, deck) {
  root.innerHTML = `
    <div class="row between wrap"><h1>🃏 ${esc(deck.title)}</h1><button class="btn" id="backBtn">← Quay lại</button></div>
    <section class="card">
      <h2>Thêm thẻ</h2>
      <div class="grid-2">
        <textarea id="newFront" rows="3" placeholder="Mặt trước (câu hỏi / thuật ngữ)"></textarea>
        <textarea id="newBack" rows="3" placeholder="Mặt sau (đáp án / định nghĩa)"></textarea>
      </div>
      <button class="btn primary" id="addBtn">Thêm thẻ</button>
    </section>
    <section class="card">
      <h2>${deck.cards.length} thẻ</h2>
      <div class="card-table">
        ${deck.cards.map((c) => `
          <div class="card-row">
            <div contenteditable="true" data-f="${c.id}">${esc(c.front)}</div>
            <div contenteditable="true" data-b="${c.id}">${esc(c.back)}</div>
            <button class="btn ghost sm danger" data-rm="${c.id}">✕</button>
          </div>`).join("")}
      </div>
      <p class="muted small">Bấm vào chữ để sửa trực tiếp, tự lưu khi rời ô.</p>
    </section>`;

  $("#backBtn", root).onclick = () => { editDeckId = null; render(root, { course }); };
  $("#addBtn", root).onclick = () => {
    const f = $("#newFront", root).value.trim(), b = $("#newBack", root).value.trim();
    if (!f || !b) return toast("Nhập đủ hai mặt thẻ", "error");
    deck.cards.push(newCard(f, b)); save(); renderEdit(root, course, deck);
  };
  $$("[data-f]", root).forEach((el) => el.onblur = () => { deck.cards.find((c) => c.id === el.dataset.f).front = el.innerText.trim(); save(); });
  $$("[data-b]", root).forEach((el) => el.onblur = () => { deck.cards.find((c) => c.id === el.dataset.b).back = el.innerText.trim(); save(); });
  $$("[data-rm]", root).forEach((b) => b.onclick = () => { deck.cards = deck.cards.filter((c) => c.id !== b.dataset.rm); save(); renderEdit(root, course, deck); });
}

// ================= Danh sách bộ thẻ =================
function renderHome(root, course) {
  const decks = state.decks.filter((d) => d.course === course.code);
  const now = Date.now();
  const dueAll = decks.reduce((n, d) => n + d.cards.filter((c) => (c.due || 0) <= now).length, 0);

  root.innerHTML = `
    <h1>🃏 Flashcards · ${esc(course.name)}</h1>
    <div class="grid-2">
      <section class="card">
        <h2>Tạo bộ thẻ bằng AI</h2>
        ${activeDocs(course.code).length ? `
          <label>Số thẻ <input type="number" id="count" min="5" max="60" value="20" /></label>
          <button class="btn primary" id="genBtn">✨ Tạo flashcards từ tài liệu</button>` :
          `<p class="muted">Cần <a href="#/docs">tải tài liệu</a> để AI tạo thẻ.</p>`}
        <hr />
        <h3>Hoặc tạo bộ thẻ trống</h3>
        <div class="row gap"><input id="deckName" placeholder="Tên bộ thẻ" /><button class="btn" id="emptyBtn">Tạo</button></div>
      </section>
      <section class="card center">
        <div class="big-num">${dueAll}</div>
        <p>thẻ cần ôn hôm nay</p>
        <button class="btn primary" id="studyAll" ${dueAll ? "" : "disabled"}>Ôn tất cả thẻ đến hạn</button>
        <p class="muted small">Hệ thống lặp lại ngắt quãng: thẻ dễ gặp lại sau nhiều ngày, thẻ khó gặp lại sớm hơn.</p>
      </section>
    </div>
    <section class="card">
      <h2>Bộ thẻ (${decks.length})</h2>
      ${decks.length ? `<div class="deck-grid">${decks.map((d) => {
        const due = d.cards.filter((c) => (c.due || 0) <= now).length;
        const learned = d.cards.filter((c) => c.reps > 0).length;
        return `<div class="deck">
          <strong>${esc(d.title)}</strong>
          <span class="muted small">${d.cards.length} thẻ · đã học ${learned} · <b>${due} đến hạn</b></span>
          <div class="bar"><span style="width:${d.cards.length ? (learned / d.cards.length) * 100 : 0}%"></span></div>
          <div class="row gap wrap">
            <button class="btn sm primary" data-due="${d.id}" ${due ? "" : "disabled"}>Ôn (${due})</button>
            <button class="btn sm" data-all="${d.id}">Học tất cả</button>
            <button class="btn sm ghost" data-edit="${d.id}">Xem / sửa</button>
            <button class="btn sm ghost danger" data-del="${d.id}">Xoá</button>
          </div></div>`;
      }).join("")}</div>` : emptyState("🗂️", "Chưa có bộ thẻ", "Tạo bằng AI, từ bản tóm tắt hoặc từ câu làm sai.")}
    </section>`;

  const gen = $("#genBtn", root);
  if (gen) gen.onclick = (e) => busy(e.currentTarget, "AI đang tạo thẻ…", async () => {
    const count = Number($("#count", root).value) || 20;
    const { cards } = await api.flashcards({ course: course.name, text: contextText(course.code), count });
    if (!cards.length) throw new Error("AI chưa tạo được thẻ, thử lại nhé.");
    const n = decks.length + 1;
    state.decks.push({ id: uid(), course: course.code, title: `Bộ thẻ ${n} (AI)`, createdAt: Date.now(), cards: cards.map((c) => newCard(c.front, c.back, c.hint)) });
    save(); toast(`Đã tạo ${cards.length} thẻ`, "success"); render(root, { course });
  });
  $("#emptyBtn", root).onclick = () => {
    const name = $("#deckName", root).value.trim() || "Bộ thẻ của tôi";
    const d = { id: uid(), course: course.code, title: name, cards: [], createdAt: Date.now() };
    state.decks.push(d); save(); editDeckId = d.id; render(root, { course });
  };
  $("#studyAll", root).onclick = () => startStudy(root, course, decks, true);
  const byId = (id) => state.decks.find((d) => d.id === id);
  $$("[data-due]", root).forEach((b) => b.onclick = () => startStudy(root, course, [byId(b.dataset.due)], true));
  $$("[data-all]", root).forEach((b) => b.onclick = () => startStudy(root, course, [byId(b.dataset.all)], false));
  $$("[data-edit]", root).forEach((b) => b.onclick = () => { editDeckId = b.dataset.edit; render(root, { course }); });
  $$("[data-del]", root).forEach((b) => b.onclick = () => {
    if (!confirm("Xoá bộ thẻ này?")) return;
    state.decks = state.decks.filter((d) => d.id !== b.dataset.del); save(); render(root, { course });
  });
}

function render(root, { course }) {
  if (!course) return needCourse(root, "Flashcards");
  if (study && study.course !== course.code) study = null;
  if (study) return renderStudy(root, course);
  document.onkeydown = null;
  const deck = editDeckId && state.decks.find((d) => d.id === editDeckId && d.course === course.code);
  if (deck) return renderEdit(root, course, deck);
  if (!activeDocs(course.code).length && !state.decks.some((d) => d.course === course.code)) return needDocs(root, course.name);
  renderHome(root, course);
}

export default { render };
