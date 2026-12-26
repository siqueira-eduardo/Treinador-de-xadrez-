// Curso "Rumo aos 1500": aulas curtas e interativas, na ordem do roteiro.
// Cada aula: explicação com tabuleiro, demonstração, exercícios ("sua vez") e prática com
// puzzles reais do tema. Texto aceita **negrito**.

export type TextStep = {
  kind: 'text'
  title: string
  body: string[]
  fen?: string
  /** lances (SAN) a partir de `fen` (ou da posição inicial) para montar a posição */
  setup?: string[]
  /** setas: 'e2e4' (verde), 'e2e4:r' (vermelha), 'e2e4:b' (azul), 'e2e4:y' (amarela) */
  arrows?: string[]
  /** casas destacadas: 'e5:r' / 'e5:g' / 'e5:y' */
  marks?: string[]
  flip?: boolean
}

export type DemoStep = {
  kind: 'demo'
  title: string
  intro: string
  fen?: string
  setup?: string[]
  /** lances em SAN */
  moves: string[]
  /** explicação de cada lance */
  notes: string[]
  flip?: boolean
}

export type TryStep = {
  kind: 'try'
  title: string
  prompt: string
  fen?: string
  setup?: string[]
  /** solução em SAN: seus lances nos índices pares, respostas do adversário nos ímpares */
  solution: string[]
  /** outros primeiros lances que também valem (SAN) */
  accept?: string[]
  /** aceita qualquer lance que o motor avalie até N centipeões pior que a solução */
  tolerance?: number
  hint: string
  success: string
}

export type PracticeStep = {
  kind: 'practice'
  title: string
  intro: string
  /** tema do banco de puzzles */
  theme: string
  count: number
}

export type LessonStep = TextStep | DemoStep | TryStep | PracticeStep

export type Lesson = {
  id: string
  module: number
  title: string
  /** frase curta para a lista */
  short: string
  goal: string
  steps: LessonStep[]
  summary: string[]
  /** links para outras áreas no fim da aula */
  links?: { to: string; label: string }[]
}

export const MODULES = [
  { id: 1, title: 'Módulo 1 — Parar de entregar peças', range: 'até 1000', desc: 'Segurança das peças, mates básicos e o primeiro tipo de tática: o garfo.' },
  { id: 2, title: 'Módulo 2 — Ver as táticas', range: '1000 a 1250', desc: 'O que o adversário quer, cravadas, espetos, descobertos, o defensor e finais de peões.' },
  { id: 3, title: 'Módulo 3 — Calcular e converter', range: '1250 a 1500', desc: 'Mate em 2, sacrifícios, lance intermediário e peões passados.' },
]

export const LESSONS: Lesson[] = [
  // ───────────── Módulo 1 ─────────────
  {
    id: 'pecas-penduradas',
    module: 1,
    title: 'Peças penduradas',
    short: 'Valores das peças, peça sem defesa e como contar atacantes e defensores.',
    goal: 'Parar de entregar peças de graça — e aprender a pegar as que o adversário entrega.',
    steps: [
      {
        kind: 'text',
        title: 'Quanto vale cada peça',
        body: [
          'Para saber se uma troca é boa, conte pontos: **peão 1, cavalo 3, bispo 3, torre 5, dama 9**. O rei não tem preço: perdê-lo é perder a partida.',
          'Trocar cavalo por bispo é igual. Dar uma torre por um cavalo é perder 2 pontos — isso se chama **perder a qualidade**.',
        ],
      },
      {
        kind: 'text',
        title: 'O que é uma peça pendurada',
        body: [
          'Uma peça está **pendurada** quando está atacada e **ninguém a defende**. O adversário pode capturá-la de graça.',
          'Aqui, o cavalo preto em d5 está atacado pela torre branca e não tem defensor. As brancas jogam Rxd5 e ganham 3 pontos.',
          'Abaixo de 1000 de rating, a maioria das partidas é decidida assim: alguém deixa uma peça pendurada e o outro percebe — ou não.',
        ],
        fen: '2r3k1/5ppp/8/3n4/8/7P/5PP1/3R2K1 w - - 0 1',
        arrows: ['d1d5:r'],
        marks: ['d5:r'],
      },
      {
        kind: 'try',
        title: 'Sua vez: ache a peça de graça',
        prompt: 'As brancas jogam. Uma peça preta está pendurada. Capture-a.',
        fen: '5rk1/pb3ppp/3q4/8/8/1Q6/5PPP/5RK1 w - - 0 1',
        solution: ['Qxb7'],
        hint: 'Procure as peças pretas que ninguém defende. A dama alcança longe pela coluna b.',
        success: 'Isso! O bispo de b7 estava atacado pela dama e não tinha nenhum defensor.',
      },
      {
        kind: 'text',
        title: 'Contar atacantes e defensores',
        body: [
          'Quando a peça está defendida, conte: **quantas peças atacam** e **quantas defendem**. Se os atacantes são mais, a captura costuma ganhar material.',
          'Aqui, o peão de e5 é atacado por **dois** cavalos brancos e defendido por **um** cavalo preto. Nxe5 Nxe5 Nxe5: as brancas ficam com um peão a mais.',
          'Atenção ao valor: capturar um peão defendido com a dama perde a dama! Capture primeiro com a peça **mais barata**.',
        ],
        fen: '6k1/5ppp/2n5/4p3/2N5/5N2/5PPP/6K1 w - - 0 1',
        arrows: ['f3e5', 'c4e5', 'c6e5:r'],
        marks: ['e5:y'],
      },
      {
        kind: 'try',
        title: 'Sua vez: dois contra um',
        prompt: 'O peão de e5 tem dois atacantes e um defensor. Ganhe-o.',
        fen: '6k1/5ppp/2n5/4p3/2N5/5N2/5PPP/6K1 w - - 0 1',
        solution: ['Nfxe5'],
        accept: ['Ncxe5'],
        hint: 'Capture o peão com um dos cavalos. Se as pretas recapturarem, o outro cavalo recaptura.',
        success: 'Dois atacantes contra um defensor: o peão cai. Se ...Nxe5, o outro cavalo recaptura e você fica com um peão a mais.',
      },
      {
        kind: 'practice',
        title: 'Prática: peças penduradas',
        intro: 'Puzzles reais em que alguém deixou uma peça sem defesa. Ache-a!',
        theme: 'hangingPiece',
        count: 5,
      },
    ],
    summary: [
      'Valores: peão 1, cavalo 3, bispo 3, torre 5, dama 9.',
      'Antes de CADA lance, pergunte: alguma peça minha ficou sem defesa? Alguma do adversário está de graça?',
      'Conte atacantes e defensores antes de capturar.',
      'Capture com a peça mais barata primeiro.',
    ],
  },

  {
    id: 'mate-em-1',
    module: 1,
    title: 'Mate em 1',
    short: 'Xeque-mate, afogamento e os dois padrões mais comuns.',
    goal: 'Reconhecer os padrões de mate mais comuns e nunca mais deixar um mate em 1 passar.',
    steps: [
      {
        kind: 'text',
        title: 'Xeque, xeque-mate e afogamento',
        body: [
          '**Xeque**: o rei está atacado. **Xeque-mate**: está atacado e não tem como escapar.',
          'O rei escapa de três jeitos: **fugindo**, **bloqueando** o xeque ou **capturando** a peça que dá xeque. Antes de dar um xeque, confira os três.',
          'Cuidado com o **afogamento**: se o rei não está em xeque e o lado que joga não tem nenhum lance legal, é empate.',
        ],
        fen: '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1',
        marks: ['h8:r', 'g7:g'],
      },
      {
        kind: 'text',
        title: 'A dama protegida',
        body: [
          'O padrão mais comum: a **dama encosta no rei** e é **protegida** por outra peça. O rei não pode capturá-la.',
          'No diagrama, a dama em g7 é protegida pelo rei branco: o rei preto não tem para onde ir.',
          'Procure casas ao lado do rei inimigo que a sua dama alcança e que outra peça sua protege.',
        ],
        fen: '7k/6Q1/5K2/8/8/8/8/8 b - - 0 1',
        arrows: ['f6g7:b'],
        marks: ['h8:r'],
      },
      {
        kind: 'try',
        title: 'Sua vez: mate com a dama',
        prompt: 'Mate em 1. O bispo já olha para uma casa ao lado do rei preto.',
        fen: '5rk1/5p1p/6pQ/8/8/8/1B3PPP/6K1 w - - 0 1',
        solution: ['Qg7#'],
        hint: 'A dama pode encostar no rei se outra peça proteger a casa. Siga a grande diagonal do bispo.',
        success: 'Xeque-mate! A dama em g7 é protegida pelo bispo de b2: o rei não pode capturá-la nem fugir.',
      },
      {
        kind: 'text',
        title: 'O rei na beirada',
        body: [
          'Uma torre dá mate quando o rei está na **beirada** do tabuleiro e outra peça fecha as fugas.',
          'Aqui, o rei branco em h6 tira g7 e h7 do rei preto. Ra8 dá xeque na 8ª fileira inteira: mate.',
        ],
        fen: '7k/8/7K/8/8/8/8/R7 w - - 0 1',
        arrows: ['a1a8'],
        marks: ['g7:r', 'h7:r'],
      },
      {
        kind: 'try',
        title: 'Sua vez: mate com a torre',
        prompt: 'Mate em 1. O rei branco já fecha as fugas da 7ª fileira.',
        fen: '6k1/8/6K1/8/8/8/8/1R6 w - - 0 1',
        solution: ['Rb8#'],
        hint: 'Leve a torre para a última fileira.',
        success: 'Mate! O rei branco controla f7, g7 e h7, e a torre toma a 8ª fileira inteira.',
      },
      {
        kind: 'practice',
        title: 'Prática: mate em 1',
        intro: 'Ache o xeque-mate. Confira as três saídas do rei antes de jogar.',
        theme: 'mateIn1',
        count: 5,
      },
    ],
    summary: [
      'Xeque-mate = atacado e sem saída: fugir, bloquear ou capturar.',
      'Dama encostada no rei + protegida = o mate mais comum.',
      'Rei na beirada + torre na fileira dele = mate, se as fugas estiverem fechadas.',
      'Se o adversário não tem lance e não está em xeque, é empate (afogamento).',
    ],
  },

  {
    id: 'mate-corredor',
    module: 1,
    title: 'Mate no corredor',
    short: 'O rei preso atrás dos próprios peões — no ataque e na defesa.',
    goal: 'Dar e evitar o mate no corredor, um dos que mais decidem partidas até 1500.',
    steps: [
      {
        kind: 'text',
        title: 'O rei sem saída',
        body: [
          'O rei rocado atrás dos próprios peões (f7, g7, h7) não tem casa de fuga. Uma torre ou dama na última fileira dá **mate no corredor**.',
          'Aqui, Rd8 é mate: os peões pretos prendem o próprio rei.',
        ],
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        arrows: ['d1d8'],
        marks: ['f7:r', 'g7:r', 'h7:r'],
      },
      {
        kind: 'try',
        title: 'Sua vez: duas torres contra uma',
        prompt: 'Mate em 2. As torres brancas estão dobradas na coluna e.',
        fen: '1r4k1/5ppp/8/8/8/4R3/5PPP/4R1K1 w - - 0 1',
        solution: ['Re8+', 'Rxe8', 'Rxe8#'],
        hint: 'Dê xeque na última fileira. Se a torre preta capturar, a outra torre recaptura.',
        success: 'Mate no corredor! A torre preta só podia defender a última fileira uma vez.',
      },
      {
        kind: 'text',
        title: 'Como se defender',
        body: [
          'Faça **luft** (uma casa de fuga): um lance de peão como h3 ou g3 (h6 ou g6 de pretas) quando tiver um tempo livre depois do roque.',
          'Não tire a última torre da primeira fileira se o rei ainda não tem casa de fuga.',
          'Antes de mover uma peça que defende a primeira fileira, pergunte: "e se ele der xeque ali?"',
        ],
        fen: '6k1/5pp1/7p/8/8/7P/5PP1/3R2K1 w - - 0 1',
        marks: ['h3:g', 'h6:g', 'h2:g', 'h7:g'],
      },
      {
        kind: 'try',
        title: 'Sua vez: calcule a troca',
        prompt: 'As damas estão frente a frente. Calcule a troca até o fim.',
        fen: '3q1rk1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1',
        solution: ['Qxd8', 'Rxd8', 'Rxd8#'],
        hint: 'Capture a dama. Se a torre recapturar, a última fileira fica sem defesa.',
        success: 'A torre preta saiu de f8 para recapturar e o rei ficou sem fuga: mate no corredor. Se as pretas virem o mate e não recapturarem, você ficou com uma dama a mais.',
      },
      {
        kind: 'practice',
        title: 'Prática: mate no corredor',
        intro: 'Procure reis presos atrás dos próprios peões.',
        theme: 'backRankMate',
        count: 5,
      },
    ],
    summary: [
      'Rei sem casa de fuga atrás dos peões = perigo de mate no corredor.',
      'Ataque: torre ou dama na última fileira; se houver um defensor, dobre as torres ou tire o defensor.',
      'Defesa: faça luft (h3/h6) quando tiver um tempo livre.',
    ],
  },

  {
    id: 'ataque-f7',
    module: 1,
    title: 'O ponto fraco f7',
    short: 'Mate do Pastor, como se defender e como atacar f2/f7.',
    goal: 'Entender por que f7 e f2 são os pontos fracos da abertura — e nunca mais levar o Mate do Pastor.',
    steps: [
      {
        kind: 'text',
        title: 'Defendido só pelo rei',
        body: [
          'No começo da partida, **f7** (das pretas) e **f2** (das brancas) são defendidos **só pelo rei**. É ali que acontecem os mates rápidos.',
          'O Mate do Pastor (bispo em c4 + dama em h5 ou f3, mirando f7) ganha muitas partidas abaixo de 800.',
        ],
        setup: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'],
        arrows: ['c4f7'],
        marks: ['f7:r'],
      },
      {
        kind: 'demo',
        title: 'Como o Mate do Pastor acontece',
        intro: 'Veja os lances. Repare em quantas peças brancas miram f7.',
        moves: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'],
        notes: [
          'As brancas abrem caminho para a dama e o bispo.',
          'As pretas respondem no centro.',
          'O bispo mira f7.',
          'Desenvolvimento normal…',
          'A dama também mira f7 (e ataca e5). Agora são DUAS peças contra f7, defendido só pelo rei.',
          '…mas este lance é um erro: ele ataca a dama, porém não defende f7.',
          'Xeque-mate. A dama é protegida pelo bispo de c4.',
        ],
      },
      {
        kind: 'try',
        title: 'Sua vez: defenda!',
        prompt: 'As pretas jogam. As brancas ameaçam Qxf7#. Defenda.',
        setup: ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5'],
        solution: ['g6'],
        accept: ['Qe7', 'Qf6', 'Nh6'],
        hint: 'Um peão pode bloquear a diagonal da dama, atacando-a. Ou a sua dama pode defender f7.',
        success: '...g6 defende e ainda ataca a dama: ela vai ter de sair de novo. (...Qe7, ...Qf6 e ...Nh6 também evitam o mate.)',
      },
      {
        kind: 'try',
        title: 'Sua vez: a ameaça pela coluna f',
        prompt: 'As pretas jogam. A dama agora mira f7 de f3: a ameaça é Qxf7#. Defenda.',
        setup: ['e4', 'e5', 'Bc4', 'Nc6', 'Qf3'],
        solution: ['Nf6'],
        tolerance: 80,
        hint: 'Desenvolva uma peça que feche a coluna f, entre a dama e o peão de f7.',
        success: 'Defendido! O lance mais natural é ...Nf6: o cavalo se desenvolve e fecha a coluna f ao mesmo tempo. As brancas gastaram tempo com a dama, e você saiu na frente.',
      },
      {
        kind: 'practice',
        title: 'Prática: ataque em f2/f7',
        intro: 'Puzzles em que o ponto fraco f2 ou f7 é a chave.',
        theme: 'attackingF2F7',
        count: 5,
      },
    ],
    summary: [
      'f7 e f2 são os pontos fracos da abertura: defendidos só pelo rei.',
      'Contra bispo em c4 + dama em h5: ...g6 (ou ...Qe7). Contra a dama em f3: ...Nf6.',
      'Não tire a sua dama cedo para "caçar" mate: um bom adversário vai atacá-la com ganho de tempo.',
    ],
    links: [{ to: '/aberturas', label: 'Aula de abertura: defesa contra o Mate do Pastor' }],
  },

  {
    id: 'garfo',
    module: 1,
    title: 'Garfo',
    short: 'Um ataque a duas peças ao mesmo tempo. O cavalo é o mestre.',
    goal: 'Ver e aplicar garfos — a tática que mais ganha material até 1500.',
    steps: [
      {
        kind: 'text',
        title: 'Duas peças atacadas, uma salva',
        body: [
          '**Garfo**: uma peça ataca duas (ou mais) ao mesmo tempo. O adversário só consegue salvar uma.',
          'O cavalo é o rei dos garfos: ele ataca em "L", pula por cima das outras peças e não pode ser bloqueado. Os melhores alvos: **rei, dama e torres**.',
        ],
        fen: 'r3k3/2N5/8/8/8/8/8/4K3 b - - 0 1',
        arrows: ['c7e8:r', 'c7a8:r'],
      },
      {
        kind: 'demo',
        title: 'Xeque + ataque',
        intro: 'O garfo mais forte vem com xeque: o adversário é obrigado a cuidar do rei.',
        fen: '2r3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1',
        moves: ['Ne7+', 'Kf8', 'Nxc8'],
        notes: ['Xeque no rei e ataque à torre ao mesmo tempo.', 'O rei precisa sair do xeque…', '…e a torre cai.'],
      },
      {
        kind: 'try',
        title: 'Sua vez: garfo de cavalo',
        prompt: 'As brancas jogam e ganham a dama.',
        fen: '2r3k1/3q1p1p/8/8/4N3/8/5PPP/4R1K1 w - - 0 1',
        solution: ['Nf6+'],
        hint: 'O cavalo pode dar xeque e, da mesma casa, atacar a dama.',
        success: 'Garfo! O cavalo em f6 dá xeque e ataca a dama de d7. Depois que o rei sair, Nxd7.',
      },
      {
        kind: 'text',
        title: 'Garfos de peão (e de outras peças)',
        body: [
          'Peões, bispos, torres e a dama também dão garfo. O **garfo de peão** é traiçoeiro: o peão vale 1 e ataca duas peças que valem 3 ou mais.',
          'Para achar garfos: procure **duas peças sem defesa** ou o **rei + uma peça valiosa**, e pergunte "qual peça minha ataca as duas ao mesmo tempo?".',
        ],
        fen: '4k3/8/8/2n1b3/3P4/8/8/4K3 b - - 0 1',
        arrows: ['d4c5:r', 'd4e5:r'],
        marks: ['d4:g'],
      },
      {
        kind: 'try',
        title: 'Sua vez: garfo de peão',
        prompt: 'Ganhe uma peça com um peão.',
        fen: '6k1/pp3ppp/8/2b1n3/8/2PP4/PP3PPP/3R2K1 w - - 0 1',
        solution: ['d4'],
        hint: 'Um peão avança e ataca o bispo e o cavalo ao mesmo tempo. Ele está protegido?',
        success: 'O peão em d4 ataca c5 e e5. Se ...Bxd4, cxd4 recaptura e o cavalo continua atacado: uma peça cai de qualquer jeito.',
      },
      {
        kind: 'practice',
        title: 'Prática: garfos',
        intro: 'Procure o rei e as peças valiosas — e a peça que ataca duas ao mesmo tempo.',
        theme: 'fork',
        count: 5,
      },
    ],
    summary: [
      'Garfo = ataque duplo. O adversário só salva uma peça.',
      'Cavalos dão os garfos mais difíceis de ver: treine o "L".',
      'Procure rei + dama, rei + torre e peças sem defesa.',
      'Xeque + ataque é o garfo mais forte.',
    ],
  },

  // ───────────── Módulo 2 ─────────────
  {
    id: 'ameaca',
    module: 2,
    title: 'O que o adversário quer?',
    short: 'A pergunta que mais ganha pontos: ver a ameaça antes de jogar.',
    goal: 'Criar o hábito de ver xeques, capturas e ameaças do adversário antes do seu lance.',
    steps: [
      {
        kind: 'text',
        title: 'A pergunta mais importante',
        body: [
          'Depois de cada lance do adversário, pergunte: **"o que ele quer?"**. Procure os xeques, as capturas e as ameaças **dele**.',
          'Só depois pense no seu plano. Muitos erros vêm de jogar "o seu lance" ignorando a ameaça do outro.',
          'Aqui, a dama e o bispo pretos miram g2: a ameaça é ...Qxg2#.',
        ],
        fen: '4r1k1/pb3ppp/1p6/6q1/8/2N5/PP3PPP/3Q1RK1 w - - 0 1',
        arrows: ['b7g2:r', 'g5g2:r'],
        marks: ['g2:r'],
      },
      {
        kind: 'try',
        title: 'Sua vez: defenda',
        prompt: 'As pretas ameaçam ...Qxg2#. Defenda sem perder material.',
        fen: '4r1k1/pb3ppp/1p6/6q1/8/2N5/PP3PPP/3Q1RK1 w - - 0 1',
        solution: ['f3'],
        accept: ['g3'],
        tolerance: 100,
        hint: 'A dama sozinha não dá mate em g2: quem a apoia é o bispo de b7. Feche a diagonal dele com um peão.',
        success: 'Ameaça neutralizada! O melhor é f3: o bispo não enxerga mais g2 e o rei defende a casa. (g3 também evita o mate, mas abre buracos em volta do rei.) Cuidado com "defesas" que entregam peça: Ne4? também bloqueia, mas ...Bxe4 ganha o cavalo.',
      },
      {
        kind: 'text',
        title: 'Os 3 tipos de lance do adversário',
        body: [
          '**Xeques**: o rei tem de responder — e às vezes o xeque é seguido de um garfo.',
          '**Capturas**: o que ele pode pegar? Está defendido?',
          '**Ameaças**: o que ele faz no próximo lance se você não reagir? (Mate, garfo, peça atacada…)',
          'Leve 5 segundos por lance para essa checagem. Ela vale mais que qualquer abertura decorada.',
        ],
      },
      {
        kind: 'try',
        title: 'Sua vez: veja a ameaça',
        prompt: 'As pretas jogam. O cavalo branco acabou de pular para b5. O que ele quer? Defenda.',
        setup: ['d4', 'd5', 'Bf4', 'Nf6', 'Nc3', 'e6', 'Nb5'],
        solution: ['Na6'],
        tolerance: 80,
        hint: 'O cavalo e o bispo de f4 miram c7. De lá, o cavalo daria um garfo no rei e na torre.',
        success: 'Você viu a ameaça: Nxc7+, com garfo no rei e na torre de a8. O melhor é ...Na6, que desenvolve e defende c7. (...Bb4+ primeiro também serve: ganha tempo com xeque.)',
      },
      {
        kind: 'practice',
        title: 'Prática: lances defensivos',
        intro: 'Nestes puzzles, o certo é defender. Veja primeiro o que o adversário ameaça.',
        theme: 'defensiveMove',
        count: 5,
      },
    ],
    summary: [
      'Depois de cada lance do adversário: quais são os xeques, capturas e ameaças DELE?',
      'Defenda ganhando tempo quando der (bloquear atacando).',
      'Só depois de checar a segurança, siga o seu plano.',
    ],
    links: [{ to: '/calculo', label: 'Treinar o método de cálculo' }],
  },

  {
    id: 'cravada',
    module: 2,
    title: 'Cravada',
    short: 'A peça que não pode (ou não deve) se mexer.',
    goal: 'Criar cravadas e explorar peças cravadas.',
    steps: [
      {
        kind: 'text',
        title: 'Presa na frente do rei',
        body: [
          '**Cravada**: uma peça não pode se mexer porque exporia uma peça mais valiosa atrás dela.',
          'Cravada **absoluta**: atrás está o rei — mover a peça é ilegal. Cravada **relativa**: atrás está a dama ou uma torre — mover é legal, mas perde material.',
          'Só bispos, torres e damas cravam: são as peças de longo alcance.',
        ],
        fen: '4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1',
        arrows: ['b5e8:r'],
        marks: ['c6:r'],
      },
      {
        kind: 'text',
        title: 'Ataque a peça cravada',
        body: [
          'Uma peça cravada é um alvo parado: ataque-a de novo, de preferência com um **peão**.',
          'Aqui, o cavalo de c6 está cravado no rei. Com d4–d5, o peão ataca um cavalo que não pode fugir.',
        ],
        fen: '4k3/8/2n5/1B6/3P4/8/8/4K3 w - - 0 1',
        arrows: ['b5e8:r', 'd4d5'],
        marks: ['c6:y'],
      },
      {
        kind: 'try',
        title: 'Sua vez: ganhe a peça cravada',
        prompt: 'O cavalo de e5 está cravado no rei. Ganhe-o.',
        fen: '4k3/5ppp/3p4/4n3/8/8/5PPP/4R1K1 w - - 0 1',
        solution: ['f4'],
        hint: 'Ataque a peça cravada com um peão.',
        success: 'O cavalo não pode sair de e5 (deixaria o rei em xeque). O peão o captura no próximo lance.',
      },
      {
        kind: 'try',
        title: 'Sua vez: crave a dama',
        prompt: 'O rei e a dama pretos estão na mesma diagonal. Ganhe a dama.',
        fen: '4r2k/p6p/6p1/4q3/8/2P4P/5BP1/3Q2K1 w - - 0 1',
        solution: ['Bd4'],
        hint: 'Coloque o bispo na diagonal do rei e da dama, protegido por um peão.',
        success: 'A dama está cravada: não pode sair da diagonal. O melhor que as pretas têm é ...Qxd4+, e cxd4 recaptura: dama por bispo.',
      },
      {
        kind: 'practice',
        title: 'Prática: cravadas',
        intro: 'Procure duas peças inimigas na mesma linha.',
        theme: 'pin',
        count: 5,
      },
    ],
    summary: [
      'Cravada absoluta (rei atrás): a peça não pode se mexer. Relativa (dama/torre atrás): pode, mas perde material.',
      'Ataque a peça cravada com peões.',
      'Duas peças inimigas na mesma coluna, fileira ou diagonal: é ali que mora a cravada.',
      'Cuidado com cravadas no SEU rei: desfaça-as antes que virem problema.',
    ],
  },

  {
    id: 'espeto',
    module: 2,
    title: 'Espeto',
    short: 'A cravada ao contrário: a peça da frente sai e a de trás cai.',
    goal: 'Reconhecer espetos com torre e com bispo.',
    steps: [
      {
        kind: 'text',
        title: 'A peça valiosa na frente',
        body: [
          '**Espeto** é a cravada ao contrário: a peça **mais valiosa está na frente**. Ela é atacada, sai, e a de trás cai.',
          'O espeto mais comum: xeque no rei com uma torre ou um bispo, e atrás do rei está a dama ou uma torre.',
        ],
        fen: '3q4/8/8/3k4/8/8/8/3RK3 b - - 0 1',
        arrows: ['d1d5:r', 'd5d8:y'],
      },
      {
        kind: 'try',
        title: 'Sua vez: espeto com torre',
        prompt: 'Ganhe a dama com um espeto.',
        fen: '8/2k3q1/8/8/8/8/5PPP/R5K1 w - - 0 1',
        solution: ['Ra7+'],
        hint: 'Dê xeque com a torre na fileira em que estão o rei e a dama.',
        success: 'Espeto! O rei tem de sair da 7ª fileira e a torre captura a dama em g7.',
      },
      {
        kind: 'try',
        title: 'Sua vez: espeto com bispo',
        prompt: 'Ganhe a torre preta.',
        fen: '2r5/pp6/8/5k2/8/8/PP3P1P/5BK1 w - - 0 1',
        solution: ['Bh3+'],
        hint: 'Dê xeque no rei pela diagonal em que também está a torre.',
        success: 'O bispo em h3 dá xeque; quando o rei sair da diagonal, Bxc8.',
      },
      {
        kind: 'practice',
        title: 'Prática: espetos',
        intro: 'Procure reis e damas alinhados com as suas peças de longo alcance.',
        theme: 'skewer',
        count: 5,
      },
    ],
    summary: [
      'Espeto: a peça da frente é a mais valiosa; quando ela sai, a de trás cai.',
      'Xeque + peça atrás do rei = espeto.',
      'Defesa: não deixe rei e dama (ou rei e torre) na mesma linha que uma peça inimiga de longo alcance alcança.',
    ],
  },

  {
    id: 'descoberto',
    module: 2,
    title: 'Ataque descoberto',
    short: 'Mova uma peça e revele o ataque da que estava atrás.',
    goal: 'Usar ataques descobertos, xeques descobertos e xeques duplos.',
    steps: [
      {
        kind: 'text',
        title: 'Duas ameaças num lance',
        body: [
          '**Ataque descoberto**: você move uma peça e **revela** o ataque de outra que estava atrás dela. São duas ameaças num lance só.',
          '**Xeque descoberto**: a peça revelada dá xeque. A peça que se moveu fica livre para capturar qualquer coisa — até a dama.',
          '**Xeque duplo**: as duas dão xeque. A única defesa é mover o rei.',
        ],
        fen: '4k3/8/8/8/4B3/8/8/K3R3 w - - 0 1',
        arrows: ['e1e8:r', 'e4b7:b'],
      },
      {
        kind: 'demo',
        title: 'O xeque descoberto ganha a dama',
        intro: 'A torre em e1 está "escondida" atrás do bispo. Veja o que acontece quando o bispo sai.',
        fen: '1r2k3/1q3ppp/8/8/4B3/8/5PPP/4R1K1 w - - 0 1',
        moves: ['Bxb7+', 'Kf8', 'Bf3'],
        notes: [
          'O bispo captura a dama e, ao sair da coluna e, revela o xeque da torre. A torre de b8 defendia b7, mas as pretas não têm tempo de recapturar.',
          'O rei é obrigado a sair do xeque…',
          '…e o bispo volta em segurança. As brancas ganharam a dama de graça.',
        ],
      },
      {
        kind: 'try',
        title: 'Sua vez: descoberto com xeque',
        prompt: 'O cavalo está bloqueando a coluna d. Ganhe a dama preta.',
        fen: '6k1/pb1q1ppp/1p6/3N4/8/8/5PPP/3Q2K1 w - - 0 1',
        solution: ['Nf6+'],
        hint: 'Mova o cavalo dando xeque: assim as pretas não têm tempo de salvar a dama (nem de capturar a sua).',
        success: 'Xeque do cavalo e, ao mesmo tempo, a dama branca ataca a dama preta. Se ...gxf6, Qxd7; se o rei sair, o próprio cavalo captura em d7. (Sem xeque, as pretas trocariam damas com ...Qxd1+.)',
      },
      {
        kind: 'practice',
        title: 'Prática: ataques descobertos',
        intro: 'Procure peças suas alinhadas com alvos, com uma peça no meio.',
        theme: 'discoveredAttack',
        count: 5,
      },
    ],
    summary: [
      'Peça na frente de uma peça de longo alcance = canhão carregado.',
      'Mova a peça da frente com uma ameaça (de preferência xeque): são dois ataques num lance.',
      'Xeque descoberto: a peça que sai pode capturar qualquer coisa.',
      'Xeque duplo: só o rei pode se mexer.',
    ],
  },

  {
    id: 'defensor',
    module: 2,
    title: 'Eliminar o defensor',
    short: 'Se uma peça ou casa tem um só defensor, tire-o.',
    goal: 'Encontrar o defensor único e eliminá-lo.',
    steps: [
      {
        kind: 'text',
        title: 'Quem segura?',
        body: [
          'Se uma peça (ou uma casa importante) está **defendida uma vez só**, capture ou expulse o **defensor**. Aí ela fica sem proteção.',
          'Aqui, a dama e o cavalo brancos atacam h7. Quem defende? O rei e o **cavalo de f6**. Se o cavalo sumir, vem Qxh7#.',
        ],
        fen: 'r1b2rk1/ppq2ppp/5n2/6N1/8/3Q4/PB3PPP/R4RK1 w - - 0 1',
        arrows: ['d3h7:r', 'g5h7:r', 'f6h7:b', 'b2f6:y'],
        marks: ['h7:r', 'f6:y'],
      },
      {
        kind: 'try',
        title: 'Sua vez: elimine o defensor',
        prompt: 'Elimine o defensor de h7.',
        fen: 'r1b2rk1/ppq2ppp/5n2/6N1/8/3Q4/PB3PPP/R4RK1 w - - 0 1',
        solution: ['Bxf6'],
        hint: 'Capture o cavalo de f6 com o bispo.',
        success: 'Sem o cavalo de f6, a ameaça Qxh7# não tem defesa boa: se ...gxf6, vem Qxh7#. Você ganha no mínimo uma peça.',
      },
      {
        kind: 'try',
        title: 'Sua vez: quem defende o bispo?',
        prompt: 'O bispo de d5 está atacado pela torre, mas defendido. Ganhe uma peça.',
        fen: '6k1/pp3ppp/5n2/3b2B1/8/8/PP3PPP/3R2K1 w - - 0 1',
        solution: ['Bxf6', 'gxf6', 'Rxd5'],
        hint: 'Só o cavalo de f6 defende o bispo. Dá para capturá-lo?',
        success: 'O defensor saiu e o bispo ficou de graça. Repare na ordem: Rxd5 direto perderia a torre por um bispo (...Nxd5).',
      },
      {
        kind: 'practice',
        title: 'Prática: eliminar o defensor',
        intro: 'Pergunte sempre: quem defende esta peça ou esta casa?',
        theme: 'capturingDefender',
        count: 5,
      },
    ],
    summary: [
      'Defensor único = alvo. Capture-o, expulse-o ou desvie-o.',
      'Pergunte sempre: "quem defende esta peça (ou esta casa)?"',
      'Um padrão comum: além do rei, só o cavalo de f6 (ou f3) defende h7 (ou h2).',
    ],
  },

  {
    id: 'final-peoes',
    module: 2,
    title: 'Finais de peões',
    short: 'Regra do quadrado e oposição.',
    goal: 'Saber quando um peão passa e como o rei ajuda a promover.',
    steps: [
      {
        kind: 'text',
        title: 'A regra do quadrado',
        body: [
          'Peão passado contra o rei: imagine um **quadrado** do peão até a casa de promoção (aqui: c5–f5–f8–c8).',
          'Se o rei adversário **consegue entrar no quadrado** no lance dele, ele alcança o peão. Se não, o peão promove.',
          'Cuidado com o peão que ainda não saiu do lugar: ele pode andar duas casas. Conte o quadrado como se ele já estivesse uma casa à frente.',
        ],
        fen: '8/8/8/2P3k1/8/8/8/K7 b - - 0 1',
        marks: ['c5:y', 'c8:g', 'f8:g', 'f5:g', 'd8:g', 'e8:g', 'f7:g', 'f6:g'],
        flip: true,
      },
      {
        kind: 'try',
        title: 'Sua vez: pare o peão',
        prompt: 'As pretas jogam. Pare o peão branco antes que ele promova.',
        fen: '8/8/8/2P3k1/8/8/8/K7 b - - 0 1',
        solution: ['Kf6'],
        accept: ['Kf5'],
        hint: 'Entre no quadrado do peão: c5–f5–f8–c8.',
        success: 'Dentro do quadrado, o rei alcança o peão a tempo: ...Ke7 e ...Kd7.',
      },
      {
        kind: 'text',
        title: 'Oposição',
        body: [
          'Com rei e peão contra rei, os reis disputam casas. **Oposição**: reis frente a frente, com uma casa no meio. Quem **não** tem a vez leva vantagem: o outro é obrigado a ceder.',
          'Regra de ouro: rei na **6ª fileira, na frente do próprio peão**, vence — exceto com peão da coluna a ou h.',
        ],
        fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1',
        arrows: ['e6e8:y'],
      },
      {
        kind: 'demo',
        title: 'Quem tem a vez cede',
        intro: 'Os reis estão em oposição e as PRETAS têm de jogar. Veja como as brancas promovem.',
        fen: '4k3/8/4K3/4P3/8/8/8/8 b - - 0 1',
        moves: ['Kf8', 'Kd7', 'Kf7', 'e6+', 'Kf8', 'e7+', 'Kf7', 'e8=Q+'],
        notes: [
          'As pretas têm de jogar e o rei sai da frente do peão.',
          'O rei branco vai para d7 e controla e8, e7 e e6: o caminho do peão está livre.',
          'As pretas tentam voltar.',
          'O peão avança com xeque.',
          'O rei recua.',
          'Mais um passo, com xeque.',
          'Nada a fazer…',
          'Promoveu! Com o rei na frente do peão e a oposição, a vitória é técnica.',
        ],
      },
      {
        kind: 'try',
        title: 'Sua vez: segure o empate',
        prompt: 'Você está de pretas, com um peão a menos. Só um lance empata.',
        fen: '8/4k3/4P3/4K3/8/8/8/8 b - - 0 1',
        solution: ['Ke8', 'Kd6', 'Kd8', 'e7+', 'Ke8'],
        hint: 'Recue em linha reta, para a casa de promoção. Assim, quando o rei branco avançar, você fica de frente para ele.',
        success: 'Empate! Agora, se Ke6, as pretas estão afogadas; se o rei sair de perto, você captura o peão. Recuar para d8 ou f8 no primeiro lance perderia: o rei branco tomaria a oposição.',
      },
      {
        kind: 'practice',
        title: 'Prática: finais de peões',
        intro: 'Conte as casas: quem chega primeiro?',
        theme: 'pawnEndgame',
        count: 5,
      },
    ],
    summary: [
      'Regra do quadrado: se o rei entra no quadrado do peão, ele o alcança.',
      'Oposição: reis frente a frente com uma casa no meio; quem NÃO tem a vez leva vantagem.',
      'Rei na 6ª fileira na frente do peão vence (exceto peões das colunas a e h).',
      'Defendendo: fique na frente do peão e recue em linha reta.',
    ],
    links: [{ to: '/finais', label: 'Praticar finais contra o computador' }],
  },

  // ───────────── Módulo 3 ─────────────
  {
    id: 'mate-em-2',
    module: 3,
    title: 'Mate em 2',
    short: 'Xeques primeiro: como calcular uma sequência forçada.',
    goal: 'Calcular mates em 2 usando lances forçantes.',
    steps: [
      {
        kind: 'text',
        title: 'Xeques, capturas, ameaças',
        body: [
          'Para achar um mate em 2, olhe **primeiro os xeques**, depois as capturas, depois as ameaças. Os xeques limitam as respostas do adversário — fica fácil calcular.',
          'Para cada xeque, liste **todas** as respostas: fugir, bloquear, capturar. Se em todas você tem mate, achou.',
        ],
      },
      {
        kind: 'try',
        title: 'Sua vez: a escada',
        prompt: 'Mate em 2 com as duas torres.',
        fen: '8/4k3/R7/8/8/8/8/1R5K w - - 0 1',
        solution: ['Rb7+', 'Kd8', 'Ra8#'],
        hint: 'Uma torre dá xeque e empurra o rei para a última fileira; a outra dá mate.',
        success: 'A escada: as torres se revezam, uma corta a fuga e a outra dá xeque.',
      },
      {
        kind: 'try',
        title: 'Sua vez: o Mate de Légal',
        prompt: 'As pretas acabaram de pegar a dama branca em d1. Dê mate em 2.',
        setup: ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1'],
        solution: ['Bxf7+', 'Ke7', 'Nd5#'],
        hint: 'Comece com um xeque no ponto fraco f7. O rei só tem uma casa.',
        success: 'Mate de Légal: bispo e dois cavalos cercam o rei. A dama não fez falta.',
      },
      {
        kind: 'practice',
        title: 'Prática: mate em 2',
        intro: 'Comece pelos xeques. Calcule a resposta do adversário antes de mexer.',
        theme: 'mateIn2',
        count: 5,
      },
    ],
    summary: [
      'Xeques primeiro, depois capturas, depois ameaças.',
      'Liste todas as respostas a um xeque: fugir, bloquear, capturar.',
      'A escada de torres: uma corta, a outra dá xeque.',
      'Mate vale mais que material: no Mate de Légal, as brancas entregam a dama e ganham.',
    ],
    links: [{ to: '/calculo', label: 'Treinar "Calcule sem mexer"' }],
  },

  {
    id: 'atracao-desvio',
    module: 3,
    title: 'Atração e desvio',
    short: 'Sacrifícios que puxam ou empurram peças para onde você quer.',
    goal: 'Entender os sacrifícios que mudam as peças de lugar.',
    steps: [
      {
        kind: 'text',
        title: 'Puxar e empurrar',
        body: [
          '**Atração**: com um sacrifício, você força uma peça (muitas vezes o rei) a ir para uma casa ruim.',
          '**Desvio**: você força um defensor a sair do lugar onde ele cumpria uma função.',
          'Os dois começam com a mesma pergunta: "se aquela peça estivesse em outra casa, eu teria um golpe?"',
        ],
      },
      {
        kind: 'try',
        title: 'Sua vez: atraia o rei… ou a torre',
        prompt: 'Mate em 2. Um sacrifício de dama abre o caminho para o cavalo.',
        fen: 'r6k/6pp/1q5N/8/2Q5/8/5PPP/6K1 w - - 0 1',
        solution: ['Qg8+', 'Rxg8', 'Nf7#'],
        hint: 'A dama vai para g8 com xeque. A peça que capturar fecha a fuga do rei.',
        success: 'Atração! A torre foi puxada para g8 e o cavalo deu mate sufocado.',
      },
      {
        kind: 'try',
        title: 'Sua vez: desvie o bloqueador',
        prompt: 'Mate em 2. A torre preta em c8 bloqueia o seu peão.',
        fen: '2r3k1/2P2ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        solution: ['Rd8+', 'Rxd8', 'cxd8=Q#'],
        hint: 'Dê xeque na última fileira. A torre preta é obrigada a sair de c8 para capturar.',
        success: 'Desvio! A torre teve de sair da frente do peão, e ele promove com mate.',
      },
      {
        kind: 'practice',
        title: 'Prática: desvio',
        intro: 'Procure defensores com duas funções.',
        theme: 'deflection',
        count: 5,
      },
    ],
    summary: [
      'Atração: puxe uma peça (muitas vezes o rei) para uma casa onde ela sofre um golpe.',
      'Mate sufocado: a dama se sacrifica ao lado do rei, a peça que captura tampa a fuga e o cavalo dá mate.',
      'Desvio: tire um defensor do lugar com uma captura, um xeque ou uma oferta.',
      'Peça sobrecarregada = peça com duas funções. Explore-a.',
    ],
  },

  {
    id: 'intermediario',
    module: 3,
    title: 'Lance intermediário',
    short: 'Antes de recapturar no automático, procure algo melhor.',
    goal: 'Não recapturar no automático — e enxergar os lances intermediários do adversário.',
    steps: [
      {
        kind: 'text',
        title: 'A recaptura não é obrigatória',
        body: [
          'Quando uma troca começa, a recaptura parece obrigatória. Mas às vezes há um **lance intermediário**: um xeque ou uma ameaça maior antes de recapturar.',
          'Antes de recapturar, pergunte: **"tenho um xeque ou uma ameaça melhor primeiro?"** E calcule se o adversário também tem um.',
        ],
      },
      {
        kind: 'demo',
        title: 'Xeque antes de recapturar',
        intro: 'As brancas pegaram a dama. Recapturar o bispo na hora seria um erro.',
        setup: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Nbd7', 'cxd5', 'exd5', 'Nxd5', 'Nxd5', 'Bxd8'],
        moves: ['Bb4+', 'Qd2', 'Bxd2+', 'Kxd2', 'Kxd8'],
        notes: [
          'O lance intermediário: xeque!',
          'Forçado.',
          'A dama branca cai.',
          'Recaptura.',
          'Só agora as pretas recapturam o bispo — com uma peça a mais.',
        ],
        flip: true,
      },
      {
        kind: 'try',
        title: 'Sua vez: não recapture ainda',
        prompt: 'As brancas capturaram sua torre em e4 e atacam o cavalo de d4. Ache o melhor.',
        fen: '4r2k/1p4p1/p2p4/3N4/2PnR2p/1P2P3/P3R1PP/6K1 b - - 0 30',
        solution: ['Nxe2+', 'Kf2', 'Rxe4'],
        hint: 'Se você recapturar na hora, exd4 leva o cavalo. Ele tem um xeque que captura alguma coisa?',
        success: 'Primeiro o xeque, que leva uma torre; só depois a recaptura, que leva a outra. Se você jogasse ...Rxe4 na hora, viria exd4 e o cavalo cairia.',
      },
      {
        kind: 'practice',
        title: 'Prática: lance intermediário',
        intro: 'Antes da recaptura óbvia, procure um xeque ou uma ameaça.',
        theme: 'intermezzo',
        count: 5,
      },
    ],
    summary: [
      'A recaptura não é obrigatória: procure antes xeques e ameaças maiores.',
      'O adversário também pode ter um lance intermediário: calcule a resposta dele antes de trocar.',
    ],
  },

  {
    id: 'peao-passado',
    module: 3,
    title: 'Peão passado e promoção',
    short: 'Empurre o passado, coloque a torre atrás dele e conheça a ruptura.',
    goal: 'Criar, empurrar e promover peões passados.',
    steps: [
      {
        kind: 'text',
        title: 'O peão que ninguém para',
        body: [
          'Um **peão passado** não tem nenhum peão adversário à frente, nem na coluna dele nem nas duas ao lado. Só peças podem pará-lo — e isso as deixa presas.',
          'Regras práticas: **peões passados devem avançar**, e as torres ficam **atrás** do peão passado (seu ou do adversário).',
        ],
        fen: '8/5k2/8/1P6/8/8/5K2/1R6 w - - 0 1',
        arrows: ['b5b8:g', 'b1b5:b'],
      },
      {
        kind: 'try',
        title: 'Sua vez: onde fica a torre?',
        prompt: 'O seu peão passado de a5 está atacado. Defenda-o com a torre no melhor lugar.',
        fen: '6k1/5pp1/7p/P1r5/8/8/5PPP/3R2K1 w - - 0 1',
        solution: ['Ra1'],
        hint: 'Torre atrás do peão passado: quanto mais ele anda, mais casas ela ganha.',
        success: 'Torre atrás do peão! Ele avança protegido (a6, a7), e a torre preta vai acabar parada na frente dele. Com qualquer outro lance, as pretas levam o peão e empatam.',
      },
      {
        kind: 'try',
        title: 'Sua vez: a ruptura',
        prompt: 'Três peões contra três. As brancas jogam e fazem uma dama.',
        fen: '6k1/ppp5/8/PPP5/8/8/8/7K w - - 0 1',
        solution: ['b6', 'cxb6', 'a6', 'bxa6', 'c6'],
        hint: 'Sacrifique o peão do meio.',
        success: 'Um peão passa de qualquer jeito: se ...cxb6, a6!; se ...axb6, c6! O rei preto está longe demais.',
      },
      {
        kind: 'practice',
        title: 'Prática: promoção',
        intro: 'Peões perto da promoção: calcule quem chega primeiro.',
        theme: 'promotion',
        count: 5,
      },
    ],
    summary: [
      'Peão passado: empurre-o! Ele prende as peças do adversário.',
      'Torre atrás do peão passado.',
      'Ruptura: com 3 contra 3, o sacrifício do peão do meio cria um passado.',
    ],
    links: [{ to: '/finais', label: 'Praticar finais' }],
  },
]
