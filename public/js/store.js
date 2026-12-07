// Lưu toàn bộ dữ liệu học tập trong IndexedDB của trình duyệt (không cần database).
// IndexedDB chứa được tài liệu lớn hơn nhiều so với localStorage.
const DB_NAME = "ueh-on-thi";
const STORE = "kv";
const KEY = "state";

const DEFAULT_STATE = () => ({
  version: 1,
  currentCourse: null,
  track: null,           // "QLSX" | "TKHT" | null
  exams: {},             // { courseCode: "YYYY-MM-DD" }
  docs: [],              // { id, course, name, text, chars, createdAt }
  selected: {},          // { courseCode: [docId] } tài liệu đang dùng cho AI
  summaries: [],         // { id, course, docNames, level, data, createdAt }
  quizzes: [],           // { id, course, title, questions, createdAt }
  attempts: [],          // { id, quizId, course, score, total, percent, date, mode }
  wrongBank: {},         // { courseCode: [question] }
  decks: [],             // { id, course, title, cards: [...] }
  chats: {},             // { courseCode: [{ role, content }] }
});

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}

export const state = DEFAULT_STATE();
const listeners = new Set();

export async function loadState() {
  try {
    const saved = await idb("readonly", (s) => s.get(KEY));
    Object.assign(state, DEFAULT_STATE(), saved || {});
  } catch (e) {
    console.warn("Không mở được IndexedDB, dữ liệu sẽ không được lưu.", e);
  }
}

let saveTimer;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    idb("readwrite", (s) => s.put(JSON.parse(JSON.stringify(state)), KEY)).catch(console.error);
  }, 200);
  listeners.forEach((fn) => fn());
}

export const onChange = (fn) => listeners.add(fn);

export function replaceState(next) {
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, DEFAULT_STATE(), next);
  save();
}

export function resetState() {
  replaceState(DEFAULT_STATE());
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---- Hàm tiện ích truy vấn ----
export const docsOf = (course) => state.docs.filter((d) => d.course === course);

export function activeDocs(course) {
  const all = docsOf(course);
  const sel = state.selected[course];
  const chosen = sel && sel.length ? all.filter((d) => sel.includes(d.id)) : all;
  return chosen;
}

export function contextText(course) {
  return activeDocs(course)
    .map((d) => `### Tài liệu: ${d.name}\n${d.text}`)
    .join("\n\n");
}

export const dueCards = (course) => {
  const now = Date.now();
  return state.decks
    .filter((d) => !course || d.course === course)
    .flatMap((d) => d.cards)
    .filter((c) => (c.due || 0) <= now);
};

export function bestPercent(course) {
  const a = state.attempts.filter((x) => x.course === course);
  return a.length ? Math.max(...a.map((x) => x.percent)) : null;
}
