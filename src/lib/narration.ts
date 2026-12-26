// Narração das aulas: toca os áudios de public/narracao (um MP3 por trecho do roteiro falado).
// Sem áudio gravado para a aula, o botão nem aparece.
import { useEffect, useState } from 'react'
import { setPref, usePrefs } from './feedback'
import { clipKey } from './spoken'

const BASE = './narracao/'
let list: Promise<Set<string>> | null = null
const loadList = () =>
  (list ??= fetch(BASE + 'lista.json')
    .then((r) => (r.ok ? (r.json() as Promise<string[]>) : []))
    .then((keys) => new Set(keys))
    .catch(() => {
      list = null // sem internet agora: tenta de novo na próxima aula
      return new Set<string>()
    }))

let el: HTMLAudioElement | null = null
let turn = 0
const player = () => (el ??= new Audio())
// 0,05 s de silêncio: tocar isto dentro do toque libera o áudio no iPhone
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='

export function stopNarration() {
  turn++
  el?.pause()
}

async function speak(text: string) {
  stopNarration()
  const mine = turn
  const key = clipKey(text)
  if (!(await loadList()).has(key) || mine !== turn) return
  try {
    // baixa inteiro: assim fica guardado e funciona sem internet
    const res = await fetch(BASE + key + '.mp3')
    if (!res.ok) return
    const url = URL.createObjectURL(await res.blob())
    if (mine !== turn) return URL.revokeObjectURL(url)
    const a = player()
    a.src = url
    a.onended = () => URL.revokeObjectURL(url)
    await a.play()
  } catch {
    // sem internet ou bloqueado pelo navegador: a aula segue só com o texto
  }
}

/** Lê o trecho quando ele aparece na tela, se a narração estiver ligada. */
export function useNarration(text: string | null) {
  const { narrar } = usePrefs()
  useEffect(() => {
    if (!narrar || !text) return
    void speak(text)
    return stopNarration
  }, [narrar, text])
}

/** A aula tem áudio? E o botão de ligar e desligar. */
export function useNarrationToggle(clips: string[]) {
  const { narrar } = usePrefs()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    void loadList().then((s) => live && setReady(clips.some((c) => s.has(clipKey(c)))))
    return () => {
      live = false
    }
  }, [clips])
  const toggle = () => {
    if (!narrar) {
      const a = player()
      a.src = SILENCE
      a.play().catch(() => {})
    } else stopNarration()
    setPref('narrar', !narrar)
  }
  return { ready, on: narrar, toggle }
}
