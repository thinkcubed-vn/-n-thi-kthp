import { state, save, replaceState, resetState } from "../store.js";
import { TRACKS } from "../courses.js";
import { api, getAiConfig, setAiConfig } from "../api.js";
import { DEFAULT_MODELS } from "../shared/llm.js";
import { esc, $, toast, download } from "../ui.js";
import { setCourse, refreshAiStatus } from "../app.js";

function render(root) {
  root.innerHTML = `
    <h1>⚙️ Cài đặt</h1>
    <section class="card">
      <h2>Chuyên ngành (môn tự chọn học kỳ 5–7)</h2>
      <p class="muted small">Chương trình cho chọn 1 trong 2 nhóm 18 tín chỉ. Chọn nhóm của bạn để ẩn các môn của nhóm còn lại.</p>
      <div class="row gap wrap">
        <label class="check"><input type="radio" name="track" value="" ${!state.track ? "checked" : ""}/> Chưa chọn (hiện cả hai)</label>
        ${Object.entries(TRACKS).map(([k, v]) => `<label class="check"><input type="radio" name="track" value="${k}" ${state.track === k ? "checked" : ""}/> ${esc(v)}</label>`).join("")}
      </div>
    </section>

    <section class="card">
      <h2>Trạng thái AI</h2>
      <div id="aiInfo" class="muted">Đang kiểm tra…</div>
      <div id="aiConfig"></div>
    </section>

    <section class="card">
      <h2>Sao lưu dữ liệu</h2>
      <p class="muted small">Dữ liệu (tài liệu, đề, flashcards, lịch sử) chỉ lưu trong trình duyệt này. Hãy sao lưu để chuyển sang máy khác.</p>
      <div class="row gap wrap">
        <button class="btn" id="exportBtn">⬇️ Xuất file sao lưu</button>
        <label class="btn">⬆️ Nhập file sao lưu<input type="file" id="importInput" accept=".json" hidden /></label>
        <button class="btn ghost danger" id="resetBtn">Xoá toàn bộ dữ liệu</button>
      </div>
    </section>`;

  root.querySelectorAll("input[name=track]").forEach((r) =>
    r.addEventListener("change", () => {
      state.track = r.value || null;
      save();
      setCourse(state.currentCourse);
      toast("Đã lưu chuyên ngành", "success");
    })
  );

  api.health()
    .then((h) => {
      $("#aiInfo", root).innerHTML = (h.mode === "local" ? "🌐 Đang chạy bằng <b>Live Server</b>. " : "🖥️ Đang chạy bằng <b>server Node</b>. ") +
        (h.demo ? "AI ở chế độ DEMO (chưa có API key)."
          : `AI: <b>${esc(h.provider)}</b> · model <code>${esc(h.model)}</code>.`);
      if (h.mode === "local") renderAiForm(root);
      else $("#aiConfig", root).innerHTML = `<p class="muted small">Đổi nhà cung cấp AI / API key trong file <code>.env</code>, rồi khởi động lại server.</p>`;
    })
    .catch(() => { $("#aiInfo", root).textContent = "⚠️ Không kiểm tra được AI."; });

  $("#exportBtn", root).onclick = () =>
    download(`on-thi-kthp-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state), "application/json");

  $("#importInput", root).onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.docs)) throw new Error();
      if (!confirm("Nhập file sẽ thay thế dữ liệu hiện tại. Tiếp tục?")) return;
      replaceState(data);
      setCourse(state.currentCourse);
      toast("Đã nhập dữ liệu", "success");
    } catch {
      toast("File sao lưu không hợp lệ", "error");
    }
  };

  $("#resetBtn", root).onclick = () => {
    if (!confirm("Xoá TOÀN BỘ tài liệu, đề, flashcards, lịch sử? Không thể hoàn tác.")) return;
    resetState();
    setCourse(null);
    toast("Đã xoá dữ liệu");
  };
}

function renderAiForm(root) {
  const cfg = getAiConfig();
  const box = $("#aiConfig", root);
  box.innerHTML = `
    <div class="form-row">
      <label style="min-width:240px">Nhà cung cấp
        <select id="aiProvider">
          <option value="gemini" ${cfg.provider === "gemini" ? "selected" : ""}>Google Gemini (có gói miễn phí)</option>
          <option value="anthropic" ${cfg.provider === "anthropic" ? "selected" : ""}>Claude (Anthropic)</option>
        </select>
      </label>
      <label style="flex:1;min-width:260px">API key
        <input type="password" id="aiKey" value="${esc(cfg.apiKey)}" placeholder="Dán API key vào đây" autocomplete="off" />
      </label>
      <label>Model (để trống = mặc định)
        <input id="aiModel" value="${esc(cfg.model)}" placeholder="${esc(DEFAULT_MODELS[cfg.provider])}" />
      </label>
    </div>
    <div class="row gap wrap">
      <button class="btn primary" id="aiSave">Lưu</button>
      <button class="btn" id="aiTest">Thử kết nối</button>
      <a class="small" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Lấy key Gemini miễn phí ↗</a>
    </div>
    <p class="muted small">Key chỉ lưu trong trình duyệt trên máy này, không nằm trong file sao lưu. Đừng dùng cách này nếu đưa web lên mạng cho người khác dùng — khi đó hãy chạy bằng <code>npm start</code> và để key trong file <code>.env</code>.</p>`;

  const read = () => ({ provider: $("#aiProvider", root).value, apiKey: $("#aiKey", root).value.trim(), model: $("#aiModel", root).value.trim() });
  $("#aiProvider", root).onchange = () => { $("#aiModel", root).placeholder = DEFAULT_MODELS[$("#aiProvider", root).value]; };
  $("#aiSave", root).onclick = () => {
    setAiConfig(read());
    toast("Đã lưu cấu hình AI", "success");
    refreshAiStatus();
    render(root);
  };
  $("#aiTest", root).onclick = async (e) => {
    setAiConfig(read());
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      const { reply } = await api.chat({ course: "Kiểm tra", text: "", messages: [{ role: "user", content: "Trả lời đúng một từ: OK" }] });
      toast(`Kết nối thành công: ${reply.slice(0, 60)}`, "success");
      refreshAiStatus();
    } catch (err) {
      toast(`Lỗi: ${err.message}`, "error");
    } finally {
      btn.disabled = false;
    }
  };
}

export default { render };
