// Finais essenciais até 1500. Você joga contra o Stockfish (força máxima) a partir da posição.
// Todas as posições foram verificadas com o motor.

export type EndgameGoal = 'mate' | 'promote' | 'draw'

export type EndgameLesson = {
  id: string
  title: string
  level: 'básico' | 'intermediário' | 'importante'
  fen: string
  goal: EndgameGoal
  /** Limite de lances seus para cumprir o objetivo */
  maxMoves: number
  intro: string
  steps: string[]
}

export const ENDGAMES: EndgameLesson[] = [
  {
    id: 'mate-dama',
    title: 'Mate com Dama e Rei',
    level: 'básico',
    fen: '8/8/8/3k4/8/8/8/Q3K3 w - - 0 1',
    goal: 'mate',
    maxMoves: 20,
    intro: 'O mate mais comum de todos. Se você não souber fazer, vai empatar partidas ganhas.',
    steps: [
      'Use a dama para "encaixotar" o rei: fique a um salto de cavalo de distância dele, diminuindo a caixa a cada lance.',
      'Quando o rei inimigo estiver na borda, PARE de apertar e traga seu rei para perto.',
      'Cuidado com o afogamento (empate!): sempre confira se o rei adversário tem algum lance.',
      'Com seu rei ajudando, dê o mate na borda.',
    ],
  },
  {
    id: 'mate-duas-torres',
    title: 'Mate com duas Torres (a "escada")',
    level: 'básico',
    fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1',
    goal: 'mate',
    maxMoves: 15,
    intro: 'As torres se revezam: uma corta a fileira, a outra dá xeque. O rei nem precisa ajudar.',
    steps: [
      'Uma torre corta o rei numa fileira (ou coluna); a outra dá xeque na seguinte, empurrando-o.',
      'Repita, alternando as torres, como uma escada, até a borda.',
      'Se o rei inimigo atacar uma torre, leve-a para o outro lado do tabuleiro (longe dele).',
    ],
  },
  {
    id: 'mate-torre',
    title: 'Mate com Torre e Rei',
    level: 'intermediário',
    fen: '8/8/8/3k4/8/8/8/R3K3 w - - 0 1',
    goal: 'mate',
    maxMoves: 30,
    intro: 'Mais difícil que o da dama: o rei precisa trabalhar junto com a torre.',
    steps: [
      'Corte o rei inimigo com a torre (uma coluna ou fileira).',
      'Aproxime seu rei, ficando em OPOSIÇÃO (de frente, com uma casa entre os reis).',
      'Quando os reis estiverem em oposição, dê xeque com a torre: o rei inimigo recua uma fileira.',
      'Se não houver oposição, faça um lance de espera com a torre (mantendo o corte).',
      'Repita até a borda e dê o mate.',
    ],
  },
  {
    id: 'peao-sexta',
    title: 'Rei e Peão: rei na frente do peão',
    level: 'básico',
    fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',
    goal: 'promote',
    maxMoves: 12,
    intro: 'Com o seu rei na 6ª fileira na frente do peão (que não seja de torre), a vitória é garantida, não importa quem joga.',
    steps: [
      'Seu rei abre caminho; o peão vem atrás.',
      'Ganhe a oposição: rei de frente para o rei inimigo com uma casa entre eles, sendo a vez DELE jogar.',
      'Cuidado com o afogamento quando o peão chegar à 7ª fileira.',
    ],
  },
  {
    id: 'oposicao-tempo',
    title: 'Oposição e lance de espera',
    level: 'intermediário',
    fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1',
    goal: 'promote',
    maxMoves: 20,
    intro: 'Os reis estão em oposição e é a SUA vez — normalmente isso seria ruim. Mas você tem um lance de peão de reserva!',
    steps: [
      'Jogue o peão uma casa só (e3): agora a vez é do adversário e você ganhou a oposição.',
      'O rei adversário é obrigado a ceder; o seu avança pelo lado (casas-chave para o peão em e3: d5, e5 e f5).',
      'Leve o rei às casas-chave ANTES de empurrar o peão.',
    ],
  },
  {
    id: 'oposicao-defesa',
    title: 'Defesa: segure o empate com a oposição',
    level: 'importante',
    fen: '8/8/4k3/8/4P3/4K3/8/8 b - - 0 1',
    goal: 'draw',
    maxMoves: 25,
    intro: 'Você está de pretas, com um peão a menos. Com a técnica certa é empate!',
    steps: [
      'Fique na frente do peão.',
      'Quando o rei branco avançar, tome a oposição (fique de frente, com uma casa entre os reis).',
      'Quando o peão chegar perto, recue o rei em linha reta para trás (não para o lado).',
      'Se o peão for para a 7ª fileira com xeque, vá para a casa em frente a ele: afogamento ou perda do peão.',
    ],
  },
  {
    id: 'regra-quadrado',
    title: 'Regra do quadrado',
    level: 'básico',
    fen: '8/8/8/1P3k2/8/8/8/7K w - - 0 1',
    goal: 'promote',
    maxMoves: 6,
    intro: 'Imagine um quadrado do peão até a casa de promoção. Se o rei inimigo não consegue entrar nele, o peão promove sozinho.',
    steps: [
      'Desenhe o quadrado: do peão (b5) até b8 e para o lado (e5–e8).',
      'O rei preto em f5 está FORA do quadrado: empurre o peão sem perder tempo!',
      'Depois de promover, você tem dama contra rei: vitória.',
    ],
  },
  {
    id: 'lucena',
    title: 'Posição de Lucena: "construir a ponte"',
    level: 'importante',
    fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
    goal: 'promote',
    maxMoves: 20,
    intro: 'O final de torres mais importante para vencer. O peão está na 7ª e o seu rei na frente dele, mas preso.',
    steps: [
      'Afaste o rei inimigo com um xeque na coluna d (Rd1+) para liberar o caminho.',
      'Leve a torre para a 4ª fileira (Rd4!): esta é a "ponte".',
      'Saia com o rei; quando a torre inimiga der xeques, aproxime o rei e bloqueie com a sua torre na 4ª fileira.',
      'Promova o peão.',
    ],
  },
  {
    id: 'philidor',
    title: 'Posição de Philidor: defesa na 3ª fileira',
    level: 'importante',
    fen: '4k3/7R/1r6/3KP3/8/8/8/8 b - - 0 1',
    goal: 'draw',
    maxMoves: 25,
    intro: 'O final de torres mais importante para empatar. Você está de pretas, com um peão a menos.',
    steps: [
      'Mantenha seu rei na frente do peão.',
      'Deixe a torre na sua 3ª fileira (a 6ª fileira do tabuleiro) para impedir o rei branco de avançar.',
      'Quando o peão avançar para e6, a torre vai para a 1ª fileira e dá xeques por trás: o rei branco não tem onde se esconder.',
    ],
  },
]

export const GOAL_LABEL: Record<EndgameGoal, string> = {
  mate: 'Dê xeque-mate',
  promote: 'Promova o peão (e mantenha a vantagem)',
  draw: 'Segure o empate',
}
