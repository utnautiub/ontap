/**
 * FILE MẪU BỘ ĐỀ TRẮC NGHIỆM
 * ------------------------------------------------------------------
 * Mỗi file = một môn học. Sửa nội dung rồi nạp vào web.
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

export type SubjectInfo = {
  name: string              // Tên môn hiển thị trên web
  description?: string      // Mô tả ngắn
  author?: string           // Người soạn
  version?: string          // Phiên bản bộ đề
  exam?: {
    size?: number           // Số câu mặc định của đề thi thử
    minutes?: number        // Thời gian làm bài (phút)
    passPercent?: number    // % đúng tối thiểu để Đạt
  }
}

export type GroupInfo = {
  id: number
  name: string
  from?: number             // Số thứ tự câu đầu tiên của nhóm
  to?: number               // Số thứ tự câu cuối cùng của nhóm
}

export type Question = {
  qid: string               // Mã câu, không trùng nhau (giữ tiến độ khi nạp lại file)
  displayQid?: string       // Mã hiển thị (mặc định = qid)
  number?: number           // Số thứ tự 1..N
  group?: number            // id nhóm trong GROUPS
  groupName?: string        // Tên nhóm (nếu không khai báo GROUPS)
  type?: 'mcq' | 'card'     // Mặc định "mcq" (trắc nghiệm); "card" = thẻ ghi nhớ
  q?: string                // Nội dung câu hỏi (trắc nghiệm)
  opts?: string[]           // Các phương án, KHÔNG ghi "A.", "B." ở đầu
  answer?: string           // Chữ cái phương án đúng: "a", "b", "c"...
  front?: string            // Thẻ: mặt trước (thuật ngữ / câu hỏi ngắn)
  back?: string             // Thẻ: mặt sau (định nghĩa / đáp án)
  explanation?: string      // Giải thích đáp án đúng
  hint?: string             // Gợi ý — người học bấm "Gợi ý" trước khi chọn
  tip?: string              // Mẹo ghi nhớ — hiện sau khi trả lời
  optionNotes?: string[]    // Vì sao từng phương án đúng/sai (cùng thứ tự opts)
  difficulty?: 1 | 2 | 3    // 1 = dễ, 2 = trung bình, 3 = khó
  tags?: string[]           // Từ khoá để tìm kiếm
  source?: string           // Nguồn: giáo trình, trang, điều khoản...
  image?: string            // Ảnh minh hoạ: https://... hoặc data:image/...
}

export const SUBJECT: SubjectInfo = {
  "name": "Mẫu – Tổng đài và chuyển mạch",
  "description": "Bộ đề mẫu minh hoạ đầy đủ các tính năng của định dạng file.",
  "author": "Tên người soạn",
  "version": "1.0",
  "exam": { "size": 20, "minutes": 30, "passPercent": 50 }
}

export const GROUPS: GroupInfo[] = [
  { "id": 1, "name": "Cơ sở thoại và báo hiệu", "from": 1, "to": 3 },
  { "id": 2, "name": "Chuyển mạch gói", "from": 4, "to": 5 },
  { "id": 3, "name": "Thuật ngữ (thẻ ghi nhớ)", "from": 6, "to": 7 }
]

export const QUESTIONS: Question[] = [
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
