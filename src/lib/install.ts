// Instalar o app na tela inicial do celular (PWA): abre em tela cheia, sem a barra do navegador.
import { useSyncExternalStore } from 'react'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

let deferred: InstallEvent | null = null
let installedNow = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

// o Chrome do Android avisa uma vez, logo ao abrir: guardamos para o botão "Instalar app"
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
    emit()
  })
  window.addEventListener('appinstalled', () => {
    installedNow = true
    deferred = null
    emit()
  })
}

/** Já está aberto como app (tela inicial), não no navegador. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

export function phoneKind(): 'ios' | 'android' | 'other' {
  if (typeof navigator === 'undefined') return 'other'
  const ua = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'other'
}

export function useInstall() {
  const state = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => (deferred ? 1 : 0) + (installedNow ? 2 : 0),
    () => 0,
  )
  return {
    /** o navegador oferece instalar com um toque (Android/Chrome) */
    canPrompt: (state & 1) === 1,
    installed: (state & 2) === 2 || isStandalone(),
    kind: phoneKind(),
    async prompt(): Promise<boolean> {
      const ev = deferred
      if (!ev) return false
      await ev.prompt()
      const choice = await ev.userChoice
      deferred = null
      emit()
      return choice.outcome === 'accepted'
    },
  }
}
