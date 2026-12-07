# 📚 Ôn thi KTHP – UEH (có AI)

Web ôn thi kết thúc học phần cho sinh viên UEH, ngành **Sản xuất thông minh**. Danh sách môn đã được nạp sẵn từ chương trình đào tạo.

## Tính năng

| Tính năng | Mô tả |
|---|---|
| 📂 **Tài liệu** | Tải PDF, Word (.docx), PowerPoint (.pptx), TXT hoặc dán nội dung. Chọn tài liệu nào sẽ được AI dùng. |
| 📝 **Tóm tắt AI** | Tóm tắt theo chương, thuật ngữ chính, công thức (hiển thị LaTeX), mẹo ôn thi, câu hỏi có thể ra thi. Tải về Markdown hoặc in ra PDF. |
| ✅ **Trắc nghiệm AI** | AI ra đề theo số câu, độ khó và loại câu (4 đáp án / Đúng-Sai / tự luận ngắn). Có hai chế độ: **Luyện tập** (biết đúng sai ngay) và **Thi thử** (có đồng hồ đếm ngược). AI chấm câu tự luận, thống kê theo chủ đề. |
| 🔁 **Ngân hàng câu sai** | Câu làm sai được gom lại để ôn riêng, làm đúng thì tự rời khỏi danh sách. |
| 🃏 **Flashcards** | AI tạo thẻ từ tài liệu, từ bản tóm tắt hoặc từ câu làm sai. Thẻ lật 3D, có **lặp lại ngắt quãng** (kiểu Anki), có thể sửa và thêm thẻ. |
| 💬 **Gia sư AI** | Hỏi đáp dựa trên tài liệu của môn. Có chế độ “gợi mở từng bước” để tự tìm ra đáp án. |
| 📅 **Lịch thi** | Nhập ngày thi cho từng môn, xem số ngày còn lại. |
| 💾 **Sao lưu** | Dữ liệu lưu ngay trong trình duyệt (IndexedDB). Xuất/nhập file JSON để chuyển sang máy khác. |

## Cách nhanh nhất: chạy bằng Live Server (không cần cài Node.js)

1. Giải nén, rồi trong VS Code chọn **File → Open Folder…** và mở thư mục `ueh-on-thi-kthp`.
2. Cài tiện ích **Live Server**: bấm biểu tượng Extensions (Ctrl+Shift+X), tìm *Live Server* (tác giả Ritwick Dey), bấm **Install**.
3. Bấm nút **Go Live** ở góc dưới bên phải VS Code. Cách khác: chuột phải vào `public/index.html` → **Open with Live Server**.
4. Web mở ở `http://127.0.0.1:5500`. Vào **Cài đặt**, dán API key Gemini, bấm **Lưu** rồi bấm **Thử kết nối**.

Ở chế độ này, trình duyệt tự đọc file PDF/Word/PowerPoint và tự gọi AI. Máy cần có mạng. API key được lưu trong trình duyệt của bạn, nên cách này chỉ hợp để tự ôn trên máy mình. Nếu muốn đưa web lên mạng cho người khác dùng, hãy chạy bằng server Node như hướng dẫn bên dưới để giữ kín key.

## Cài đặt và chạy bằng server Node

1. Cài **Node.js 18 trở lên**: https://nodejs.org (chọn bản LTS).
2. Giải nén thư mục dự án. Trong VS Code chọn **File → Open Folder…** rồi mở thư mục `ueh-on-thi-kthp`.
3. Mở Terminal (**Terminal → New Terminal**) và cài thư viện:
   ```bash
   npm install
   ```
4. Tạo file cấu hình: sao chép `.env.example` thành `.env`.
   ```bash
   # Windows (PowerShell)
   copy .env.example .env
   # macOS / Linux
   cp .env.example .env
   ```
5. Mở `.env` và điền API key (xem phần dưới). Nếu chưa có key, giữ `AI_PROVIDER=demo` để thử giao diện.
6. Chạy web:
   ```bash
   npm start
   ```
   Mở trình duyệt vào **http://localhost:3000**.

   Cách khác: bấm **F5** trong VS Code (cấu hình có sẵn trong `.vscode/launch.json`) để chạy kèm debug.
   Khi đang sửa code, dùng `npm run dev` để server tự khởi động lại mỗi khi lưu file.

## Lấy API key cho AI

**Cách 1: Google Gemini (có gói miễn phí, hợp với sinh viên)**
1. Vào https://aistudio.google.com/apikey, đăng nhập Gmail rồi bấm *Create API key*.
2. Trong `.env`:
   ```
   AI_PROVIDER=gemini
   GEMINI_API_KEY=key_cua_ban
   GEMINI_MODEL=gemini-3.8-flash
   ```

**Cách 2: Claude (Anthropic)**
1. Vào https://console.anthropic.com, tạo API key (trả phí theo lượng dùng).
2. Trong `.env`:
   ```
   AI_PROVIDER=anthropic
   ANTHROPIC_API_KEY=key_cua_ban
   ANTHROPIC_MODEL=claude-sonnet-5-5
   ```

> ⚠️ Không đưa file `.env` lên GitHub (đã có sẵn trong `.gitignore`). API key chỉ nằm trên server, trình duyệt không thấy key.
> Tên model có thể thay đổi theo thời gian. Nếu báo lỗi “model not found”, hãy xem tên model mới trên trang của nhà cung cấp rồi sửa lại trong `.env`.

## Cấu trúc thư mục

```
ueh-on-thi-kthp/
├── server/
│   ├── index.js        # Server Express + các API /api/...
│   ├── ai.js           # Đọc cấu hình AI từ .env
│   └── extract.js      # Đọc chữ từ PDF / DOCX / PPTX / TXT
├── public/
│   ├── index.html
│   ├── css/style.css
│   └── js/
│       ├── app.js      # Khung trang, điều hướng, chọn môn
│       ├── courses.js  # ⭐ Danh sách môn học (sửa ở đây để thêm môn)
│       ├── store.js    # Lưu dữ liệu bằng IndexedDB
│       ├── api.js      # Tự chọn chế độ: server Node hoặc Live Server
│       ├── shared/     # Prompt, gọi AI, demo – dùng chung cho server và trình duyệt
│       ├── local/      # Đọc PDF/DOCX/PPTX ngay trong trình duyệt (chế độ Live Server)
│       ├── ui.js       # Hàm giao diện dùng chung
│       └── views/      # dashboard, docs, summary, quiz, flashcards, chat, settings
├── .env.example
└── package.json
```

## API của server

| Phương thức | Đường dẫn | Dữ liệu gửi lên | Trả về |
|---|---|---|---|
| GET | `/api/health` | – | nhà cung cấp AI, model |
| POST | `/api/extract` | file (multipart) | `{ name, text, chars }` |
| POST | `/api/summary` | `{ course, text, level }` | JSON tóm tắt |
| POST | `/api/quiz` | `{ course, text, count, difficulty, types }` | `{ questions }` |
| POST | `/api/flashcards` | `{ course, text, count }` | `{ cards }` |
| POST | `/api/grade` | `{ course, question, expected, studentAnswer }` | `{ score, feedback }` |
| POST | `/api/chat` | `{ course, text, messages, mode }` | `{ reply }` |

## Ghi chú

- Prompt cho AI nằm ở `public/js/shared/prompts.js`, dùng chung cho cả hai chế độ chạy.
- Danh sách môn đã bỏ các mục không thi KTHP: phí bảo hiểm, sinh hoạt lớp, GDTC và thực tập tốt nghiệp. Muốn thêm môn, mở `public/js/courses.js` và thêm một dòng `c("MÃ", "Tên môn", số_tín_chỉ, học_kỳ)`.
- PDF scan (dạng ảnh) không đọc được chữ. Hãy dùng bản PDF bôi đen được chữ, hoặc dán nội dung vào ô văn bản.
- Tài liệu quá dài sẽ được cắt theo `MAX_CHARS` trong `.env`. Nên chọn đúng chương cần ôn để AI tập trung hơn.
- AI có thể sai. Hãy đối chiếu với giáo trình và bài giảng của giảng viên.

## Hướng phát triển thêm

- Đăng nhập và lưu dữ liệu lên database (Firebase, Supabase, MongoDB) để học trên nhiều thiết bị.
- Đọc PDF scan bằng OCR (ví dụ tesseract.js).
- Chia sẻ bộ đề và flashcards cho cả lớp.
- Deploy miễn phí lên Render hoặc Railway (cần server Node, không dùng được GitHub Pages vì phải giữ kín API key).
