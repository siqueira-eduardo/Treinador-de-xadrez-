// Ícones de traço próprios (24×24), para não depender de emojis que mudam de aparelho para aparelho.
import type { ReactNode } from 'react'

export type IconName =
  | 'painel'
  | 'taticas'
  | 'jogar'
  | 'analise'
  | 'aberturas'
  | 'finais'
  | 'fischer'
  | 'ajustes'
  | 'mais'
  | 'fogo'
  | 'nuvem'
  | 'dica'
  | 'trofeu'
  | 'fechar'
  | 'voz'
  | 'mudo'
  | 'inicio'
  | 'anterior'
  | 'proximo'
  | 'fim'
  | 'calculo'
  | 'email'
  | 'cadeado'
  | 'olho'
  | 'olho-off'
  | 'check'
  | 'aparelhos'
  | 'aulas'
  | 'alvo'
  | 'bandeira'
  | 'subir'
  | 'instalar'
  | 'compartilhar'
  | 'cronometro'
  | 'coracao'
  | 'escudo'
  | 'folga'
  | 'ciclo'
  | 'raiox'
  | 'converter'

const PATHS: Record<IconName, ReactNode> = {
  // casas de tabuleiro 2×2
  painel: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <path d="M4 12h8v8H6.5A2.5 2.5 0 0 1 4 17.5zM12 4h5.5A2.5 2.5 0 0 1 20 6.5V12h-8z" fill="currentColor" stroke="none" />
    </>
  ),
  taticas: <path d="M13.5 2.5 4.5 14h7l-1 7.5 9-11.5h-7z" />,
  jogar: (
    <>
      <circle cx="12" cy="6.3" r="2.8" />
      <path d="M9.2 10.6h5.6M10.2 10.6c0 3.2-1.4 5.3-3.2 7.4h10c-1.8-2.1-3.2-4.2-3.2-7.4M6 18h12v2.5H6z" />
    </>
  ),
  analise: (
    <>
      <path d="M3.5 16.5 8 11l4 3 5.5-7.5 3 3" />
      <path d="M3.5 20.5h17" />
    </>
  ),
  aberturas: (
    <>
      <path d="M12 6.5C9.8 5 6.9 4.5 4 5v13c2.9-.5 5.8 0 8 1.5 2.2-1.5 5.1-2 8-1.5V5c-2.9-.5-5.8 0-8 1.5z" />
      <path d="M12 6.5v13" />
    </>
  ),
  finais: (
    <>
      <path d="M12 2.5v4M10 4.5h4" />
      <path d="M7.5 19.5h9l-.8-4.2c1.8-1 2.8-2.9 2.3-4.8-.7-2.4-3.6-3-6-1-2.4-2-5.3-1.4-6 1-.5 1.9.5 3.8 2.3 4.8z" />
      <path d="M6.5 21.5h11" />
    </>
  ),
  fischer: (
    <>
      <path d="M8 3.5h8v5.5a4 4 0 0 1-8 0z" />
      <path d="M8 5.5H5.2a3 3 0 0 0 3 4.3M16 5.5h2.8a3 3 0 0 1-3 4.3M12 13v3.5M9 20.5h6M10 16.5h4v4h-4z" />
    </>
  ),
  ajustes: (
    <>
      <path d="M4 7h9.5M18.5 7H20M4 17h3.5M12.5 17H20" />
      <circle cx="16" cy="7" r="2.3" />
      <circle cx="10" cy="17" r="2.3" />
    </>
  ),
  mais: (
    <>
      <circle cx="5.5" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
  fogo: <path d="M12 2.8c.9 3.4 5.2 5.4 5.2 10.2a5.2 5.2 0 0 1-10.4 0c0-2.6 1.5-4.2 2.6-5.2.3 1.5 1 2.6 2 3.1.6-3.1-.9-5.5.6-8.1z" />,
  nuvem: <path d="M7.2 18.5h10.1a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.2 11a3.75 3.75 0 0 0 1 7.5z" />,
  dica: (
    <>
      <path d="M9.2 17.5h5.6M10.2 20.5h3.6" />
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2v.2h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
    </>
  ),
  trofeu: (
    <>
      <path d="M8 3.5h8v5.5a4 4 0 0 1-8 0z" />
      <path d="M8 5.5H5.2a3 3 0 0 0 3 4.3M16 5.5h2.8a3 3 0 0 1-3 4.3M12 13v4M8.5 20.5h7M9.5 17h5v3.5h-5z" />
    </>
  ),
  fechar: <path d="M6 6l12 12M18 6 6 18" />,
  voz: <path d="M4.5 9.5v5h3.2l4.8 4v-13l-4.8 4zM16 9.2a4 4 0 0 1 0 5.6M18.6 6.6a7.6 7.6 0 0 1 0 10.8" />,
  mudo: <path d="M4.5 9.5v5h3.2l4.8 4v-13l-4.8 4zM16 9.8l4.4 4.4M20.4 9.8 16 14.2" />,
  inicio: <path d="M17 5.5 10.5 12l6.5 6.5M7 5.5v13" />,
  anterior: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  proximo: <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  fim: <path d="M7 5.5 13.5 12 7 18.5M17 5.5v13" />,
  email: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <path d="m4.5 7 7.5 6 7.5-6" />
    </>
  ),
  cadeado: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  olho: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  'olho-off': (
    <>
      <path d="M4 4l16 16" />
      <path d="M9.9 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.8 3.6M6.6 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.3-1.1" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  aparelhos: (
    <>
      <rect x="2.5" y="5" width="13" height="10" rx="1.8" />
      <path d="M6 18.5h6" />
      <rect x="15.5" y="8.5" width="6" height="11" rx="1.5" />
    </>
  ),
  // capelo de formatura
  aulas: (
    <>
      <path d="M2.5 9 12 4.5 21.5 9 12 13.5z" />
      <path d="M6.5 11.2v4.9c1.5 1.5 3.4 2.4 5.5 2.4s4-.9 5.5-2.4v-4.9M21.5 9v5.5" />
    </>
  ),
  alvo: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
    </>
  ),
  bandeira: <path d="M5.5 21V4M5.5 4.5h11l-2.2 4 2.2 4h-11" />,
  subir: <path d="M12 19.5V5M5.5 11 12 4.5l6.5 6.5" />,
  // celular com seta para baixo
  instalar: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M12 7.5v7M9 11.5l3 3 3-3M10.5 18.5h3" />
    </>
  ),
  // botão Compartilhar do iPhone: caixa com seta para cima
  compartilhar: <path d="M12 3.5v11M8.5 7 12 3.5 15.5 7M8 10.5H6.5v9.5h11v-9.5H16" />,
  cronometro: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 13.5V9.5M10 2.5h4M18.5 6.5l1.5-1.5" />
    </>
  ),
  coracao: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />,
  escudo: <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6zM8.8 12.2l2.2 2.2 4.4-4.6" />,
  // floco: dia de folga que manteve a sequência
  folga: <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />,
  // setas em círculo: repetir o conjunto
  ciclo: <path d="M19.5 12a7.5 7.5 0 0 1-12.9 5.2M4.5 12a7.5 7.5 0 0 1 12.9-5.2M17.6 3.3v3.6H14M6.4 20.7v-3.6H10" />,
  // barras: raio-x das partidas
  raiox: <path d="M4.5 19.5h15M7.5 16.5V11M12 16.5V6.5M16.5 16.5v-3.5" />,
  // coroa: transformar vantagem em vitória
  converter: <path d="M4.5 17.5h15l1-9-5 3.5L12 6l-3.5 6-5-3.5zM5 20.5h14" />,
  // árvore de variantes
  calculo: (
    <>
      <circle cx="6" cy="18" r="2.2" />
      <circle cx="18" cy="6" r="2.2" />
      <circle cx="18" cy="18" r="2.2" />
      <path d="M6 15.8V10a4 4 0 0 1 4-4h5.8M8.2 18h7.6" />
    </>
  ),
}

export function Icon({ name, size = 22, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={'icon' + (className ? ' ' + className : '')}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {PATHS[name]}
    </svg>
  )
}
