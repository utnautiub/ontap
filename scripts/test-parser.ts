/* Kiểm tra parser: npm run test:parser [đường-dẫn-file-mẫu] */
import { readFileSync, existsSync } from 'node:fs'
import { parseQuizFile } from '../src/lib/parser'
import { TEMPLATE_JS, TEMPLATE_TS } from '../src/lib/template'

let failed = 0
function check(name: string, cond: boolean, detail?: unknown) {
  console.log(`${cond ? '✔' : '✘'} ${name}${cond ? '' : ' → ' + JSON.stringify(detail)}`)
  if (!cond) failed++
}

const samplePath = process.argv[2] || 'd:/CODE/BEaJYyOXabytxbxw-grok-workspace/server/src/data/questions.ts'
if (existsSync(samplePath)) {
  const r = parseQuizFile(readFileSync(samplePath, 'utf8'), 'questions.ts')
  check('file mẫu: 200 câu', r.questions.length === 200, r.questions.length)
  check('file mẫu: 9 nhóm', r.groups.length === 9, r.groups.length)
  check('file mẫu: setSize = 20', r.meta.setSize === 20, r.meta)
  check('file mẫu: câu 1.1 đáp án B (1)', r.questions[0].answer === 1, r.questions[0])
  check('file mẫu: không có câu lỗi', r.problems.length === 0, r.problems)
  check('file mẫu: nhóm của câu 200', r.questions[199].groupName === 'Tình huống xử lý sự cố', r.questions[199].groupName)
} else {
  console.log(`(bỏ qua file mẫu: không thấy ${samplePath})`)
}

// Biến thể JS: tên trường khác, đáp án số 1-based, tiền tố A./B., trailing comma
const js = `// comment
const data = [{ question: "Hỏi?", options: ["A. x", "B. y", "C. z"], correct: 2, topic: 'Chương 1' },];
module.exports = data;`
const r2 = parseQuizFile(js, 'a.js')
check('JS: đọc được 1 câu', r2.questions.length === 1, r2)
check('JS: bỏ tiền tố A./B.', r2.questions[0].opts[0] === 'x', r2.questions[0].opts)
check('JS: đáp án 1-based → 1', r2.questions[0].answer === 1, r2.questions[0].answer)
check('JS: nhóm theo topic', r2.groups[0].name === 'Chương 1', r2.groups)

// JSON phẳng A/B/C/D
const r3 = parseQuizFile(JSON.stringify([{ q: 'x', A: '1', B: '2', C: '3', answer: 'C' }]), 'a.json')
check('JSON: A/B/C phẳng, đáp án C', r3.questions[0].answer === 2, r3.questions[0])

// export default + đáp án là nội dung
const r4 = parseQuizFile(`export default { questions: [ { q: 'Thủ đô?', opts: ['HN', 'HCM'], answer: 'HN' } ] }`, 'a.ts')
check('export default {questions}: đáp án theo nội dung', r4.questions[0].answer === 0, r4.questions[0])

// Đáp án lỗi được báo cáo
const r5 = parseQuizFile(`export const QUESTIONS = [{ q: 'a', opts: ['1','2'], answer: 'z' }]`, 'a.ts')
check('Báo câu thiếu đáp án', r5.problems.length === 1 && r5.questions[0].answer === -1, r5.problems)

// File không có câu hỏi
let threw = false
try {
  parseQuizFile('export const X = 1', 'x.ts')
} catch {
  threw = true
}
check('File không có câu hỏi → báo lỗi', threw)

// File mẫu mới (.ts và .js) với đầy đủ trường mở rộng
for (const [name, src] of [
  ['mẫu .ts', TEMPLATE_TS],
  ['mẫu .js', TEMPLATE_JS],
] as const) {
  const t = parseQuizFile(src, name.endsWith('ts') ? 'a.ts' : 'a.js')
  const q = t.questions[0]
  check(`${name}: 7 mục (5 câu + 2 thẻ), 3 nhóm`, t.questions.length === 7 && t.groups.length === 3, [t.questions.length, t.groups.length])
  check(`${name}: 2 thẻ ghi nhớ có mặt sau`, t.questions.filter((x) => x.kind === 'card' && x.back).length === 2, t.questions.slice(5))
  check(`${name}: SUBJECT`, t.meta.title === 'Mẫu – Tổng đài và chuyển mạch' && t.meta.examMinutes === 30 && t.meta.passPercent === 50 && t.meta.setSize === 20, t.meta)
  check(`${name}: hint/tip/source`, !!q.hint && !!q.tip && !!q.source, q)
  check(`${name}: optionNotes 4 mục`, q.optionNotes?.length === 4, q.optionNotes)
  check(`${name}: difficulty + tags`, q.difficulty === 1 && q.tags?.length === 3, [q.difficulty, q.tags])
  check(`${name}: câu thiếu trường tuỳ chọn vẫn hợp lệ`, t.problems.length === 0 && t.questions[4].hint === undefined, t.problems)
}
check('mẫu .js không còn khai báo type', !/export type|: Question\[\]/.test(TEMPLATE_JS))

// Tên trường tiếng Việt + giải thích nằm trong từng phương án
const vi = parseQuizFile(
  `export const QUESTIONS = [{ cauHoi: 'x?', opts: [{ text: '1', note: 'sai vì...' }, { text: '2', correct: true, note: 'đúng' }], goiY: 'nghĩ kỹ', doKho: 'khó', tuKhoa: 'a, b' }]`,
  'v.ts',
)
check('tên trường tiếng Việt', vi.questions[0].hint === 'nghĩ kỹ' && vi.questions[0].difficulty === 3 && vi.questions[0].tags?.length === 2, vi.questions[0])
check('note trong từng phương án', vi.questions[0].optionNotes?.[1] === 'đúng' && vi.questions[0].answer === 1, vi.questions[0])

// Môn chỉ toàn thẻ, nhiều cách viết tên trường
const cards = parseQuizFile(`export const QUESTIONS = [
  { term: 'Router', definition: 'Bộ định tuyến' },
  { matTruoc: 'Switch', matSau: 'Bộ chuyển mạch' },
  { type: 'card', q: 'Thủ đô Việt Nam?', answer: 'Hà Nội' },
]`, 'c.ts')
check('Môn toàn thẻ: đọc được 3 thẻ', cards.questions.length === 3 && cards.questions.every((x) => x.kind === 'card'), cards.questions)
check('Thẻ: type card + answer → mặt sau', cards.questions[2].back === 'Hà Nội', cards.questions[2])
check('Thẻ không bị coi là câu thiếu đáp án', cards.problems.length === 0, cards.problems)

if (failed) {
  console.log(`\n${failed} kiểm tra thất bại`)
  process.exit(1)
}
console.log('\nTất cả kiểm tra đều đạt.')
