/*
 * Đọc file .ts / .js / .json chứa bộ câu hỏi trắc nghiệm.
 *
 * Cách hoạt động: quét mã nguồn tìm các khai báo `const/let/var X = ...`,
 * `export default ...`, `module.exports = ...`, cắt ra literal mảng/đối tượng
 * (bỏ qua chú thích kiểu TypeScript), rồi đánh giá literal đó. Mảng có nhiều
 * phần tử giống câu hỏi nhất được chọn làm bộ đề.
 *
 * Lưu ý: literal không phải JSON thuần được đánh giá bằng `new Function` —
 * chỉ dùng cho file người dùng tự nạp vào trình duyệt của mình.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Group, ParseResult, Question } from './types'

// ---------- Quét mã nguồn ----------
function skipString(src: string, i: number): number {
  const quote = src[i]
  i++
  while (i < src.length) {
    const c = src[i]
    if (c === '\\') {
      i += 2
      continue
    }
    if (quote === '`' && c === '$' && src[i + 1] === '{') {
      const end = matchBracket(src, i + 1)
      i = end < 0 ? src.length : end + 1
      continue
    }
    if (c === quote) return i + 1
    i++
  }
  return i
}

/** src[start] là [ { hoặc ( — trả về vị trí ký tự đóng tương ứng, -1 nếu không có */
function matchBracket(src: string, start: number): number {
  let depth = 0
  let i = start
  while (i < src.length) {
    const c = src[i]
    if (c === '"' || c === "'" || c === '`') {
      i = skipString(src, i)
      continue
    }
    if (c === '/' && src[i + 1] === '/') {
      const n = src.indexOf('\n', i)
      i = n < 0 ? src.length : n
      continue
    }
    if (c === '/' && src[i + 1] === '*') {
      const m = src.indexOf('*/', i + 2)
      i = m < 0 ? src.length : m + 2
      continue
    }
    if (c === '[' || c === '{' || c === '(') depth++
    else if (c === ']' || c === '}' || c === ')') {
      depth--
      if (depth === 0) return i
    }
    i++
  }
  return -1
}

function evalLiteral(lit: string): any {
  try {
    return JSON.parse(lit)
  } catch {
    /* không phải JSON thuần */
  }
  const cleaned = lit.replace(/\s+as\s+const\b/g, '')
  return new Function('"use strict"; return (' + cleaned + ');')()
}

function readValueAt(src: string, pos: number): { value: any; end: number } | null {
  while (pos < src.length && /\s/.test(src[pos])) pos++
  const c = src[pos]
  if (c === '[' || c === '{') {
    const end = matchBracket(src, pos)
    if (end < 0) throw new Error('thiếu dấu đóng ngoặc')
    return { value: evalLiteral(src.slice(pos, end + 1)), end: end + 1 }
  }
  if (c === '"' || c === "'" || c === '`') {
    const e = skipString(src, pos)
    return { value: evalLiteral(src.slice(pos, e)), end: e }
  }
  const mm = /^-?\d+(\.\d+)?/.exec(src.slice(pos, pos + 40))
  if (mm) return { value: Number(mm[0]), end: pos + mm[0].length }
  if (src.startsWith('true', pos)) return { value: true, end: pos + 4 }
  if (src.startsWith('false', pos)) return { value: false, end: pos + 5 }
  return null
}

export function extractVariables(src: string): { vars: Record<string, any>; errors: string[] } {
  const vars: Record<string, any> = {}
  const errors: string[] = []
  const patterns = [
    /(?:^|[\s;])(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::\s*[^=;]+?)?\s*=(?!=|>)/g,
    /(?:^|[\s;])export\s+default\s+()/g,
    /(?:^|[\s;])module\.exports\s*=()/g,
    /(?:^|[\s;])(?:module\.)?exports\.([A-Za-z_$][\w$]*)\s*=(?!=)/g,
  ]
  const taken: [number, number][] = []

  for (const re of patterns) {
    let m: RegExpExecArray | null
    while ((m = re.exec(src))) {
      const pos = m.index + m[0].length
      if (taken.some(([a, b]) => pos > a && pos < b)) continue
      const name = m[1] || 'default'
      try {
        const r = readValueAt(src, pos)
        if (r) {
          vars[name] = r.value
          taken.push([pos, r.end])
        }
      } catch (err) {
        errors.push(`${name}: ${(err as Error).message}`)
      }
    }
  }
  return { vars, errors }
}

// ---------- Nhận diện & chuẩn hoá câu hỏi ----------
const Q_KEYS = ['q', 'question', 'questionText', 'title', 'text', 'content', 'stem', 'cauHoi', 'cau_hoi', 'noiDung', 'noi_dung']
const OPT_KEYS = ['opts', 'options', 'choices', 'answers', 'answerOptions', 'luaChon', 'lua_chon', 'phuongAn', 'phuong_an']
const ANS_KEYS = ['answer', 'correct', 'correctAnswer', 'correct_answer', 'answerIndex', 'correctIndex', 'ans', 'key', 'dapAn', 'dap_an']
const EXP_KEYS = ['explanation', 'explain', 'explanations', 'solution', 'giaiThich', 'giai_thich']
const HINT_KEYS = ['hint', 'goiY', 'goi_y']
const TIP_KEYS = ['tip', 'mnemonic', 'meoNho', 'meo_nho', 'meo']
const NOTES_KEYS = ['optionNotes', 'optionExplanations', 'optionExplain', 'giaiThichPhuongAn', 'giai_thich_phuong_an']
const DIFF_KEYS = ['difficulty', 'level', 'doKho', 'do_kho']
const TAG_KEYS = ['tags', 'keywords', 'tuKhoa', 'tu_khoa']
const SRC_KEYS = ['source', 'reference', 'ref', 'nguon', 'thamKhao', 'tham_khao']
const IMG_KEYS = ['image', 'img', 'imageUrl', 'hinh', 'hinhAnh', 'hinh_anh']

function str(v: any): string | undefined {
  if (v == null) return undefined
  const s = Array.isArray(v) ? v.join('\n') : String(v)
  return s.trim() ? s : undefined
}

function parseDifficulty(v: any): 1 | 2 | 3 | undefined {
  if (v == null) return undefined
  if (typeof v === 'number') return v <= 1 ? 1 : v >= 3 ? 3 : 2
  const s = String(v).trim().toLowerCase()
  if (/^(1|de|dễ|easy|thap|thấp|co ban|cơ bản)$/.test(s)) return 1
  if (/^(2|tb|trung binh|trung bình|medium|vua|vừa)$/.test(s)) return 2
  if (/^(3|kho|khó|hard|cao|nang cao|nâng cao)$/.test(s)) return 3
  return undefined
}

function parseTags(v: any): string[] | undefined {
  if (v == null) return undefined
  const arr = Array.isArray(v) ? v.map(String) : String(v).split(/[,;]/)
  const out = arr.map((t) => t.trim()).filter(Boolean)
  return out.length ? out : undefined
}

/** Giải thích từng phương án: mảng, đối tượng {a: "...", b: "..."}, hoặc nằm trong từng phương án dạng {text, note} */
function parseOptionNotes(item: any, rawOpts: any[]): string[] | undefined {
  const n = pick(item, NOTES_KEYS)
  let notes: any[] | null = null
  if (n) {
    if (Array.isArray(n.value)) notes = n.value
    else if (n.value && typeof n.value === 'object') {
      notes = rawOpts.map((_, i) => {
        const L = String.fromCharCode(97 + i)
        return n.value[L] ?? n.value[L.toUpperCase()] ?? n.value[i]
      })
    }
  } else if (rawOpts.some((o) => o && typeof o === 'object' && (o.note || o.explain || o.explanation || o.giaiThich))) {
    notes = rawOpts.map((o) => (o && typeof o === 'object' ? o.note ?? o.explain ?? o.explanation ?? o.giaiThich : undefined))
  }
  if (!notes) return undefined
  const out = rawOpts.map((_, i) => (notes![i] == null ? '' : String(notes![i])))
  return out.some((s) => s.trim()) ? out : undefined
}

function pick(obj: any, keys: string[]): { key: string; value: any } | null {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return { key: k, value: obj[k] }
  }
  return null
}

function optionsOf(item: any): any[] | null {
  const o = pick(item, OPT_KEYS)
  if (o) {
    const v = o.value
    if (Array.isArray(v)) return v
    if (v && typeof v === 'object') return Object.keys(v).sort().map((k) => v[k])
  }
  const flat: string[] = []
  for (const L of 'ABCDEFGH') {
    const val = item[L] !== undefined ? item[L] : item[L.toLowerCase()]
    if (typeof val === 'string') flat.push(val)
  }
  return flat.length >= 2 ? flat : null
}

function looksLikeQuestion(item: any): boolean {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false
  if (looksLikeCard(item)) return true
  const q = pick(item, Q_KEYS)
  const opts = optionsOf(item)
  return !!(q && typeof q.value === 'string' && opts && opts.length >= 2)
}

// ---------- Thẻ ghi nhớ (mặt trước / mặt sau) ----------
const FRONT_KEYS = ['front', 'term', 'matTruoc', 'mat_truoc', 'thuatNgu', 'thuat_ngu', 'tu', 'word', ...Q_KEYS]
const BACK_KEYS = ['back', 'definition', 'meaning', 'matSau', 'mat_sau', 'dinhNghia', 'dinh_nghia', 'nghia', 'answerText', 'dapAnTuLuan']

/** Thẻ: có type "card"/"flashcard"/"the", hoặc có mặt trước + mặt sau và không có phương án */
function looksLikeCard(item: any): boolean {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false
  const type = String(item.type ?? item.kind ?? item.loai ?? '').toLowerCase()
  const front = pick(item, FRONT_KEYS)
  if (!front || typeof front.value !== 'string') return false
  if (/^(card|flashcard|the|thẻ)$/.test(type)) return !!(pick(item, BACK_KEYS) || pick(item, ANS_KEYS))
  return !!pick(item, BACK_KEYS) && !optionsOf(item)
}

function scoreArray(arr: any): number {
  if (!Array.isArray(arr) || !arr.length) return 0
  let n = 0
  for (const it of arr) if (looksLikeQuestion(it)) n++
  return n / arr.length >= 0.6 ? n : 0
}

function findQuestionArray(vars: Record<string, any>) {
  let best: { name: string; arr: any[]; score: number } | null = null
  const consider = (name: string, arr: any) => {
    const s = scoreArray(arr)
    if (!s) return
    const bonus = /quest|cau|quiz/i.test(name) ? 0.5 : 0
    if (!best || s + bonus > best.score) best = { name, arr, score: s + bonus }
  }
  for (const name of Object.keys(vars)) {
    const v = vars[name]
    if (Array.isArray(v)) consider(name, v)
    else if (v && typeof v === 'object') {
      for (const k of Object.keys(v)) if (Array.isArray(v[k])) consider(k, v[k])
    }
  }
  return best as { name: string; arr: any[]; score: number } | null
}

const PREFIX_RE = /^\s*([A-Ha-h])\s*[.):]\s+/

function optionText(o: any): string {
  if (typeof o === 'string') return o
  if (typeof o === 'number') return String(o)
  if (o && typeof o === 'object') {
    const t = pick(o, ['text', 'label', 'content', 'value', 'option', 'noiDung'])
    return t ? String(t.value) : JSON.stringify(o)
  }
  return String(o)
}

function stripPrefixes(opts: string[]): string[] {
  const all = opts.every((t, i) => {
    const m = PREFIX_RE.exec(t)
    return m && m[1].toUpperCase() === String.fromCharCode(65 + i)
  })
  return all ? opts.map((t) => t.replace(PREFIX_RE, '')) : opts
}

function resolveAnswer(raw: any, rawOpts: any[], texts: string[], zeroBased: boolean): number {
  for (let i = 0; i < rawOpts.length; i++) {
    const o = rawOpts[i]
    if (o && typeof o === 'object' && (o.correct === true || o.isCorrect === true || o.dung === true)) return i
  }
  if (raw === undefined || raw === null) return -1
  if (Array.isArray(raw)) raw = raw[0]
  if (typeof raw === 'number') return zeroBased ? raw : raw - 1
  const s = String(raw).trim()
  if (/^\d+$/.test(s)) return zeroBased ? +s : +s - 1
  let m = /^\(?([A-Ha-h])\)?[.):]?$/.exec(s)
  if (m) return m[1].toLowerCase().charCodeAt(0) - 97
  m = PREFIX_RE.exec(s)
  if (m && s.length > 3) {
    const rest = s.replace(PREFIX_RE, '').trim()
    const idx0 = texts.findIndex((t) => t.trim() === rest)
    if (idx0 >= 0) return idx0
    return m[1].toLowerCase().charCodeAt(0) - 97
  }
  return texts.findIndex((t) => t.trim() === s)
}

type RawQuestion = Omit<Question, 'group' | 'groupName'> & { group: any; groupName: string | null }

function normalize(arr: any[]): { questions: RawQuestion[]; problems: string[] } {
  // Đáp án dạng số: có giá trị 0 (hoặc tên trường *Index) => 0-based, ngược lại 1-based
  const zeroBased = arr.some((it) => {
    const a = it && pick(it, ANS_KEYS)
    if (!a) return false
    if (/index/i.test(a.key)) return true
    return a.value === 0 || a.value === '0'
  })

  const out: RawQuestion[] = []
  const seen = new Set<string>()
  const problems: string[] = []
  arr.forEach((it, i) => {
    if (looksLikeCard(it)) {
      let qid = it.qid != null ? String(it.qid) : it.id != null ? String(it.id) : String(i + 1)
      if (seen.has(qid)) qid = `${qid}#${i + 1}`
      seen.add(qid)
      const back = pick(it, BACK_KEYS) ?? pick(it, ANS_KEYS)
      const exp = pick(it, EXP_KEYS)
      out.push({
        kind: 'card',
        qid,
        displayQid: it.displayQid != null ? String(it.displayQid) : qid,
        number: typeof it.number === 'number' ? it.number : i + 1,
        group: it.group ?? it.groupId ?? null,
        groupName: it.groupName || it.topic || it.chapter || it.chuong || it.category || null,
        q: String(pick(it, FRONT_KEYS)!.value),
        back: back ? (Array.isArray(back.value) ? back.value.join('\n') : String(back.value)) : '',
        opts: [],
        answer: -1,
        explanation: exp ? (Array.isArray(exp.value) ? exp.value.join('\n') : String(exp.value)) : '',
        hint: str(pick(it, HINT_KEYS)?.value),
        tip: str(pick(it, TIP_KEYS)?.value),
        difficulty: parseDifficulty(pick(it, DIFF_KEYS)?.value),
        tags: parseTags(pick(it, TAG_KEYS)?.value),
        source: str(pick(it, SRC_KEYS)?.value),
        image: str(pick(it, IMG_KEYS)?.value),
      })
      return
    }
    if (!looksLikeQuestion(it)) {
      problems.push(`Phần tử #${i + 1}: thiếu nội dung câu hỏi hoặc ít hơn 2 lựa chọn`)
      return
    }
    const rawOpts = optionsOf(it)!
    const texts = stripPrefixes(rawOpts.map(optionText))
    const a = pick(it, ANS_KEYS)
    let ans = resolveAnswer(a ? a.value : undefined, rawOpts, texts, zeroBased)
    let qid = it.qid != null ? String(it.qid) : it.id != null ? String(it.id) : String(i + 1)
    if (ans < 0 || ans >= texts.length) {
      problems.push(`Câu ${qid}: không xác định được đáp án đúng (${a ? JSON.stringify(a.value) : 'thiếu trường answer'})`)
      ans = -1
    }
    const exp = pick(it, EXP_KEYS)
    if (seen.has(qid)) qid = `${qid}#${i + 1}`
    seen.add(qid)
    out.push({
      qid,
      displayQid: it.displayQid != null ? String(it.displayQid) : it.qid != null ? String(it.qid) : String(i + 1),
      number: typeof it.number === 'number' ? it.number : i + 1,
      group: it.group ?? it.groupId ?? null,
      groupName: it.groupName || it.topic || it.chapter || it.chuong || it.category || null,
      q: String(pick(it, Q_KEYS)!.value),
      opts: texts,
      answer: ans,
      explanation: exp ? (Array.isArray(exp.value) ? exp.value.join('\n') : String(exp.value)) : '',
      hint: str(pick(it, HINT_KEYS)?.value),
      tip: str(pick(it, TIP_KEYS)?.value),
      optionNotes: parseOptionNotes(it, rawOpts),
      difficulty: parseDifficulty(pick(it, DIFF_KEYS)?.value),
      tags: parseTags(pick(it, TAG_KEYS)?.value),
      source: str(pick(it, SRC_KEYS)?.value),
      image: str(pick(it, IMG_KEYS)?.value),
    })
  })
  return { questions: out, problems }
}

function buildGroups(raw: RawQuestion[], rawGroups: any[] | null): { questions: Question[]; groups: Group[] } {
  type G = { id: string; name: string; from?: number; to?: number }
  let groups: G[] = []
  const qs = raw.map((q) => ({ ...q, group: q.group == null ? null : String(q.group) })) as (Omit<RawQuestion, 'group'> & {
    group: string | null
  })[]

  if (rawGroups && rawGroups.length && rawGroups.every((g) => g && typeof g === 'object')) {
    groups = rawGroups.map((g, i) => ({
      id: String(g.id ?? i + 1),
      name: String(g.name || g.title || `Nhóm ${i + 1}`),
      from: typeof g.from === 'number' ? g.from : undefined,
      to: typeof g.to === 'number' ? g.to : undefined,
    }))
    for (const q of qs) {
      if (q.group == null) {
        const g = groups.find((g) => g.from != null && g.to != null && q.number >= g.from && q.number <= g.to)
        if (g) q.group = g.id
      }
    }
  } else {
    const map = new Map<string, G>()
    for (const q of qs) {
      const key = q.group ?? q.groupName ?? null
      if (key == null) continue
      if (!map.has(key)) {
        const g = { id: key, name: q.groupName || `Nhóm ${key}` }
        map.set(key, g)
        groups.push(g)
      }
      q.group = key
    }
  }
  if (!groups.length) {
    groups = [{ id: '1', name: 'Tất cả câu hỏi' }]
    for (const q of qs) q.group = '1'
  }
  const ids = new Set(groups.map((g) => g.id))
  const orphan = qs.filter((q) => q.group == null || !ids.has(q.group))
  if (orphan.length) {
    groups.push({ id: '__other', name: 'Khác' })
    for (const q of orphan) q.group = '__other'
  }
  const nameOf = new Map(groups.map((g) => [g.id, g.name]))
  const questions: Question[] = qs.map((q) => ({ ...q, group: q.group!, groupName: nameOf.get(q.group!)! }))
  const result: Group[] = groups
    .map((g) => ({ id: g.id, name: g.name, count: questions.filter((q) => q.group === g.id).length }))
    .filter((g) => g.count > 0)
  return { questions, groups: result }
}

function findNumber(vars: Record<string, any>, re: RegExp): number | null {
  const k = Object.keys(vars).find((k) => re.test(k) && typeof vars[k] === 'number')
  return k ? vars[k] : null
}

export type ParseOutput = ParseResult & { problems: string[] }

export function parseQuizFile(text: string, filename = ''): ParseOutput {
  text = String(text).replace(/^﻿/, '')
  let vars: Record<string, any> | null = null
  let errors: string[] = []
  const trimmed = text.trim()
  if (!trimmed) throw new Error('File rỗng.')
  if (/\.json$/i.test(filename) || /^[[{]/.test(trimmed)) {
    try {
      const j = JSON.parse(trimmed)
      vars = Array.isArray(j) ? { questions: j } : j
    } catch {
      /* thử đọc như mã JS */
    }
  }
  if (!vars) {
    const ex = extractVariables(text)
    vars = ex.vars
    errors = ex.errors
  }

  const found = findQuestionArray(vars)
  if (!found) {
    let msg = 'Không tìm thấy mảng câu hỏi trong file (cần mảng các đối tượng có "q" và "opts").'
    if (errors.length) msg += ' Lỗi cú pháp: ' + errors.slice(0, 2).join('; ')
    throw new Error(msg)
  }
  const norm = normalize(found.arr)
  if (!norm.questions.length) throw new Error(`Mảng "${found.name}" không có câu hỏi hợp lệ.`)

  let rawGroups: any[] | null = null
  for (const k of Object.keys(vars)) {
    if (/group|chapter|topic|chuong|nhom/i.test(k) && Array.isArray(vars[k])) {
      rawGroups = vars[k]
      break
    }
  }
  const { questions, groups } = buildGroups(norm.questions, rawGroups)

  // Thông tin môn học (tuỳ chọn): export const SUBJECT = { name, description, exam: { size, minutes, passPercent } }
  let info: any = null
  for (const k of Object.keys(vars)) {
    const v = vars[k]
    if (/^(subject|meta|info|course|mon_?hoc|thong_?tin)$/i.test(k) && v && typeof v === 'object' && !Array.isArray(v)) {
      info = v
      break
    }
  }
  const exam = (info && typeof info.exam === 'object' && info.exam) || info?.deThi || {}
  const num = (...vals: any[]) => {
    for (const v of vals) {
      const n = typeof v === 'string' ? parseFloat(v) : v
      if (typeof n === 'number' && isFinite(n) && n > 0) return n
    }
    return undefined
  }

  return {
    questions,
    groups,
    problems: norm.problems,
    meta: {
      setSize: num(exam.size, exam.soCau, info?.examSize) ?? findNumber(vars, /SET_SIZE|SETSIZE|EXAM_SIZE/i),
      setCount: findNumber(vars, /COVERAGE_COUNT|SET_COUNT|SETCOUNT/i),
      sourceVar: found.name,
      skipped: norm.problems.length,
      title: str(info?.name ?? info?.title ?? info?.tenMon),
      description: str(info?.description ?? info?.moTa),
      author: str(info?.author ?? info?.tacGia),
      version: str(info?.version ?? info?.phienBan),
      examMinutes: num(exam.minutes, exam.thoiGian, info?.examMinutes),
      passPercent: num(exam.passPercent, exam.diemDat, info?.passPercent),
    },
  }
}
