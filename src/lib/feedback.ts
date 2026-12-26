// Som, vibração e comemoração. Os sons são sintetizados na hora (Web Audio): nada para baixar,
// funcionam sem internet e não dependem de arquivos de terceiros.
import { useSyncExternalStore } from 'react'

export type Prefs = { som: boolean; vibrar: boolean; narrar: boolean }

const KEY = 'treinador-prefs'
const listeners = new Set<() => void>()
let prefs: Prefs = readPrefs()

function readPrefs(): Prefs {
  try {
    return { som: true, vibrar: true, narrar: false, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>) }
  } catch {
    return { som: true, vibrar: true, narrar: false }
  }
}

export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]) {
  prefs = { ...prefs, [k]: v }
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs))
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
  listeners.forEach((l) => l())
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => prefs,
  )
}

// ---------- som ----------

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  if (!prefs.som || typeof window === 'undefined') return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  try {
    ctx ??= new AC()
    // no iPhone o áudio só começa depois de um toque: tenta destravar sempre
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

// destrava o áudio no primeiro toque (exigência do iPhone e do Chrome)
if (typeof window !== 'undefined') {
  const unlock = () => {
    if (prefs.som) audio()
    window.removeEventListener('pointerdown', unlock)
  }
  window.addEventListener('pointerdown', unlock, { passive: true })
}

let noiseBuf: AudioBuffer | null = null
function noise(ac: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf
  const len = Math.floor(ac.sampleRate * 0.08)
  noiseBuf = ac.createBuffer(1, len, ac.sampleRate)
  const data = noiseBuf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  return noiseBuf
}

/** "toc" de peça de madeira: estalo filtrado + batida grave curta */
function tock(ac: AudioContext, at: number, vol: number, pitch = 1) {
  const src = ac.createBufferSource()
  src.buffer = noise(ac)
  const bp = ac.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 1500 * pitch
  bp.Q.value = 1.2
  const g = ac.createGain()
  g.gain.setValueAtTime(vol, at)
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.07)
  src.connect(bp).connect(g).connect(ac.destination)
  src.start(at)

  const o = ac.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(190 * pitch, at)
  o.frequency.exponentialRampToValueAtTime(90 * pitch, at + 0.08)
  const g2 = ac.createGain()
  g2.gain.setValueAtTime(vol * 0.9, at)
  g2.gain.exponentialRampToValueAtTime(0.001, at + 0.09)
  o.connect(g2).connect(ac.destination)
  o.start(at)
  o.stop(at + 0.1)
}

function tone(ac: AudioContext, at: number, freq: number, dur: number, vol: number, type: OscillatorType = 'triangle') {
  const o = ac.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(freq, at)
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(ac.destination)
  o.start(at)
  o.stop(at + dur + 0.02)
}

export type SoundName = 'move' | 'capture' | 'check' | 'castle' | 'ok' | 'bad' | 'record' | 'tick' | 'bonus'

export function play(name: SoundName) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + 0.005
  switch (name) {
    case 'move':
      tock(ac, t, 0.5)
      break
    case 'castle':
      tock(ac, t, 0.45)
      tock(ac, t + 0.09, 0.4, 1.05)
      break
    case 'capture':
      tock(ac, t, 0.6, 0.85)
      tock(ac, t + 0.045, 0.45, 1.25)
      break
    case 'check':
      tock(ac, t, 0.5)
      tone(ac, t + 0.03, 1318.5, 0.16, 0.06, 'sine')
      break
    case 'ok':
      tone(ac, t, 659.3, 0.14, 0.12)
      tone(ac, t + 0.09, 987.8, 0.22, 0.12)
      break
    case 'bad':
      tone(ac, t, 233.1, 0.16, 0.12, 'sawtooth')
      tone(ac, t + 0.12, 196, 0.22, 0.1, 'sawtooth')
      break
    case 'bonus':
      tone(ac, t, 880, 0.1, 0.08)
      tone(ac, t + 0.06, 1174.7, 0.14, 0.08)
      break
    case 'record':
      ;[523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(ac, t + i * 0.09, f, 0.28, 0.11))
      break
    case 'tick':
      tone(ac, t, 1760, 0.04, 0.05, 'square')
      break
  }
}

// ---------- vibração (Android; o iPhone não deixa sites vibrarem) ----------

export function buzz(pattern: number | number[]) {
  if (!prefs.vibrar || typeof navigator === 'undefined' || !('vibrate' in navigator)) return
  try {
    navigator.vibrate(pattern)
  } catch {
    // alguns navegadores bloqueiam fora de um toque
  }
}

/** acerto: som + vibração curta */
export function feedbackOk() {
  play('ok')
  buzz(15)
}

/** erro: som + vibração dupla */
export function feedbackBad() {
  play('bad')
  buzz([35, 50, 35])
}

// ---------- comemoração ----------

const CONFETTI = ['#81b64c', '#e6bf5f', '#5ba0ff', '#e05d44', '#f5f5f0']

/** Chuva de confete rápida (sem biblioteca). Respeita "reduzir movimento". */
export function celebrate(n = 70) {
  if (typeof document === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const box = document.createElement('div')
  box.className = 'confetti'
  box.setAttribute('aria-hidden', 'true')
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span')
    const size = 6 + Math.random() * 7
    s.style.left = `${Math.random() * 100}%`
    s.style.width = `${size}px`
    s.style.height = `${size * (0.4 + Math.random() * 0.8)}px`
    s.style.background = CONFETTI[i % CONFETTI.length]
    s.style.animationDelay = `${Math.random() * 0.35}s`
    s.style.animationDuration = `${1.3 + Math.random() * 0.9}s`
    s.style.setProperty('--drift', `${(Math.random() - 0.5) * 160}px`)
    s.style.setProperty('--spin', `${(Math.random() - 0.5) * 900}deg`)
    box.appendChild(s)
  }
  document.body.appendChild(box)
  window.setTimeout(() => box.remove(), 2600)
}
