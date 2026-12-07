import { state, save, activeDocs, contextText } from "../store.js";
import { api } from "../api.js";
import { esc, $, $$, md, needCourse, renderMath, toast } from "../ui.js";

let mode = "explain";
let sending = false;

const SUGGESTIONS = [
  "Giải thích lại khái niệm quan trọng nhất của môn này thật dễ hiểu",
  "Lập kế hoạch ôn thi 7 ngày cho môn này",
  "So sánh các khái niệm dễ nhầm lẫn trong tài liệu",
  "Cho mình 3 bài tập tự luận kèm lời giải",
  "Những phần nào thường hay ra thi nhất?",
];

function render(root, { course }) {
  if (!course) return needCourse(root, "Gia sư AI");
  const msgs = (state.chats[course.code] ||= []);
  const nDocs = activeDocs(course.code).length;

  root.innerHTML = `
    <div class="chat-wrap">
      <div class="row between wrap">
        <h1>💬 Gia sư AI · ${esc(course.name)}</h1>
        <div class="row gap wrap">
          <select id="mode">
            <option value="explain" ${mode === "explain" ? "selected" : ""}>Giải thích chi tiết</option>
            <option value="socratic" ${mode === "socratic" ? "selected" : ""}>Gợi mở từng bước (tự tìm đáp án)</option>
          </select>
          <button class="btn ghost sm" id="clearBtn">Xoá hội thoại</button>
        </div>
      </div>
      <p class="muted small">${nDocs ? `AI trả lời dựa trên ${nDocs} tài liệu của môn.` : `Môn chưa có tài liệu – AI sẽ trả lời theo kiến thức chung. <a href="#/docs">Tải tài liệu</a> để chính xác hơn.`}</p>

      <div class="chat" id="chat">
        ${msgs.length ? msgs.map((m) => `<div class="msg ${m.role}"><div class="bubble">${m.role === "user" ? esc(m.content) : md(m.content)}</div></div>`).join("")
          : `<div class="suggest"><p>Gợi ý câu hỏi:</p>${SUGGESTIONS.map((s) => `<button class="chip" data-s="${esc(s)}">${esc(s)}</button>`).join("")}</div>`}
        ${sending ? `<div class="msg assistant"><div class="bubble"><span class="typing"><i></i><i></i><i></i></span></div></div>` : ""}
      </div>

      <form class="chat-input" id="form">
        <textarea id="input" rows="2" placeholder="Hỏi bất cứ điều gì về môn học… (Enter để gửi, Shift+Enter xuống dòng)"></textarea>
        <button class="btn primary" ${sending ? "disabled" : ""}>Gửi</button>
      </form>
    </div>`;

  const chat = $("#chat", root);
  renderMath(chat);
  chat.scrollTop = chat.scrollHeight;

  async function send(text) {
    if (!text.trim() || sending) return;
    msgs.push({ role: "user", content: text.trim() });
    sending = true; save(); render(root, { course });
    try {
      const { reply } = await api.chat({ course: course.name, text: contextText(course.code), messages: msgs, mode });
      msgs.push({ role: "assistant", content: reply });
    } catch (e) {
      toast(e.message, "error");
      msgs.pop();
    } finally {
      sending = false; save();
      if (location.hash.startsWith("#/chat")) render(root, { course });
    }
  }

  const input = $("#input", root);
  input.focus();
  $("#form", root).onsubmit = (e) => { e.preventDefault(); send(input.value); };
  input.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value); } };
  $("#mode", root).onchange = (e) => { mode = e.target.value; };
  $("#clearBtn", root).onclick = () => { if (confirm("Xoá toàn bộ hội thoại của môn này?")) { state.chats[course.code] = []; save(); render(root, { course }); } };
  $$("[data-s]", root).forEach((b) => b.onclick = () => send(b.dataset.s));
}

export default { render };
