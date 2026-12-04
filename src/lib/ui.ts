import { useEffect } from 'react'

/** Ao abrir uma tela de treino, começa do topo (no celular o tabuleiro fica à vista). */
export function useTopOnMount() {
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
}

/** Rola até o topo (onde fica o tabuleiro) — usado ao pular para um lance a partir de baixo da página. */
export function showBoard() {
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

/** Depois de renderizar, rola até o tabuleiro (para ver uma linha sendo mostrada). */
export function scrollToBoard() {
  requestAnimationFrame(() => {
    const el = document.querySelector('.board-col')
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY - 8
    window.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  })
}

type WakeLockSentinelLike = { release: () => Promise<void> }

/** Mantém a tela do celular acesa enquanto `active` for verdadeiro (ex.: durante uma partida). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock
    if (!active || !wl) return
    let lock: WakeLockSentinelLike | null = null
    let stopped = false
    const acquire = () => {
      if (document.visibilityState !== 'visible') return
      wl.request('screen')
        .then((l) => {
          if (stopped) void l.release()
          else lock = l
        })
        .catch(() => {})
    }
    acquire()
    // o sistema solta a trava quando o app vai para segundo plano; pede de novo ao voltar
    document.addEventListener('visibilitychange', acquire)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', acquire)
      void lock?.release().catch(() => {})
    }
  }, [active])
}
