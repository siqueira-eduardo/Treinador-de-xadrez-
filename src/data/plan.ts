// Roteiro de estudo até 1500. Abaixo de 1500, a maioria das partidas é decidida por
// peças deixadas de graça e táticas simples — por isso tática é a prioridade número 1.
import type { DailyStats } from '../lib/store'

export type Phase = {
  id: number
  title: string
  range: [number, number]
  focus: string
  goals: string[]
  habits: string[]
}

export const PHASES: Phase[] = [
  {
    id: 1,
    title: 'Fase 1 — Parar de entregar peças',
    range: [0, 1000],
    focus: 'Segurança das peças e mates básicos.',
    goals: [
      'Antes de cada lance, conferir: a peça que vou mover fica protegida? Deixo alguma outra peça desprotegida?',
      'Dominar mate em 1, mate no corredor e os mates com dama e com duas torres.',
      'Seguir os princípios de abertura: centro, desenvolver cavalos e bispos, roque cedo.',
      'Táticas básicas: peça pendurada, garfo e cravada.',
    ],
    habits: ['Jogue partidas de 15+10 ou mais lentas — nada de bullet.', 'Analise cada derrota procurando o primeiro lance com "??".'],
  },
  {
    id: 2,
    title: 'Fase 2 — Ver as táticas do adversário',
    range: [1000, 1250],
    focus: 'Táticas de 2 lances e "o que meu adversário quer?".',
    goals: [
      'Pergunte a cada lance do adversário: o que ele ameaça? (xeques, capturas, ameaças)',
      'Táticas de 2 lances: garfo depois de xeque, ataque descoberto, eliminar o defensor, desvio.',
      'Finais de rei e peão: oposição e regra do quadrado.',
      'Repertório pequeno de aberturas (veja a aba Aberturas) até o 8º–10º lance.',
    ],
    habits: ['15–20 puzzles por dia, devagar — calcule até o fim antes de mexer.', 'Revise seus erros de partidas (modo "Meus erros").'],
  },
  {
    id: 3,
    title: 'Fase 3 — Calcular e converter',
    range: [1250, 1500],
    focus: 'Cálculo, planos simples e transformar vantagem em vitória.',
    goals: [
      'Puzzles de 3+ lances: calcule a linha inteira antes de jogar o primeiro lance.',
      'Finais de torre: Lucena (vencer) e Philidor (empatar).',
      'Com vantagem material: troque peças (não peões) e simplifique.',
      'Use o relógio: gaste tempo nos momentos críticos (trocas, xeques, sacrifícios).',
    ],
    habits: ['Jogue contra o bot um nível acima do seu.', 'Toda partida perdida vira treino: importe e analise.'],
  },
  {
    id: 4,
    title: 'Meta alcançada — Consolidar 1500+',
    range: [1500, 9999],
    focus: 'Manter a consistência e mirar o próximo degrau.',
    goals: [
      'Puzzles mais difíceis (1700+).',
      'Estudar partidas comentadas de mestres das suas aberturas.',
      'Finais de torre mais complexos e estruturas de peões.',
    ],
    habits: ['Mantenha a rotina de análise das próprias partidas.'],
  },
]

export function phaseFor(rating: number): Phase {
  return PHASES.find((p) => rating >= p.range[0] && rating < p.range[1]) ?? PHASES[PHASES.length - 1]
}

export type DailyTask = {
  id: string
  label: string
  target: number
  key: keyof DailyStats
  to: string
}

/** Tarefas do dia, ajustadas ao tempo disponível e à fase. */
export function dailyTasks(minutes: number, rating: number, opts: { courseDone?: boolean } = {}): DailyTask[] {
  const phase = phaseFor(rating).id
  const puzzles = minutes >= 60 ? 25 : minutes >= 40 ? 18 : 10
  const tasks: DailyTask[] = []
  // enquanto o curso não termina, uma aula por dia vem primeiro
  if (!opts.courseDone) tasks.push({ id: 'lesson', label: 'Fazer 1 aula do curso', target: 1, key: 'lessons', to: '/aulas' })
  tasks.push({ id: 'puzzles', label: `Resolver ${puzzles} puzzles`, target: puzzles, key: 'puzzlesOk', to: '/taticas' })
  tasks.push({ id: 'review', label: 'Revisar 3 erros antigos', target: 3, key: 'mistakes', to: '/taticas?modo=erros' })
  tasks.push({ id: 'calc', label: 'Calcular 3 linhas sem mexer', target: 3, key: 'calc', to: '/calculo' })
  if (minutes >= 40) {
    tasks.push({ id: 'game', label: 'Jogar 1 partida contra o bot', target: 1, key: 'games', to: '/jogar' })
    tasks.push({ id: 'analysis', label: 'Analisar 1 partida', target: 1, key: 'analyses', to: '/analise' })
  } else {
    tasks.push({ id: 'analysis', label: 'Analisar 1 partida sua', target: 1, key: 'analyses', to: '/analise' })
  }
  if (phase >= 2 || minutes >= 60) tasks.push({ id: 'opening', label: 'Treinar 2 linhas de abertura', target: 2, key: 'openings', to: '/aberturas' })
  tasks.push({ id: 'endgame', label: 'Praticar 1 final', target: 1, key: 'endgames', to: '/finais' })
  return tasks
}

export const THINKING_CHECKLIST = [
  'O que o lance do adversário ameaça? (xeques, capturas, ameaças)',
  'Tenho algum xeque, captura ou ameaça forte?',
  'Escolha um candidato e confira: depois dele, alguma peça minha fica desprotegida?',
  'Ao trocar peças, conte: quem fica com mais material no final?',
]
