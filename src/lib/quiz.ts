import type { Progress, Question, Session, SessionItem, Subject } from './types'
import { LETTERS } from './utils'
import { dueAt, newId } from './storage'

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function questionMap(subject: Subject) {
  return new Map(subject.questions.map((q) => [q.qid, q]))
}

export function makeItems(questions: Question[], shuffleOptions: boolean): SessionItem[] {
  return questions.map((q) => {
    const idx = q.opts.map((_, i) => i)
    return { qid: q.qid, order: shuffleOptions ? shuffle(idx) : idx }
  })
}

/** Câu trắc nghiệm (có phương án). Thẻ ghi nhớ (kind 'card') chỉ ôn ở chế độ thẻ */
export function isMcq(q: Question) {
  return q.kind !== 'card' && q.opts.length >= 2
}

export function filterByGroups(subject: Subject, groups: Set<string>) {
  return subject.questions.filter((q) => groups.has(q.group) && isMcq(q))
}

export type PracticeOpts = {
  groups: Set<string>
  order: 'seq' | 'random'
  onlyNew: boolean
  /** 0 = mọi độ khó */
  difficulty?: 0 | 1 | 2 | 3
  shuffleOptions: boolean
}

export function createPracticeSession(subject: Subject, progress: Progress, o: PracticeOpts, title = 'Luyện tập'): Session | null {
  let qs = filterByGroups(subject, o.groups)
  if (o.onlyNew) qs = qs.filter((q) => !progress.stats[q.qid])
  if (o.difficulty) qs = qs.filter((q) => q.difficulty === o.difficulty)
  if (!qs.length) return null
  if (o.order === 'random') qs = shuffle(qs)
  return baseSession(subject, 'practice', title, makeItems(qs, o.shuffleOptions), null, o.shuffleOptions, sessionKey.mixPractice(subject.id))
}

export function createListSession(subject: Subject, qids: string[], title: string, shuffleOptions: boolean, randomOrder = true): Session | null {
  const map = questionMap(subject)
  let qs = qids.map((id) => map.get(id)).filter((q): q is Question => !!q && isMcq(q))
  if (!qs.length) return null
  if (randomOrder) qs = shuffle(qs)
  return baseSession(subject, 'practice', title, makeItems(qs, shuffleOptions), null, shuffleOptions, sessionKey.list(subject.id, title))
}

export type ExamOpts = {
  groups: Set<string>
  count: number
  minutes: number
  balanced: boolean
  shuffleOptions: boolean
}

/** Chia số câu theo tỉ lệ từng nhóm (phương pháp phần dư lớn nhất) */
function allocate(sizes: number[], total: number): number[] {
  const sum = sizes.reduce((a, b) => a + b, 0)
  if (total >= sum) return sizes.slice()
  const exact = sizes.map((s) => (s / sum) * total)
  const base = exact.map((x, i) => Math.min(sizes[i], Math.floor(x)))
  let left = total - base.reduce((a, b) => a + b, 0)
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0])
  while (left > 0) {
    let progressed = false
    for (const [, i] of order) {
      if (left <= 0) break
      if (base[i] < sizes[i]) {
        base[i]++
        left--
        progressed = true
      }
    }
    if (!progressed) break
  }
  return base
}

export function createExamSession(subject: Subject, o: ExamOpts): Session | null {
  const pool = filterByGroups(subject, o.groups).filter((q) => q.answer >= 0)
  if (!pool.length) return null
  const count = Math.max(1, Math.min(o.count, pool.length))
  let picked: Question[]
  if (o.balanced) {
    const byGroup = subject.groups.map((g) => pool.filter((q) => q.group === g.id)).filter((a) => a.length)
    const alloc = allocate(
      byGroup.map((a) => a.length),
      count,
    )
    picked = shuffle(byGroup.flatMap((a, i) => shuffle(a).slice(0, alloc[i])))
  } else {
    picked = shuffle(pool).slice(0, count)
  }
  const deadline = o.minutes > 0 ? Date.now() + o.minutes * 60_000 : null
  return baseSession(subject, 'exam', `Thi thử ${picked.length} câu`, makeItems(picked, o.shuffleOptions), deadline, o.shuffleOptions, sessionKey.mixExam(subject.id))
}

function baseSession(
  subject: Subject,
  mode: Session['mode'],
  title: string,
  items: SessionItem[],
  deadline: number | null,
  shuffled: boolean,
  key: string,
): Session {
  return { id: newId(), key, subjectId: subject.id, mode, title, items, idx: 0, answers: {}, startedAt: Date.now(), deadline, shuffled }
}

/** Phạm vi (key) của từng loại bài: cùng key = cùng một chỗ lưu */
export const sessionKey = {
  groupPractice: (subjectId: string, groupId: string) => `${subjectId}:practice:g:${groupId}`,
  groupExam: (subjectId: string, groupId: string) => `${subjectId}:exam:g:${groupId}`,
  mixPractice: (subjectId: string) => `${subjectId}:practice:mix`,
  mixExam: (subjectId: string) => `${subjectId}:exam:mix`,
  list: (subjectId: string, title: string) => `${subjectId}:list:${title}`,
}

/** Làm lại cùng bộ câu (trộn lại thứ tự đáp án) */
export function restartSession(s: Session, onlyQids?: string[]): Session {
  const base = s.items.filter((it) => !it.retry)
  const items = (onlyQids ? base.filter((it) => onlyQids.includes(it.qid)) : base).map((it) => ({
    qid: it.qid,
    order: s.shuffled ? shuffle(it.order) : it.order,
  }))
  const duration = s.deadline ? s.deadline - s.startedAt : 0
  const ratio = s.items.length ? items.length / s.items.length : 1
  return {
    ...s,
    id: newId(),
    key: onlyQids ? `${s.key}:retry` : s.key,
    title: onlyQids ? `Làm lại ${items.length} câu sai` : s.title,
    // Làm lại cả bài: giữ thứ tự câu như lúc đầu; làm lại câu sai: trộn
    items: onlyQids ? shuffle(items) : items,
    idx: 0,
    answers: {},
    startedAt: Date.now(),
    deadline: s.deadline ? Date.now() + Math.max(60_000, Math.round(duration * ratio)) : null,
    finishedAt: undefined,
  }
}

export function isCorrectChoice(item: SessionItem, q: Question, chosen: number | undefined) {
  return chosen !== undefined && item.order[chosen] === q.answer
}

export function correctDisplayIndex(item: SessionItem, q: Question) {
  return item.order.indexOf(q.answer)
}

/**
 * Giải thích thường nhắc "Phương án B" theo thứ tự gốc. Khi đã trộn đáp án,
 * đổi chữ cái sang vị trí hiển thị mới để không gây nhầm.
 */
export function remapExplanation(text: string, order: number[]) {
  const identity = order.every((v, i) => v === i)
  if (identity || !text) return text
  return text.replace(/((?:phương án|đáp án|câu trả lời)\s+)([A-J])(?=[\s.,;:)]|$)/gi, (m, pre: string, letter: string) => {
    const orig = letter.toUpperCase().charCodeAt(0) - 65
    const disp = order.indexOf(orig)
    return disp < 0 ? m : pre + LETTERS[disp]
  })
}

export type GradeResult = {
  correct: number
  wrong: number
  blank: number
  total: number
  byGroup: { id: string; name: string; correct: number; total: number }[]
  wrongQids: string[]
}

export function grade(s: Session, subject: Subject): GradeResult {
  const map = questionMap(subject)
  const groups = new Map<string, { id: string; name: string; correct: number; total: number }>()
  let correct = 0,
    wrong = 0,
    blank = 0
  const wrongQids: string[] = []
  s.items.forEach((it, i) => {
    // Câu hỏi lại (do làm sai trước đó) không tính vào điểm
    if (it.retry) return
    const q = map.get(it.qid)
    if (!q) return
    const g = groups.get(q.group) || { id: q.group, name: q.groupName, correct: 0, total: 0 }
    g.total++
    const a = s.answers[i]
    if (a === undefined) {
      blank++
      wrongQids.push(q.qid)
    } else if (isCorrectChoice(it, q, a)) {
      correct++
      g.correct++
    } else {
      wrong++
      wrongQids.push(q.qid)
    }
    groups.set(q.group, g)
  })
  const order = subject.groups.map((g) => g.id)
  return {
    correct,
    wrong,
    blank,
    total: correct + wrong + blank,
    byGroup: [...groups.values()].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
    wrongQids,
  }
}

export function subjectStats(subject: Subject, progress: Progress) {
  let done = 0,
    c = 0,
    w = 0,
    wrongNow = 0
  for (const q of subject.questions) {
    const st = progress.stats[q.qid]
    if (!st) continue
    done++
    c += st.c
    w += st.w
    if (st.last === 'w') wrongNow++
  }
  const groupStats = subject.groups.map((g) => {
    const qs = subject.questions.filter((q) => q.group === g.id)
    let d = 0,
      right = 0
    for (const q of qs) {
      const st = progress.stats[q.qid]
      if (st) {
        d++
        if (st.last === 'c') right++
      }
    }
    return { ...g, done: d, right }
  })
  return {
    total: subject.questions.length,
    done,
    accuracy: c + w ? Math.round((c / (c + w)) * 100) : null,
    wrongNow,
    marks: progress.marks.filter((m) => subject.questions.some((q) => q.qid === m)).length,
    groupStats,
  }
}

// ---------- Ôn theo từng phần (nhóm) ----------
export function groupTitle(subject: Subject, groupId: string) {
  return subject.groups.find((g) => g.id === groupId)?.name ?? 'Nhóm'
}

/** Luyện tập toàn bộ câu của một nhóm */
export function createGroupPractice(subject: Subject, groupId: string, o: { order: 'seq' | 'random'; shuffleOptions: boolean }): Session | null {
  let qs = subject.questions.filter((q) => q.group === groupId && isMcq(q))
  if (!qs.length) return null
  if (o.order === 'random') qs = shuffle(qs)
  const s = baseSession(subject, 'practice', `Luyện: ${groupTitle(subject, groupId)}`, makeItems(qs, o.shuffleOptions), null, o.shuffleOptions, sessionKey.groupPractice(subject.id, groupId))
  return { ...s, groupId }
}

/** Thi thử riêng một nhóm: tối đa bằng số câu đề thi mặc định của môn */
export function createGroupExam(subject: Subject, groupId: string, o: { shuffleOptions: boolean }): Session | null {
  const pool = subject.questions.filter((q) => q.group === groupId && q.answer >= 0)
  if (!pool.length) return null
  const count = Math.min(pool.length, subject.meta.setSize || 20)
  const perQ = subject.meta.examMinutes && subject.meta.setSize ? subject.meta.examMinutes / subject.meta.setSize : 1.5
  const minutes = Math.max(1, Math.ceil(count * perQ))
  const picked = shuffle(pool).slice(0, count)
  const s = baseSession(subject, 'exam', `Thi: ${groupTitle(subject, groupId)}`, makeItems(picked, o.shuffleOptions), Date.now() + minutes * 60_000, o.shuffleOptions, sessionKey.groupExam(subject.id, groupId))
  return { ...s, groupId }
}

/** Nhóm kế tiếp sau groupId (theo thứ tự trong file), để gợi ý "ôn phần tiếp theo" */
export function nextGroup(subject: Subject, groupId: string) {
  const i = subject.groups.findIndex((g) => g.id === groupId)
  return i >= 0 && i < subject.groups.length - 1 ? subject.groups[i + 1] : null
}

// ---------- Ôn tập ngắt quãng ----------
/** Các câu đến hạn ôn (đã từng làm, tới lúc cần nhắc lại), quá hạn lâu nhất trước */
export function dueQuestions(subject: Subject, progress: Progress, now = Date.now()) {
  return subject.questions
    .filter((q) => q.answer >= 0 && progress.stats[q.qid] && dueAt(progress.stats[q.qid]) <= now)
    .sort((a, b) => dueAt(progress.stats[a.qid]) - dueAt(progress.stats[b.qid]))
}

/** Số câu đã thuộc chắc (mức ≥ 3: đúng liên tiếp nhiều lần qua nhiều ngày) */
export function masteredCount(subject: Subject, progress: Progress) {
  return subject.questions.filter((q) => (progress.stats[q.qid]?.box ?? 0) >= 3).length
}

export const REVIEW_TITLE = 'Ôn hôm nay'

/** Lượt "Ôn hôm nay": tối đa `limit` câu đến hạn */
export function createReviewSession(subject: Subject, progress: Progress, shuffleOptions: boolean, limit = 50): Session | null {
  const qids = dueQuestions(subject, progress)
    .slice(0, limit)
    .map((q) => q.qid)
  return createListSession(subject, qids, REVIEW_TITLE, shuffleOptions, false)
}

// ---------- Thẻ ghi nhớ ----------
export type CardScope = 'all' | 'due' | 'new' | 'wrong' | 'marked' | `g:${string}`

export const CARD_SCOPE_LABEL: Record<string, string> = {
  all: 'Tất cả',
  due: 'Đến hạn ôn',
  new: 'Chưa học',
  wrong: 'Đang sai',
  marked: 'Đã đánh dấu',
}

/** Danh sách câu/thẻ cho chế độ thẻ ghi nhớ theo phạm vi (gồm cả câu trắc nghiệm lẫn thẻ) */
export function buildCardDeck(subject: Subject, progress: Progress, scope: CardScope, now = Date.now()): Question[] {
  const ok = (q: Question) => q.kind === 'card' || q.answer >= 0
  const st = progress.stats
  let qs = subject.questions.filter(ok)
  if (scope === 'due') qs = qs.filter((q) => st[q.qid] && dueAt(st[q.qid]) <= now).sort((a, b) => dueAt(st[a.qid]) - dueAt(st[b.qid]))
  else if (scope === 'new') qs = qs.filter((q) => !st[q.qid])
  else if (scope === 'wrong') qs = qs.filter((q) => st[q.qid]?.last === 'w')
  else if (scope === 'marked') qs = qs.filter((q) => progress.marks.includes(q.qid))
  else if (scope.startsWith('g:')) qs = qs.filter((q) => q.group === scope.slice(2))
  return qs
}

/** Môn có thẻ ghi nhớ thuần (kind 'card')? */
export function hasCards(subject: Subject) {
  return subject.questions.some((q) => q.kind === 'card')
}

/** Tổng số mục đến hạn ôn (câu trắc nghiệm + thẻ) */
export function dueCount(subject: Subject, progress: Progress) {
  return buildCardDeck(subject, progress, 'due').length
}
/** Thẻ (kind 'card') đến hạn — được ôn ở chế độ thẻ */
export function dueCardsOnly(subject: Subject, progress: Progress) {
  return buildCardDeck(subject, progress, 'due').filter((q) => q.kind === 'card').length
}
