// O "Professor Peão": mascote do app, desenhado em SVG (leve, nítido em qualquer tela e animável).
// Humores: feliz (padrão), comemorando (pula e sorri aberto) e pensando (olha para cima).
export type Mood = 'happy' | 'cheer' | 'think'

export function Mascot({ mood = 'happy', size = 96, className = '', title }: { mood?: Mood; size?: number; className?: string; title?: string }) {
  const eyeY = mood === 'think' ? 47 : 49
  return (
    <svg
      className={'mascot mascot-' + mood + (className ? ' ' + className : '')}
      width={size}
      height={size * 1.15}
      viewBox="0 0 100 115"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <ellipse className="m-shadow" cx="50" cy="109" rx="30" ry="4.5" />
      <g className="m-body">
        {/* base e corpo do peão */}
        <path className="m-piece" d="M22 101c0-6 4-9 9-10l4-1c3-9 6-18 6-26h18c0 8 3 17 6 26l4 1c5 1 9 4 9 10v3H22z" />
        <path className="m-shade" d="M59 64c0 8 3 17 6 26l4 1c5 1 9 4 9 10v3H62c3-3 3-9 1-15-2-8-4-16-4-25z" />
        {/* gola */}
        <rect className="m-piece" x="33" y="58" width="34" height="9" rx="4.5" />
        {/* cabeça */}
        <circle className="m-piece" cx="50" cy="42" r="20" />
        <path className="m-shade" d="M62 28a20 20 0 0 1-14 34 20 20 0 0 0 14-34z" />
        {/* faixa de treino */}
        <path className="m-band" d="M30.5 37c12-5 27-5 39 0l-1 6.5c-12-4.5-25-4.5-37 0z" />
        <path className="m-band" d="M30 39l-9-3 3 7 6 1z" />
        {/* olhos */}
        <g className="m-eyes">
          <ellipse className="m-eye" cx="42.5" cy={eyeY} rx="3" ry="3.6" />
          <ellipse className="m-eye" cx="57.5" cy={eyeY} rx="3" ry="3.6" />
          <circle className="m-glint" cx="43.6" cy={eyeY - 1.3} r="1" />
          <circle className="m-glint" cx="58.6" cy={eyeY - 1.3} r="1" />
        </g>
        {/* boca */}
        {mood === 'cheer' ? (
          <path className="m-mouth-open" d="M43 54.5c2 5 12 5 14 0z" />
        ) : mood === 'think' ? (
          <path className="m-mouth" d="M46 56.5h7" />
        ) : (
          <path className="m-mouth" d="M44.5 55c2.5 2.6 8.5 2.6 11 0" />
        )}
        <circle className="m-cheek" cx="37" cy="54" r="2.6" />
        <circle className="m-cheek" cx="63" cy="54" r="2.6" />
      </g>
    </svg>
  )
}
