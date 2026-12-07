import { state, loadState, save } from "./store.js";
import { COURSES, SEMESTER_NAMES, TRACKS, findCourse } from "./courses.js";
import { api } from "./api.js";
import { $, $$, esc, daysUntil } from "./ui.js";

import dashboard from "./views/dashboard.js";
import docs from "./views/docs.js";
import summary from "./views/summary.js";
import quiz from "./views/quiz.js";
import flashcards from "./views/flashcards.js";
import chat from "./views/chat.js";
import settings from "./views/settings.js";

const ROUTES = { dashboard, docs, summary, quiz, flashcards, chat, settings };

export function visibleCourses() {
  return COURSES.filter((c) => !c.group || !state.track || c.group === state.track);
}

function renderCourseSelect() {
  const sel = $("#courseSelect");
  const bySem = {};
  visibleCourses().forEach((c) => (bySem[c.sem] ??= []).push(c));
  sel.innerHTML =
    `<option value="">— Chọn môn học —</option>` +
    Object.keys(bySem)
      .map(
        (s) =>
          `<optgroup label="${esc(SEMESTER_NAMES[s])}">` +
          bySem[s]
            .map((c) => `<option value="${c.code}">${esc(c.name)}${c.group ? ` · ${TRACKS[c.group]}` : ""}</option>`)
            .join("") +
          `</optgroup>`
      )
      .join("");
  sel.value = state.currentCourse || "";
  renderExamChip();
}

function renderExamChip() {
  const chip = $("#examChip");
  const date = state.exams[state.currentCourse];
  if (!date) return (chip.innerHTML = "");
  const d = daysUntil(date);
  chip.className = "exam-chip " + (d <= 3 ? "urgent" : d <= 10 ? "soon" : "");
  chip.textContent = d > 0 ? `⏳ Còn ${d} ngày đến ngày thi` : d === 0 ? "🔥 Thi hôm nay!" : "Đã qua ngày thi";
}

export function setCourse(code) {
  state.currentCourse = code;
  save();
  renderCourseSelect();
}

export function navigate(route) {
  location.hash = `#/${route}`;
}

function currentRoute() {
  const r = location.hash.replace(/^#\//, "").split("?")[0];
  return ROUTES[r] ? r : "dashboard";
}

export function refreshAiStatus() {
  checkAi();
}

export function render() {
  const route = currentRoute();
  $$(".nav a").forEach((a) => a.classList.toggle("active", a.dataset.route === route));
  const root = $("#view");
  root.innerHTML = "";
  root.scrollTop = 0;
  ROUTES[route].render(root, { course: findCourse(state.currentCourse) });
  $("#sidebar").classList.remove("open");
}

async function checkAi() {
  const box = $("#aiStatus");
  try {
    const h = await api.health();
    const where = h.mode === "local" ? "Live Server" : "Server Node";
    box.className = "ai-status " + (h.demo ? "demo" : "ok");
    box.innerHTML = h.demo
      ? `🧪 Chế độ DEMO · ${where}<br><small>${h.mode === "local"
          ? `Nhập API key trong <a href="#/settings" style="color:#fff">Cài đặt</a> để dùng AI thật`
          : "Thêm API key vào .env để dùng AI thật"}</small>`
      : `🤖 AI: ${esc(h.provider)} · ${where}<br><small>${esc(h.model)}</small>`;
  } catch {
    box.className = "ai-status err";
    box.innerHTML = `⚠️ Không kết nối được server<br><small>Chạy <code>npm start</code> rồi mở http://localhost:3000</small>`;
  }
}

async function init() {
  await loadState();
  renderCourseSelect();
  $("#courseSelect").addEventListener("change", (e) => {
    setCourse(e.target.value || null);
    render();
  });
  $("#menuBtn").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  window.addEventListener("hashchange", render);
  render();
  checkAi();
}

init();
