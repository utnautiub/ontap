/*
 * Nội dung "hay hay" cho trang Tổng quan, xoay vòng theo thời gian:
 *  - lấy từ chính bộ đề đã nạp: mẹo nhớ (tip), "Bạn có biết?" (giải thích), câu hay sai
 *  - mẹo học tập có cơ sở (ôn ngắt quãng, tự kiểm tra...)
 *  - câu nói truyền động lực
 *  - cột mốc của chính người học
 */
import { dayKey, getActivity, getProgress, getSubject, listSubjects } from './storage'
import type { Question, Subject } from './types'

export type InsightKind = 'mnemonic' | 'fact' | 'mistake' | 'tip' | 'quote' | 'milestone'
export type Insight = {
  id: string
  kind: InsightKind
  label: string
  title: string
  body: string
  /** Môn học liên quan (để có nút "Ôn môn này") */
  subjectId?: string
}

export const KIND_LABEL: Record<InsightKind, string> = {
  mnemonic: 'Mẹo nhớ',
  fact: 'Bạn có biết?',
  mistake: 'Câu bạn hay nhầm',
  tip: 'Mẹo học tập',
  quote: 'Tiếp thêm động lực',
  milestone: 'Cột mốc của bạn',
}

const STUDY_TIPS: [string, string][] = [
  ['Ôn ngắt quãng', 'Ôn lại một câu sau 1 ngày, 3 ngày rồi 1 tuần giúp nhớ lâu hơn nhiều so với học dồn một buổi. Mỗi ngày làm một ít ở mục “Ôn câu sai”.'],
  ['Tự kiểm tra thay vì đọc lại', 'Làm câu hỏi (kể cả làm sai) giúp ghi nhớ tốt hơn đọc lại tài liệu. Thử thi một phần trước khi thấy mình “đã thuộc”.'],
  ['Đọc giải thích cả khi làm đúng', 'Làm đúng nhờ đoán thì lần sau vẫn có thể sai. Đọc vì sao các phương án khác sai sẽ giúp bạn hiểu chắc.'],
  ['Học xen kẽ các phần', 'Trộn câu hỏi của nhiều phần trong một lượt giúp phân biệt khái niệm dễ nhầm tốt hơn học từng phần riêng rẽ.'],
  ['Phiên học ngắn', 'Làm 15–25 phút rồi nghỉ 5 phút giữ tập trung tốt hơn ngồi liền 2 tiếng.'],
  ['Ngủ đủ giấc', 'Não củng cố trí nhớ trong lúc ngủ. Ôn nhẹ trước khi ngủ và xem lại vào sáng hôm sau rất hiệu quả.'],
  ['Đoán trước khi xem đáp án', 'Tự nói ra đáp án trong đầu trước khi chọn, rồi so lại. Việc “cố nhớ” chính là lúc trí nhớ được củng cố.'],
  ['Giải thích cho người khác', 'Nếu bạn giải thích được vì sao một đáp án đúng cho bạn bè, bạn đã thật sự hiểu nó.'],
  ['Đánh dấu câu khó', 'Bấm “Đánh dấu” (phím M) cho câu chưa chắc, rồi ôn riêng nhóm câu đã đánh dấu trước khi thi.'],
  ['Chú ý từ khoá phủ định', 'Nhiều câu sai chỉ vì đọc sót chữ “không”, “sai”, “ngoại trừ”. Đọc chậm lại ở những từ này.'],
  ['Loại trừ trước, chọn sau', 'Gạch bỏ các phương án chắc chắn sai trước, xác suất chọn đúng tăng lên rõ rệt.'],
  ['Thi thử có tính giờ', 'Luyện với đồng hồ giúp quen áp lực phòng thi và biết phân bổ thời gian cho từng câu.'],
]

const QUOTES: [string, string][] = [
  ['Có công mài sắt, có ngày nên kim.', 'Tục ngữ Việt Nam'],
  ['Học, học nữa, học mãi.', 'V. I. Lênin'],
  ['Không có việc gì khó, chỉ sợ lòng không bền.', 'Hồ Chí Minh'],
  ['Học thầy không tày học bạn.', 'Tục ngữ Việt Nam'],
  ['Đi một ngày đàng, học một sàng khôn.', 'Tục ngữ Việt Nam'],
  ['Sai lầm là bằng chứng cho thấy bạn đang cố gắng.', 'Khuyết danh'],
  ['Thành công là tổng của những nỗ lực nhỏ, lặp lại ngày qua ngày.', 'Robert Collier'],
  ['Cách tốt nhất để dự đoán tương lai là tạo ra nó.', 'Peter Drucker'],
  ['Mỗi chuyên gia đều từng là người mới bắt đầu.', 'Helen Hayes'],
  ['Kiến thức là kho báu, nhưng luyện tập là chìa khoá mở nó.', 'Thomas Fuller'],
]

function rand<T>(arr: T[]): T | undefined {
  return arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined
}

/** Đoạn đầu tiên của lời giải thích, bỏ định dạng **đậm** */
function firstParagraph(text: string) {
  const p = text.replace(/\r\n/g, '\n').split(/\n{2,}/)[0] ?? ''
  return p.replace(/\*\*/g, '').trim()
}

function fromSubject(s: Subject): Insight[] {
  const out: Insight[] = []
  const stats = getProgress(s.id).stats
  const withTip = s.questions.filter((q) => q.tip)
  const withExp = s.questions.filter((q) => q.explanation && firstParagraph(q.explanation).length > 30)
  const wrong = s.questions.filter((q) => stats[q.qid]?.last === 'w' && q.answer >= 0)

  const t = rand(withTip)
  if (t) out.push({ id: `m-${s.id}-${t.qid}`, kind: 'mnemonic', label: KIND_LABEL.mnemonic, title: t.q, body: firstParagraph(t.tip!), subjectId: s.id })
  for (let i = 0; i < 2; i++) {
    const e = rand(withExp)
    if (e) out.push({ id: `f-${s.id}-${e.qid}`, kind: 'fact', label: KIND_LABEL.fact, title: e.q, body: firstParagraph(e.explanation), subjectId: s.id })
  }
  const w = rand(wrong)
  if (w) out.push({ id: `w-${s.id}-${w.qid}`, kind: 'mistake', label: KIND_LABEL.mistake, title: w.q, body: `Đáp án đúng: ${w.opts[w.answer]}`, subjectId: s.id })
  return out
}

export function streakDays(activity = getActivity()) {
  let n = 0
  const d = new Date()
  // Hôm nay chưa học thì vẫn tính chuỗi tới hôm qua
  if (!activity[dayKey(d)]) d.setDate(d.getDate() - 1)
  while (activity[dayKey(d)]?.n) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}

function milestones(): Insight[] {
  const act = getActivity()
  const total = Object.values(act).reduce((a, x) => a + x.n, 0)
  const out: Insight[] = []
  const streak = streakDays(act)
  if (streak >= 2) out.push({ id: `ms-streak-${streak}`, kind: 'milestone', label: KIND_LABEL.milestone, title: `${streak} ngày học liên tiếp!`, body: 'Giữ nhịp đều đặn mỗi ngày quan trọng hơn học nhiều trong một lần. Hôm nay làm thêm vài câu để không đứt chuỗi nhé.' })
  const marks = [50, 100, 200, 500, 1000, 2000, 5000]
  const reached = marks.filter((m) => total >= m).pop()
  if (reached) out.push({ id: `ms-total-${reached}`, kind: 'milestone', label: KIND_LABEL.milestone, title: `Đã trả lời hơn ${reached} câu`, body: `Tổng cộng ${total} lượt trả lời. Mỗi câu làm sai rồi sửa lại là một kiến thức bạn nhớ chắc hơn.` })
  for (const s of listSubjects()) {
    const subj = getSubject(s.id)
    if (!subj) continue
    const stats = getProgress(s.id).stats
    const g = subj.groups.find((g) => {
      const qs = subj.questions.filter((q) => q.group === g.id)
      return qs.length >= 3 && qs.every((q) => stats[q.qid]?.last === 'c')
    })
    if (g) out.push({ id: `ms-g-${s.id}-${g.id}`, kind: 'milestone', label: KIND_LABEL.milestone, title: `Đã thuộc phần “${g.name}”`, body: `Mọi câu trong phần này của môn ${s.name} lần gần nhất đều đúng. Thử thi riêng phần này để chắc chắn!`, subjectId: s.id })
  }
  return out
}

/** Danh sách nội dung đã trộn: xen kẽ nội dung từ bộ đề với mẹo học / câu nói */
export function buildInsights(): Insight[] {
  const fromData: Insight[] = []
  for (const s of listSubjects()) {
    const subj = getSubject(s.id)
    if (subj) fromData.push(...fromSubject(subj))
  }
  const general: Insight[] = [
    ...STUDY_TIPS.map(([title, body], i) => ({ id: `tip-${i}`, kind: 'tip' as const, label: KIND_LABEL.tip, title, body })),
    ...QUOTES.map(([title, body], i) => ({ id: `q-${i}`, kind: 'quote' as const, label: KIND_LABEL.quote, title: `“${title}”`, body: `— ${body}` })),
  ]
  const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1])
  const data = shuffle([...milestones(), ...fromData])
  const gen = shuffle(general)
  // Ưu tiên nội dung từ chính bộ đề: cứ 2 thẻ bộ đề thì xen 1 thẻ chung
  const out: Insight[] = []
  while (data.length || gen.length) {
    if (data.length) out.push(data.shift()!)
    if (data.length) out.push(data.shift()!)
    if (gen.length) out.push(gen.shift()!)
  }
  return out
}

/** Gợi ý phần nên học tiếp: phần đang làm kém nhất, nếu chưa có thì phần đầu tiên chưa học */
export function suggestNext(): { subjectId: string; subjectName: string; groupId: string; groupName: string; reason: string } | null {
  let weakest: { score: number; r: ReturnType<typeof suggestNext> } | null = null
  let firstNew: ReturnType<typeof suggestNext> = null
  for (const s of listSubjects()) {
    const subj = getSubject(s.id)
    if (!subj) continue
    const stats = getProgress(s.id).stats
    for (const g of subj.groups) {
      const qs: Question[] = subj.questions.filter((q) => q.group === g.id)
      const done = qs.filter((q) => stats[q.qid])
      if (!done.length) {
        if (!firstNew) firstNew = { subjectId: s.id, subjectName: s.name, groupId: g.id, groupName: g.name, reason: 'Bạn chưa học phần này.' }
        continue
      }
      const right = done.filter((q) => stats[q.qid].last === 'c').length
      const acc = right / done.length
      if (done.length >= 3 && acc < 0.8 && (!weakest || acc < weakest.score)) {
        weakest = {
          score: acc,
          r: { subjectId: s.id, subjectName: s.name, groupId: g.id, groupName: g.name, reason: `Mới đúng ${Math.round(acc * 100)}% số câu đã làm — ôn lại sẽ tiến bộ nhanh nhất.` },
        }
      }
    }
  }
  return weakest?.r ?? firstNew
}

/** Câu hỏi nhanh: ưu tiên câu đang sai, còn lại chọn ngẫu nhiên */
export function pickQuickQuestion(): { subjectId: string; subjectName: string; q: Question } | null {
  const pool: { subjectId: string; subjectName: string; q: Question; w: number }[] = []
  for (const s of listSubjects()) {
    const subj = getSubject(s.id)
    if (!subj) continue
    const stats = getProgress(s.id).stats
    for (const q of subj.questions) if (q.answer >= 0) pool.push({ subjectId: s.id, subjectName: s.name, q, w: stats[q.qid]?.last === 'w' ? 6 : stats[q.qid] ? 1 : 2 })
  }
  if (!pool.length) return null
  let r = Math.random() * pool.reduce((a, x) => a + x.w, 0)
  for (const x of pool) {
    r -= x.w
    if (r <= 0) return x
  }
  return pool[pool.length - 1]
}
