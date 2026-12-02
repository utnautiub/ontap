/**
 * FILE MẪU BỘ ĐỀ TRẮC NGHIỆM
 * ------------------------------------------------------------------
 * Mỗi file = một môn học. (Bản JavaScript, không có khai báo kiểu.) Sửa nội dung rồi nạp vào web.
 *
 *  BẮT BUỘC : QUESTIONS — mỗi câu cần q, opts, answer
 *  NÊN CÓ   : explanation, qid, group/groupName
 *  TUỲ CHỌN : SUBJECT, GROUPS, hint, tip, optionNotes, difficulty,
 *             tags, source, image
 *
 *  THẺ GHI NHỚ: ngoài câu trắc nghiệm, có thể thêm thẻ mặt trước/mặt sau
 *  (thuật ngữ – định nghĩa, từ vựng – nghĩa, câu hỏi tự luận ngắn...):
 *    { "type": "card", "front": "...", "back": "..." }
 *  Một môn có thể chỉ toàn thẻ, hoặc trộn thẻ với câu trắc nghiệm.
 *
 * Mẹo: trường nào không dùng thì xoá đi, web vẫn đọc bình thường.
 * Văn bản dài có thể dùng **in đậm**, `code` và \n để xuống dòng.
 */

export const SUBJECT = {
  "name": "Mẫu – Tổng đài và chuyển mạch",
  "description": "Bộ đề mẫu minh hoạ đầy đủ các tính năng của định dạng file.",
  "author": "Tên người soạn",
  "version": "1.0",
  "exam": { "size": 20, "minutes": 30, "passPercent": 50 }
}

export const GROUPS = [
  { "id": 1, "name": "Cơ sở thoại và báo hiệu", "from": 1, "to": 3 },
  { "id": 2, "name": "Chuyển mạch gói", "from": 4, "to": 5 },
  { "id": 3, "name": "Thuật ngữ (thẻ ghi nhớ)", "from": 6, "to": 7 }
]

export const QUESTIONS = [
  {
    "qid": "1.1",
    "number": 1,
    "group": 1,
    "q": "Băng tần tín hiệu thoại tương tự tiêu chuẩn do ITU quy định là bao nhiêu?",
    "opts": [
      "(0,5 - 5) KHz.",
      "(0,3 - 3,4) KHz.",
      "(500 - 5000) KHz.",
      "(300 - 4000) Hz."
    ],
    "answer": "b",
    "explanation": "ITU quy định băng thoại tương tự chuẩn là **300–3400 Hz**, tức (0,3–3,4) kHz.",
    "hint": "Đây cũng là lý do tần số lấy mẫu PCM là 8 kHz (lớn hơn 2 lần tần số cao nhất).",
    "tip": "Nhớ cặp số **3 – 3,4**: thoại bắt đầu từ 0,3 kHz và dừng ở 3,4 kHz.",
    "optionNotes": [
      "Sai: 5 kHz vượt quá băng thoại chuẩn.",
      "Đúng: 0,3–3,4 kHz là băng thoại chuẩn ITU.",
      "Sai: nhầm đơn vị, đây là dải hàng MHz.",
      "Sai: cận trên 4 kHz là độ rộng kênh có khoảng bảo vệ, không phải băng thoại."
    ],
    "difficulty": 1,
    "tags": ["ITU", "băng thoại", "PCM"],
    "source": "Giáo trình Tổng đài, chương 1, tr. 12"
  },
  {
    "qid": "1.2",
    "number": 2,
    "group": 1,
    "q": "Kênh thông tin điện thoại là gì?",
    "opts": [
      "Là tập hợp thiết bị và đường truyền để truyền tín hiệu điện thoại.",
      "Là thiết bị truyền tín hiệu điện thoại.",
      "Là đường dây nối hai máy điện thoại.",
      "Là tần số dùng cho cuộc gọi."
    ],
    "answer": "a",
    "explanation": "Kênh gồm **cả thiết bị và đường truyền**, không chỉ một trong hai.",
    "hint": "Chọn đáp án đầy đủ nhất.",
    "difficulty": 1
  },
  {
    "qid": "1.3",
    "number": 3,
    "group": 1,
    "q": "Tốc độ bit của một kênh thoại PCM 64 kbit/s được tính như thế nào?",
    "opts": [
      "8 kHz × 8 bit",
      "4 kHz × 16 bit",
      "8 kHz × 16 bit",
      "3,4 kHz × 8 bit"
    ],
    "answer": "a",
    "explanation": "Lấy mẫu 8000 lần/giây, mỗi mẫu mã hoá 8 bit:\n8000 × 8 = **64 000 bit/s**.",
    "tip": "64 = 8 × 8: tám nghìn mẫu, tám bit mỗi mẫu.",
    "difficulty": 2,
    "tags": ["PCM", "tính toán"]
  },
  {
    "qid": "2.1",
    "number": 4,
    "group": 2,
    "q": "Trong MPLS, nhãn (label) được dùng để làm gì?",
    "opts": [
      "Mã hoá dữ liệu người dùng",
      "Chuyển tiếp gói tin mà không cần tra bảng định tuyến IP ở mỗi nút",
      "Xác thực người dùng",
      "Nén tiêu đề IP"
    ],
    "answer": "b",
    "explanation": "Router trong miền MPLS chỉ đọc nhãn để chuyển tiếp, nhanh hơn tra cứu IP đầy đủ.",
    "optionNotes": [
      "Sai: MPLS không mã hoá dữ liệu.",
      "Đúng: đây là ý tưởng cốt lõi của chuyển mạch nhãn.",
      "Sai: xác thực thuộc chức năng khác (AAA).",
      "Sai: nhãn được thêm vào, không nén tiêu đề."
    ],
    "difficulty": 2,
    "tags": ["MPLS", "nhãn"]
  },
  {
    "qid": "2.2",
    "number": 5,
    "group": 2,
    "q": "Câu hỏi chỉ có 3 phương án và không có giải thích cũng hợp lệ?",
    "opts": ["Đúng", "Sai", "Tuỳ trường hợp"],
    "answer": "a",
    "difficulty": 3
  },
  {
    "type": "card",
    "qid": "3.1",
    "number": 6,
    "group": 3,
    "front": "PCM",
    "back": "**Pulse Code Modulation** — điều chế xung mã: lấy mẫu, lượng tử hoá rồi mã hoá tín hiệu tương tự thành chuỗi bit.",
    "tip": "P-C-M: lấy mẫu (Pulse) → gán mã (Code) → truyền đi (Modulation)."
  },
  {
    "type": "card",
    "qid": "3.2",
    "number": 7,
    "group": 3,
    "front": "MPLS là viết tắt của gì?",
    "back": "Multiprotocol Label Switching — chuyển mạch nhãn đa giao thức."
  }
]
