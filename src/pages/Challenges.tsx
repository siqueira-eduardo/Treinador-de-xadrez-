// Desafios: treinos rápidos e intensos (corrida de puzzles, sobrevivência, capivarada e visão do tabuleiro).
import { Link, useParams } from 'react-router-dom'
import { Icon, type IconName } from '../components/Icon'
import { Rush } from '../components/desafios/Rush'
import { BlunderCheck } from '../components/desafios/BlunderCheck'
import { Vision } from '../components/desafios/Vision'
import { Convert } from '../components/desafios/Convert'
import { Cycles } from '../components/desafios/Cycles'
import { useStore, type ChallengeProgress } from '../lib/store'

type Card = { id: string; title: string; icon: IconName; desc: string; why: string; stat: (d: Record<string, ChallengeProgress>) => string }

const CARDS: Card[] = [
  {
    id: 'capivarada',
    title: 'Capivarada',
    icon: 'escudo',
    desc: 'Dois lances parecem bons; um deles entrega o jogo. Ache o seguro.',
    why: 'Treina a checagem antes de mexer — o hábito que mais sobe rating até 1500.',
    stat: (d) => (d.capivarada?.total ? `${d.capivarada.ok}/${d.capivarada.total} certos, recorde de ${d.capivarada.best} seguidos` : 'Novo'),
  },
  {
    id: 'corrida',
    title: 'Corrida',
    icon: 'cronometro',
    desc: '3 minutos de puzzles cada vez mais difíceis. Acertos seguidos dão tempo extra.',
    why: 'Velocidade para reconhecer os padrões táticos.',
    stat: (d) => (d.corrida?.plays ? `Recorde ${d.corrida.best}, última ${d.corrida.last}` : 'Novo'),
  },
  {
    id: 'sobrevivencia',
    title: 'Sobrevivência',
    icon: 'coracao',
    desc: 'Sem relógio. Puzzles cada vez mais difíceis até o 3º erro.',
    why: 'Precisão: calcule com calma antes de mexer.',
    stat: (d) => (d.sobrevivencia?.plays ? `Recorde ${d.sobrevivencia.best}, última ${d.sobrevivencia.last}` : 'Novo'),
  },
  {
    id: 'converter',
    title: 'Converter a vantagem',
    icon: 'converter',
    desc: 'Você começa ganhando; mantenha a vantagem contra o computador.',
    why: 'Inclui posições das suas partidas em que a vitória escapou.',
    stat: (d) => (d.converter?.total ? `${d.converter.ok}/${d.converter.total} convertidas` : 'Novo'),
  },
  {
    id: 'ciclos',
    title: 'Ciclos',
    icon: 'ciclo',
    desc: 'Os mesmos 24 puzzles, refeitos cada vez mais rápido (método Woodpecker).',
    why: 'Repetição até o padrão virar reflexo.',
    stat: () => 'Seu conjunto fixo',
  },
  {
    id: 'visao',
    title: 'Visão do tabuleiro',
    icon: 'alvo',
    desc: '30 segundos para tocar nas casas pedidas (e4, c6, h3…).',
    why: 'Ler e imaginar lances sem esforço.',
    stat: (d) => {
      const w = d['visao-w']?.best ?? 0
      const b = d['visao-b']?.best ?? 0
      return w || b ? `Recorde: brancas ${w}, pretas ${b}` : 'Novo'
    },
  },
]

export default function Challenges() {
  const { modo } = useParams()
  if (modo === 'corrida' || modo === 'sobrevivencia') return <Rush key={modo} mode={modo} />
  if (modo === 'capivarada') return <BlunderCheck />
  if (modo === 'visao') return <Vision />
  if (modo === 'converter') return <Convert />
  if (modo === 'ciclos') return <Cycles />
  return <Hub />
}

function Hub() {
  const d = useStore((s) => s.desafios)
  const ciclos = useStore((s) => s.ciclos)
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Desafios</h1>
          <p className="muted">Treinos curtos e intensos: bons para aquecer antes de jogar ou para aproveitar 5 minutos livres.</p>
        </div>
      </header>
      <div className="challenge-list">
        {CARDS.map((c) => (
          <Link key={c.id} to={`/desafios/${c.id}`} className={'card challenge-card ch-' + c.id}>
            <span className="ch-icon">
              <Icon name={c.icon} size={28} />
            </span>
            <span className="ch-body">
              <strong>{c.title}</strong>
              <span className="ch-desc">{c.desc}</span>
              <span className="muted small ch-why">{c.why}</span>
              {(() => {
                const st = c.id === 'ciclos' ? (ciclos ? `Ciclo ${ciclos.cycle}, ${ciclos.idx} de ${ciclos.set.length} feitos` : 'Novo') : c.stat(d)
                return <span className={'ch-stat' + (st === 'Novo' ? ' new' : '')}>{st}</span>
              })()}
            </span>
            <Icon name="proximo" size={20} className="ch-go" />
          </Link>
        ))}
      </div>
    </div>
  )
}
