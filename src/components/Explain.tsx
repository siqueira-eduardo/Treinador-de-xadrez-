// Blocos de explicação de lance + visualizador de linhas no tabuleiro.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import type { LineView } from '../lib/lineview'
import type { Explanation, PlayLine } from '../lib/explain'
import type { WhyState } from '../lib/judge'

/** Barra embaixo do tabuleiro para andar pela linha. */
export function LineStepper({ view, setIdx, onClose }: { view: LineView; setIdx: (i: number) => void; onClose: () => void }) {
  const { line, idx } = view
  const tokens = line.text.split(' ')
  return (
    <div className="line-stepper" role="group" aria-label={view.title}>
      <div className="ls-head">
        <span className="ls-title">{view.title}</span>
        <button className="link-btn ls-close" onClick={onClose}>
          <Icon name="fechar" size={16} /> Voltar à partida
        </button>
      </div>
      <div className="ls-moves">
        {tokens.map((t, i) => (
          <button key={i} className={'ls-move' + (i + 1 === idx ? ' on' : '')} onClick={() => setIdx(i + 1)}>
            {t}
          </button>
        ))}
      </div>
      <div className="ls-nav">
        <button className="btn ghost" onClick={() => setIdx(0)} aria-label="Posição inicial da linha">
          <Icon name="inicio" />
        </button>
        <button className="btn ghost" onClick={() => setIdx(idx - 1)} disabled={idx <= 0} aria-label="Lance anterior da linha">
          <Icon name="anterior" />
        </button>
        <button className="btn ghost" onClick={() => setIdx(idx + 1)} disabled={idx >= line.fens.length - 1} aria-label="Próximo lance da linha">
          <Icon name="proximo" />
        </button>
      </div>
    </div>
  )
}

type Tone = 'good' | 'bad' | 'neutral'

/** Explicação de um lance: o que faz, ameaça, resposta do adversário e saldo. */
export function ExplainBlock({
  label,
  ex,
  tone = 'neutral',
  onShowLine,
  loading,
}: {
  label: ReactNode
  ex: Explanation | null | undefined
  tone?: Tone
  onShowLine: (line: PlayLine, title: string, idx?: number) => void
  loading?: boolean
}) {
  if (!ex)
    return (
      <div className={'ex-block ' + tone}>
        <div className="ex-head">
          <span className="ex-label">{label}</span>
        </div>
        <p className="muted small ex-loading">{loading === false ? 'Não foi possível explicar este lance.' : 'Calculando as variantes…'}</p>
      </div>
    )
  return (
    <div className={'ex-block ' + tone}>
      <div className="ex-head">
        <span className="ex-label">{label}</span>
        <strong className="ex-san">{ex.san}</strong>
      </div>
      <ul className="ex-facts">
        {ex.facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      {ex.threat && (
        <div className="ex-row threat">
          <p>
            <strong>{ex.threat.text}</strong> <span className="ex-line">{ex.threat.line.text}</span>
          </p>
          <button className="btn ghost small" onClick={() => onShowLine(ex.threat!.line, `Ameaça de ${ex.san}`, 1)}>
            Ver a ameaça
          </button>
        </div>
      )}
      {ex.bait && (
        <div className="ex-row">
          <p>{ex.bait.text}</p>
          <button className="btn ghost small" onClick={() => onShowLine(ex.bait!.line, `E se capturar?`, 1)}>
            Ver no tabuleiro
          </button>
        </div>
      )}
      {ex.reply && (
        <div className="ex-row">
          <p>{ex.reply.text}</p>
          <p className="ex-line">Linha do motor: {ex.reply.line.text}</p>
          {ex.outcome && <p className={'ex-outcome ' + (ex.net <= -1 || ex.cp <= -9000 ? 'bad' : ex.net >= 1 || ex.cp >= 9000 ? 'good' : '')}>{ex.outcome}</p>}
          <button className="btn ghost small" onClick={() => onShowLine(ex.reply!.line, `Depois de ${ex.san}`, 1)}>
            Ver a linha no tabuleiro
          </button>
        </div>
      )}
      {!ex.reply && ex.outcome && <p className="ex-outcome">{ex.outcome}</p>}
    </div>
  )
}

/** Caixa "Como calcular melhor". */
export function CalcTip({ tip }: { tip: string }) {
  return (
    <div className="ex-tip">
      <Icon name="dica" size={20} />
      <div>
        <strong>Como calcular melhor</strong>
        <p>{tip}</p>
        <Link to="/calculo" className="small">
          Treinar cálculo
        </Link>
      </div>
    </div>
  )
}

const FINE_OPENING = 'também é jogável: o motor avalia quase igual. Mas não é o plano desta aula — guarde o lance do repertório.'

/** "Por que não esse lance?" (resultado de useJudge). */
export function WhyBlock({
  why,
  onShowLine,
  fineText = FINE_OPENING,
}: {
  why: WhyState
  onShowLine: (line: PlayLine, title: string, idx?: number) => void
  /** texto quando o lance é quase tão bom quanto o esperado */
  fineText?: string
}) {
  if (!why) return null
  if (!why.j)
    return (
      <div className="ex-block neutral">
        <p className="muted small ex-loading">{why.failed ? 'Não foi possível analisar este lance.' : `Analisando ${why.san}…`}</p>
      </div>
    )
  if (why.j.fine)
    return (
      <p className="why-fine">
        <strong>{why.san}</strong>{' '}
        {why.j.ex.cp >= 9000 && why.j.best >= 9000 && why.j.ex.cp < why.j.best
          ? 'também leva a mate, só que mais devagar. Procure o caminho mais rápido.'
          : fineText}
      </p>
    )
  // não entrega material, mas deixa a chance passar
  const { ex, loss, best } = why.j
  const passive = ex.net >= 0 && ex.cp > -9000 && loss >= 150
  const missedMate = passive && best >= 9000 && ex.cp < 9000
  const missed = passive && !missedMate ? Math.max(1, Math.round(loss / 100)) : 0
  return (
    <>
      {missedMate && (
        <p className="why-fine why-miss">
          <strong>{why.san}</strong> não entrega nada, mas deixa a chance passar: o lance certo leva a <strong>mate forçado</strong>.
        </p>
      )}
      {missed > 0 && (
        <p className="why-fine why-miss">
          <strong>{why.san}</strong> não entrega nada, mas deixa a chance passar: pelo motor, o lance certo vale cerca de {missed}{' '}
          {missed === 1 ? 'peão' : 'peões'} a mais.
        </p>
      )}
      <ExplainBlock label="Por que não" ex={why.j.ex} tone="bad" onShowLine={onShowLine} />
      {why.j.tip && <CalcTip tip={why.j.tip} />}
    </>
  )
}
