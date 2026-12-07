// Tiện ích giao diện dùng chung
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Markdown tối giản, an toàn (escape HTML trước)
export function md(src) {
  let s = esc(src || "");
  const blocks = [];
  s = s.replace(/```[\w-]*\n?([\s\S]*?)```/g, (_, code) => {
    blocks.push(`<pre><code>${code}</code></pre>`);
    return `\u0000${blocks.length - 1}\u0000`;
  });
  s = s
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  const lines = s.split("\n");
  let html = "", list = null;
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  for (const line of lines) {
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      close(); const h = Math.min(6, m[1].length + 2); html += `<h${h}>${m[2]}</h${h}>`;
    } else if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) {
      if (list !== "ul") { close(); html += "<ul>"; list = "ul"; } html += `<li>${m[1]}</li>`;
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      if (list !== "ol") { close(); html += "<ol>"; list = "ol"; } html += `<li>${m[1]}</li>`;
    } else if (!line.trim()) {
      close();
    } else {
      close(); html += `<p>${line}</p>`;
    }
  }
  close();
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => blocks[i]);
}

// Hiển thị công thức LaTeX nếu KaTeX đã tải (cần mạng)
export function renderMath(el) {
  if (window.renderMathInElement && el) {
    window.renderMathInElement(el, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
      ],
      throwOnError: false,
    });
  }
}

export function toast(msg, type = "info") {
  const box = document.getElementById("toasts");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add("hide"), 3500);
  setTimeout(() => el.remove(), 4000);
}

// Bọc một tác vụ AI: hiện trạng thái đang xử lý trên nút
export async function busy(btn, label, fn) {
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> ${esc(label)}`;
  try {
    return await fn();
  } catch (e) {
    toast(e.message, "error");
    throw e;
  } finally {
    btn.disabled = false;
    btn.innerHTML = old;
  }
}

export function download(filename, content, type = "text/plain") {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const fmtDate = (t) => new Date(t).toLocaleDateString("vi-VN");
export const daysUntil = (dateStr) => {
  const d = new Date(dateStr + "T00:00:00");
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((d - today) / 86400000);
};

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const emptyState = (icon, title, text, action = "") =>
  `<div class="empty"><div class="empty-icon">${icon}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;

// Màn hình nhắc chọn môn khi chưa chọn
export function needCourse(root, feature) {
  root.innerHTML = emptyState(
    "🎯",
    "Chọn môn học trước đã",
    `Hãy chọn môn ở ô "Môn đang ôn" phía trên để dùng tính năng ${feature}.`,
    `<a class="btn" href="#/dashboard">Xem danh sách môn</a>`
  );
}

// Màn hình nhắc tải tài liệu khi môn chưa có tài liệu
export function needDocs(root, courseName) {
  root.innerHTML = emptyState(
    "📄",
    "Môn này chưa có tài liệu",
    `Tải slide, giáo trình hoặc đề cương của môn ${courseName} lên để AI tạo nội dung ôn tập.`,
    `<a class="btn primary" href="#/docs">Tải tài liệu lên</a>`
  );
}
