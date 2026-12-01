/*
 * Phản hồi khi trả lời: âm thanh (tổng hợp bằng Web Audio, không cần file âm thanh)
 * và rung nhẹ trên điện thoại (Vibration API — ý tưởng từ chanhdai.com/components/haptic).
 */
import { getSettings } from './storage'

let ctx: AudioContext | null = null
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.12) {
  const c = audio()
  if (!c) return
  const t = c.currentTime + start
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function vibrate(pattern: number | number[]) {
  if (!getSettings().haptics) return
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* trình duyệt không hỗ trợ */
  }
}

export function feedbackCorrect() {
  vibrate(18)
  if (!getSettings().sound) return
  tone(784, 0, 0.16) // G5
  tone(1175, 0.08, 0.26) // D6
}

export function feedbackWrong() {
  vibrate([28, 50, 28])
  if (!getSettings().sound) return
  tone(220, 0, 0.18, 'triangle', 0.14)
  tone(185, 0.1, 0.24, 'triangle', 0.12)
}

export function feedbackStreak() {
  vibrate([15, 40, 15, 40, 30])
  if (!getSettings().sound) return
  ;[784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.22, 'sine', 0.1))
}

export function feedbackTick() {
  if (!getSettings().sound) return
  tone(1400, 0, 0.04, 'square', 0.025)
}
