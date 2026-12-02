export type Question = {
  /** 'mcq' (mặc định) = câu trắc nghiệm; 'card' = thẻ ghi nhớ mặt trước/mặt sau */
  kind?: 'mcq' | 'card'
  /** Mặt sau của thẻ (chỉ có ở kind 'card') */
  back?: string
  qid: string
  displayQid: string
  number: number
  group: string
  groupName: string
  q: string
  opts: string[]
  /** chỉ số đáp án đúng (0-based); -1 nếu file không có đáp án hợp lệ */
  answer: number
  explanation: string
  /** Gợi ý xem trước khi trả lời (chế độ luyện tập) */
  hint?: string
  /** Mẹo ghi nhớ, hiện sau khi trả lời */
  tip?: string
  /** Giải thích riêng cho từng phương án, cùng thứ tự với opts */
  optionNotes?: string[]
  /** Độ khó: 1 = dễ, 2 = trung bình, 3 = khó */
  difficulty?: 1 | 2 | 3
  /** Từ khoá, dùng để tìm kiếm */
  tags?: string[]
  /** Nguồn tham khảo: giáo trình, trang, điều luật... */
  source?: string
  /** Đường dẫn ảnh minh hoạ (https://... hoặc data:image/...) */
  image?: string
}

export type Group = {
  id: string
  name: string
  count: number
}

export type SubjectMeta = {
  setSize: number | null
  setCount: number | null
  skipped: number
  sourceVar: string
  /** Lấy từ khai báo SUBJECT trong file (tuỳ chọn) */
  title?: string
  description?: string
  author?: string
  version?: string
  /** Số phút mặc định cho đề thi thử */
  examMinutes?: number
  /** Tỉ lệ % đúng để tính là Đạt */
  passPercent?: number
}

export type Subject = {
  id: string
  name: string
  fileName: string
  createdAt: number
  updatedAt: number
  questions: Question[]
  groups: Group[]
  meta: SubjectMeta
}

export type SubjectSummary = {
  id: string
  name: string
  fileName: string
  createdAt: number
  updatedAt: number
  count: number
  groupCount: number
}

export type QStat = {
  c: number
  w: number
  last: 'c' | 'w'
  t: number
  /** Ôn tập ngắt quãng: mức thuộc 0–5 (0 = vừa sai) */
  box?: number
  /** Thời điểm đến hạn ôn lại (ms) */
  due?: number
}

export type ExamRecord = {
  at: number
  correct: number
  total: number
  durationSec: number
  title: string
}

export type Progress = {
  stats: Record<string, QStat>
  marks: string[]
  exams: ExamRecord[]
}

export type QuizMode = 'practice' | 'exam'

export type SessionItem = {
  qid: string
  /** order[vịTríHiểnThị] = chỉ số đáp án gốc */
  order: number[]
  /** Câu được hỏi lại vì lần trước làm sai */
  retry?: boolean
}

export type Session = {
  id: string
  /** Phạm vi của bài (vd. "<môn>:practice:g:<nhóm>"); mỗi key có một chỗ lưu riêng */
  key: string
  /** Lần cập nhật gần nhất */
  updatedAt?: number
  subjectId: string
  mode: QuizMode
  title: string
  items: SessionItem[]
  idx: number
  /** chỉ số mục -> vị trí đáp án hiển thị đã chọn */
  answers: Record<number, number>
  startedAt: number
  /** thời điểm hết giờ (ms) — chỉ có ở chế độ thi */
  deadline: number | null
  finishedAt?: number
  shuffled: boolean
  /** Lượt ôn riêng một nhóm (để gợi ý ôn nhóm tiếp theo) */
  groupId?: string
}

export type FontScale = 'sm' | 'md' | 'lg' | 'xl'
export type Accent = 'indigo' | 'mint' | 'blue' | 'rose' | 'amber'

export type Settings = {
  theme?: 'light' | 'dark'
  // --- Học tập ---
  /** Đảo thứ tự phương án */
  shuffleOptions: boolean
  /** Thứ tự câu mặc định khi luyện tập */
  practiceOrder: 'seq' | 'random'
  /** Tự sang câu tiếp sau khi trả lời đúng (giây, 0 = tắt) */
  autoNext: 0 | 1 | 2 | 3
  /** Câu làm sai được hỏi lại một lần ở cuối lượt luyện tập */
  repeatWrong: boolean
  /** Hiện giải thích: luôn mở, hoặc chỉ tự mở khi trả lời sai */
  explanation: 'always' | 'wrong'
  /** Hỏi lại trước khi nộp bài thi */
  confirmSubmit: boolean
  /** Phím tắt khi làm bài */
  shortcuts: boolean
  /** Mục tiêu số câu mỗi ngày (trang Tổng quan) */
  dailyGoal: number
  // --- Phản hồi & hiển thị ---
  /** Âm thanh khi trả lời đúng/sai */
  sound: boolean
  /** Rung trên điện thoại */
  haptics: boolean
  /** Cỡ chữ */
  fontScale: FontScale
  /** Màu chủ đạo */
  accent: Accent
  /** Người dùng đã tự chọn màu (nếu chưa → luôn dùng màu mặc định hiện hành) */
  accentChosen?: boolean
  /** Giảm hiệu ứng chuyển động */
  reduceMotion: boolean
  // --- Thanh bên ---
  sidebarCollapsed: boolean
  sidebarWidth: number
}

export type ParseResult = {
  questions: Question[]
  groups: Group[]
  meta: SubjectMeta
}
