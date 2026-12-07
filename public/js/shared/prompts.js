// Các prompt cho AI. Tất cả đều yêu cầu bám sát tài liệu sinh viên tải lên.
export const BASE = `Bạn là trợ giảng đại học tại Đại học Kinh tế TP.HCM (UEH), chuyên giúp sinh viên ôn thi kết thúc học phần (KTHP).
Luôn viết bằng tiếng Việt chuẩn, rõ ràng. Chỉ dựa vào TÀI LIỆU được cung cấp; không bịa thông tin ngoài tài liệu.
Công thức toán viết bằng LaTeX đặt trong $...$ (ví dụ $F = ma$).`;

const doc = (course, text) =>
  `Môn học: ${course || "(không rõ)"}\n\n<tai_lieu>\n${text}\n</tai_lieu>`;

export const summary = ({ course, text, level }) => ({
  system: BASE,
  json: true,
  maxTokens: 8000,
  messages: [
    {
      role: "user",
      content: `${doc(course, text)}

Hãy tóm tắt tài liệu trên để ôn thi KTHP, mức độ chi tiết: ${level || "vừa"}.
Trả về DUY NHẤT một JSON theo đúng cấu trúc:
{
  "title": "tiêu đề ngắn",
  "overview": "2-4 câu tổng quan",
  "sections": [{ "heading": "tên chương/chủ đề", "points": ["ý chính", "..."] }],
  "keyTerms": [{ "term": "thuật ngữ", "definition": "định nghĩa ngắn" }],
  "formulas": [{ "name": "tên công thức", "expression": "LaTeX", "note": "ý nghĩa ký hiệu / khi nào dùng" }],
  "examTips": ["mẹo ôn thi / lỗi hay gặp"],
  "likelyQuestions": ["câu hỏi có khả năng ra thi"]
}
Nếu tài liệu không có công thức thì để "formulas": [].`,
    },
  ],
});

export const quiz = ({ course, text, count, difficulty, types }) => {
  const t = (types && types.length ? types : ["mcq"]).join(", ");
  return {
    system: BASE,
    json: true,
    maxTokens: 12000,
    messages: [
      {
        role: "user",
        content: `${doc(course, text)}

Tạo ${count} câu hỏi ôn thi KTHP từ tài liệu trên.
- Độ khó: ${difficulty} (de = nhớ/hiểu, vua = vận dụng, kho = phân tích/tính toán nhiều bước, tron = trộn đều).
- Loại câu được phép: ${t}. "mcq" = trắc nghiệm 4 đáp án; "tf" = Đúng/Sai; "short" = tự luận ngắn.
- Phủ đều các chủ đề, không trùng ý. Đáp án nhiễu phải hợp lý, không lộ đáp án.
Trả về DUY NHẤT JSON:
{
  "questions": [
    {
      "type": "mcq" | "tf" | "short",
      "question": "nội dung câu hỏi",
      "options": ["A", "B", "C", "D"],        // mcq: 4 lựa chọn; tf: ["Đúng","Sai"]; short: []
      "answer": 0,                             // mcq/tf: chỉ số đáp án đúng (bắt đầu từ 0); short: đáp án mẫu dạng chuỗi
      "explanation": "giải thích vì sao đúng, trích ý từ tài liệu",
      "topic": "chủ đề",
      "difficulty": "de" | "vua" | "kho"
    }
  ]
}`,
      },
    ],
  };
};

export const flashcards = ({ course, text, count }) => ({
  system: BASE,
  json: true,
  maxTokens: 8000,
  messages: [
    {
      role: "user",
      content: `${doc(course, text)}

Tạo ${count} flashcard để ghi nhớ kiến thức quan trọng nhất (định nghĩa, khái niệm, công thức, so sánh, quy trình).
Mặt trước ngắn gọn (câu hỏi hoặc thuật ngữ); mặt sau trả lời đủ ý nhưng súc tích (tối đa ~50 từ).
Trả về DUY NHẤT JSON: { "cards": [ { "front": "...", "back": "...", "hint": "gợi ý ngắn (có thể rỗng)" } ] }`,
    },
  ],
});

export const grade = ({ course, question, expected, studentAnswer }) => ({
  system: BASE,
  json: true,
  maxTokens: 1500,
  messages: [
    {
      role: "user",
      content: `Môn: ${course}
Câu hỏi: ${question}
Đáp án mẫu: ${expected}
Bài làm của sinh viên: ${studentAnswer || "(bỏ trống)"}

Chấm bài như giảng viên, công bằng, chấp nhận cách diễn đạt khác nếu đúng ý.
Trả về DUY NHẤT JSON: { "score": số từ 0 đến 10, "feedback": "nhận xét ngắn: đúng gì, thiếu gì", "missing": ["ý còn thiếu"] }`,
    },
  ],
});

export const chat = ({ course, text, messages, mode }) => ({
  system: `${BASE}
${mode === "socratic"
    ? "Dạy theo kiểu gợi mở (Socratic): không đưa đáp án ngay, đặt câu hỏi gợi ý từng bước để sinh viên tự tìm ra."
    : "Giải thích dễ hiểu, có ví dụ minh hoạ; nếu câu hỏi nằm ngoài tài liệu thì nói rõ điều đó."}
Trả lời bằng Markdown ngắn gọn.

${text ? doc(course, text) : `Môn học: ${course}. (Sinh viên chưa chọn tài liệu, hãy trả lời theo kiến thức chung và nói rõ điều đó.)`}`,
  json: false,
  maxTokens: 3000,
  messages: messages.slice(-12),
});

