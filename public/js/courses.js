// Chương trình đào tạo ngành Sản xuất thông minh – UEH (lấy từ file chương trình bạn cung cấp).
// Đã bỏ các mục không thi KTHP: phí bảo hiểm, sinh hoạt lớp, GDTC, thực tập tốt nghiệp.
// sem: 0 = chưa phân học kỳ. type: BB = bắt buộc, TC = tự chọn. group: chuyên ngành tự chọn.
// Muốn thêm môn khác, chỉ cần thêm một dòng vào mảng COURSES.

export const SEMESTER_NAMES = {
  0: "Chưa phân học kỳ", 1: "Học kỳ 1", 2: "Học kỳ 2", 3: "Học kỳ 3",
  4: "Học kỳ 4", 5: "Học kỳ 5", 6: "Học kỳ 6", 7: "Học kỳ 7",
};

export const TRACKS = {
  QLSX: "Quản lý sản xuất",
  TKHT: "Thiết kế hệ thống",
};

const c = (code, name, credits, sem, extra = {}) => ({ code, name, credits, sem, type: "BB", ...extra });

export const COURSES = [
  // Chưa phân học kỳ
  c("BUS503264", "Nhập môn tâm lý học", 2, 0),
  c("ENG513154", "Tiếng Anh tổng quát", 4, 0),
  c("ENG513199", "Tiếng Anh lĩnh vực Công nghệ, truyền thông và thiết kế (HP1)", 3, 0, { prereq: ["ENG513154"] }),
  c("INT547022", "Trí tuệ nhân tạo", 3, 0),
  c("INT547099", "Xác suất thống kê dành cho kỹ sư", 3, 0),
  // Học kỳ 1
  c("BUS503095", "Kỹ năng mềm", 2, 1),
  c("INT547001", "Vật lý 1", 3, 1),
  c("INT547007", "Khoa học máy tính 1", 3, 1),
  c("INT547008", "Kỹ thuật điện - điện tử", 3, 1),
  c("INT547009", "Vẽ kỹ thuật", 3, 1),
  c("INT547120", "Toán nền tảng cho kỹ thuật 1", 3, 1),
  c("INT547195", "Nhập môn sản xuất thông minh", 3, 1),
  c("LAW511135", "Luật Khoa học công nghệ và Sở hữu trí tuệ", 1, 1),
  c("TEC550059", "Tư duy thiết kế", 2, 1),
  // Học kỳ 2
  c("INT547002", "Vật lý 2", 3, 2),
  c("INT547003", "Thí nghiệm vật lý", 1, 2, { practice: true }),
  c("INT547004", "Toán dành cho kỹ sư", 3, 2),
  c("INT547010", "Cơ kỹ thuật 1", 3, 2),
  c("INT547016", "Kỹ thuật chế tạo", 3, 2),
  c("INT547121", "Toán nền tảng cho kỹ thuật 2", 3, 2),
  c("INT547122", "Xác suất thống kê cho kỹ thuật", 3, 2),
  c("INT547128", "Nền tảng trí tuệ nhân tạo và ứng dụng", 3, 2),
  c("PHI510023", "Triết học Mác - Lênin", 3, 2),
  c("SDE599001", "Giáo dục quốc phòng - an ninh", 5, 2, { conditional: true }),
  // Học kỳ 3
  c("ENG513200", "Tiếng Anh lĩnh vực Công nghệ, truyền thông và thiết kế (HP2)", 3, 3, { prereq: ["ENG513199"] }),
  c("INT547005", "Kinh tế kỹ thuật", 3, 3),
  c("INT547011", "Cơ kỹ thuật 2", 3, 3),
  c("INT547015", "Cơ cấu chấp hành và cảm biến", 3, 3),
  c("INT547194", "Thủy lực và khí nén", 3, 3),
  c("INT547197", "Vẽ kỹ thuật nâng cao", 3, 3),
  c("POL510024", "Kinh tế chính trị Mác - Lênin", 2, 3, { prereq: ["PHI510023"] }),
  // Học kỳ 4
  c("ECO501220", "Phát triển bền vững", 2, 4),
  c("HIS510026", "Lịch sử Đảng Cộng sản Việt Nam", 2, 4),
  c("INT547025", "Hệ thống tự động", 3, 4),
  c("INT547059", "Quản lý dự án công nghệ", 3, 4),
  c("INT547126", "Kỹ thuật phân tích dữ liệu", 3, 4),
  c("INT547193", "Trang bị điện", 3, 4),
  c("INT547196", "CAD/CAE", 3, 4),
  c("INT547198", "Bảo trì thông minh", 3, 4),
  // Học kỳ 5
  c("INT547017", "Thiết kế máy", 3, 5),
  c("INT547018", "Kỹ thuật robot 1", 3, 5),
  c("INT547026", "Internet vạn vật", 3, 5),
  c("INT547199", "Đồ án sản xuất thông minh", 2, 5, { practice: true }),
  c("INT547203", "Thực hành gia công cơ khí", 2, 5, { practice: true }),
  c("POL510025", "Chủ nghĩa xã hội khoa học", 2, 5, { prereq: ["POL510024"] }),
  c("INT547125", "Công nghệ dữ liệu lớn", 3, 5, { type: "TC", group: "QLSX" }),
  // Học kỳ 6
  c("BUS533002", "Khởi nghiệp kinh doanh", 1, 6),
  c("HCM510004", "Tư tưởng Hồ Chí Minh", 2, 6),
  c("INT547103", "Điều khiển Logic khả trình (PLC)", 3, 6),
  c("INT547201", "Thực hành - CNC", 2, 6, { practice: true }),
  c("INT547202", "Thực hành - Tự động hóa", 2, 6, { practice: true }),
  c("INT547204", "Vật liệu học", 3, 6),
  // Học kỳ 7 – tự chọn theo chuyên ngành (chọn 1 trong 2 nhóm, 18 tín chỉ)
  c("INT547048", "Vận trù học", 3, 7, { type: "TC", group: "QLSX" }),
  c("INT547051", "Thiết kế mặt bằng", 3, 7, { type: "TC", group: "QLSX" }),
  c("INT547205", "Hoạch định sản xuất và điều độ", 3, 7, { type: "TC", group: "QLSX" }),
  c("INT547206", "Six sigma và quản lý chất lượng", 3, 7, { type: "TC", group: "QLSX" }),
  c("INT547207", "Sản xuất tinh gọn và cải tiến quy trình", 3, 7, { type: "TC", group: "QLSX" }),
  c("INT547208", "Thiết kế và phát triển sản phẩm", 3, 7, { type: "TC", group: "TKHT" }),
  c("INT547209", "Sản xuất bồi đắp", 3, 7, { type: "TC", group: "TKHT" }),
  c("INT547210", "Thiết kế khuôn mẫu", 3, 7, { type: "TC", group: "TKHT" }),
  c("INT547211", "Động lực học máy", 3, 7, { type: "TC", group: "TKHT" }),
  c("INT547212", "Sản xuất bán dẫn", 3, 7, { type: "TC", group: "TKHT" }),
  c("INT547213", "Bản sao số", 3, 7, { type: "TC", group: "TKHT" }),
];

export const findCourse = (code) => COURSES.find((x) => x.code === code);
export const courseLabel = (code) => {
  const x = findCourse(code);
  return x ? `${x.name} (${x.code})` : code || "";
};
