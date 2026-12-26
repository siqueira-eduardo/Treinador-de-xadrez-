// Partidas famosas de Bobby Fischer (campeão mundial de 1972) para o modo "adivinhe o lance".
// Todos os lances foram conferidos com chess.js e com o Stockfish.

export type FischerGame = {
  id: string
  title: string
  white: string
  black: string
  event: string
  year: number
  /** cor do Fischer */
  fischer: 'w' | 'b'
  /** lances em SAN */
  moves: string[]
  /** quantos meio-lances já aparecem jogados ao começar ("pular a abertura") */
  start: number
  summary: string
  lesson: string
  /** comentários indexados pelo meio-lance (0 = 1º lance das brancas) */
  notes: Record<number, string>
}

const sans = (pgn: string) => pgn.replace(/\d+\./g, ' ').trim().split(/\s+/)

export const FISCHER_GAMES: FischerGame[] = [
  {
    id: 'fine-1963',
    title: 'Gambito Evans relâmpago',
    white: 'Bobby Fischer',
    black: 'Reuben Fine',
    event: 'Nova York (partida amistosa)',
    year: 1963,
    fischer: 'w',
    moves: sans(
      '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4 Bxb4 5.c3 Ba5 6.d4 exd4 7.O-O dxc3 8.Qb3 Qe7 9.Nxc3 Nf6 10.Nd5 Nxd5 11.exd5 Ne5 12.Nxe5 Qxe5 13.Bb2 Qg5 14.h4 Qxh4 15.Bxg7 Rg8 16.Rfe1+ Kd8 17.Qg3',
    ),
    start: 6,
    summary: 'A mesma Italiana do seu repertório, em versão agressiva. Fischer entrega peões, desenvolve tudo e ataca o rei que ficou no centro.',
    lesson: 'Desenvolver rápido, rocar e abrir colunas contra o rei que não rocou.',
    notes: {
      6: '4.b4!? O Gambito Evans: Fischer entrega um peão para ganhar tempo e montar o centro com c3 e d4.',
      12: 'Fischer não recupera o peão: prefere rocar e colocar mais peças em jogo.',
      13: 'As pretas aceitam mais um peão.',
      14: 'A dama e o bispo de c4 miram f7, o ponto fraco das pretas.',
      18: '10.Nd5! Ataca a dama e a casa c7. Depois de 10...Nxd5 11.exd5, a coluna "e" se abre contra o rei preto, que ainda não rocou.',
      24: 'O bispo vai para a grande diagonal mirando g7: todas as peças brancas apontam para o rei preto.',
      26: '14.h4 tira a dama preta de g5, onde ela defendia g7.',
      28: 'g7 caiu e o bispo ataca a torre de h8.',
      30: 'Xeque pela coluna aberta: o rei preto não pode mais rocar e fica preso no centro.',
      32: '17.Qg3!! A dama é oferecida: se 17...Qxg3, vem 18.Bf6#. Sem defesa, as pretas abandonaram. Reuben Fine foi um dos melhores jogadores do mundo nos anos 1930–40.',
    },
  },
  {
    id: 'benko-1963',
    title: 'O famoso 19.Rf6!!',
    white: 'Bobby Fischer',
    black: 'Pal Benko',
    event: 'Campeonato dos EUA',
    year: 1963,
    fischer: 'w',
    moves: sans(
      '1.e4 g6 2.d4 Bg7 3.Nc3 d6 4.f4 Nf6 5.Nf3 O-O 6.Bd3 Bg4 7.h3 Bxf3 8.Qxf3 Nc6 9.Be3 e5 10.dxe5 dxe5 11.f5 gxf5 12.Qxf5 Nd4 13.Qf2 Ne8 14.O-O Nd6 15.Qg3 Kh8 16.Qg4 c6 17.Qh5 Qe8 18.Bxd4 exd4 19.Rf6 Kg8 20.e5 h6 21.Ne2',
    ),
    start: 10,
    summary: 'Fischer monta o centro com três peões, abre a coluna f e decide com um dos lances mais famosos da história.',
    lesson: 'Abrir linhas contra o rei e colocar todas as peças no ataque. Com as peças prontas, o sacrifício funciona.',
    notes: {
      6: '4.f4: o Ataque Austríaco. Fischer ocupa o centro com três peões.',
      12: 'Pergunta ao bispo: as pretas trocam e as brancas ficam com o par de bispos.',
      20: '11.f5! Fischer abre linhas no lado do rei.',
      26: 'Rei seguro, e a torre já está na coluna f.',
      34: '18.Bxd4! Elimina o cavalo e prepara o golpe seguinte.',
      36: '19.Rf6!! Se Fischer jogasse 19.e5 na hora, ...f5 fecharia a diagonal do bispo. A torre em f6 trava esse peão. E não pode ser capturada: 19...Bxf6 20.e5 e o mate em h7 não tem defesa.',
      38: '20.e5 abre a diagonal do bispo de d3 até h7: a ameaça é Qxh7#.',
      40: '21.Ne2! Tira o cavalo do ataque do peão de d4 e mantém tudo. Se o cavalo de d6 sair, 22.Qf5 leva a mate; se 21...Bxf6, vem 22.Qxh6. Benko abandonou.',
    },
  },
  {
    id: 'byrne-1956',
    title: 'A Partida do Século',
    white: 'Donald Byrne',
    black: 'Bobby Fischer',
    event: 'Nova York (Rosenwald)',
    year: 1956,
    fischer: 'b',
    moves: sans(
      '1.Nf3 Nf6 2.c4 g6 3.Nc3 Bg7 4.d4 O-O 5.Bf4 d5 6.Qb3 dxc4 7.Qxc4 c6 8.e4 Nbd7 9.Rd1 Nb6 10.Qc5 Bg4 11.Bg5 Na4 12.Qa3 Nxc3 13.bxc3 Nxe4 14.Bxe7 Qb6 15.Bc4 Nxc3 16.Bc5 Rfe8+ 17.Kf1 Be6 18.Bxb6 Bxc4+ 19.Kg1 Ne2+ 20.Kf1 Nxd4+ 21.Kg1 Ne2+ 22.Kf1 Nc3+ 23.Kg1 axb6 24.Qb4 Ra4 25.Qxb6 Nxd1 26.h3 Rxa2 27.Kh2 Nxf2 28.Re1 Rxe1 29.Qd8+ Bf8 30.Nxe1 Bd5 31.Nf3 Ne4 32.Qb8 b5 33.h4 h5 34.Ne5 Kg7 35.Kg1 Bc5+ 36.Kf1 Ng3+ 37.Ke1 Bb4+ 38.Kd1 Bb3+ 39.Kc1 Ne2+ 40.Kb1 Nc3+ 41.Kc1 Rc2#',
    ),
    start: 15,
    summary: 'Fischer tinha 13 anos. Ele entrega a dama para ganhar um ataque com xeques descobertos e termina com mate.',
    lesson: 'Peças ativas e coordenadas valem mais que a contagem de material.',
    notes: {
      21: '11...Na4!! Fischer oferece o cavalo. Se 12.Nxa4, então 12...Nxe4 e as pretas ficam bem melhores.',
      25: 'Fischer pega o peão central e abre a diagonal do bispo de g7.',
      27: 'Em vez de salvar a torre de f8, Fischer tira a dama e continua o ataque: ele quer tempo, não material.',
      33: '17...Be6!! O lance mais famoso da partida: Fischer entrega a dama! Se 18.Bxe6, vem 18...Qb5+ e o rei branco leva mate sufocado.',
      35: 'Xeque — e agora vem uma série de xeques descobertos.',
      37: 'Começa o "moinho": cavalo e bispo de c4 se revezam dando xeque (vários são xeques descobertos) e o cavalo vai recolhendo peças.',
      45: 'Fischer captura o bispo de b6. Logo cai também a torre de d1: no fim, ele fica com uma torre, dois bispos e um peão pela dama.',
      81: 'Mate! Torre, bispos e cavalo coordenados caçaram o rei branco.',
    },
  },
  {
    id: 'rbyrne-1963',
    title: 'O sacrifício que os mestres não viram',
    white: 'Robert Byrne',
    black: 'Bobby Fischer',
    event: 'Campeonato dos EUA',
    year: 1963,
    fischer: 'b',
    moves: sans(
      '1.d4 Nf6 2.c4 g6 3.g3 c6 4.Bg2 d5 5.cxd5 cxd5 6.Nc3 Bg7 7.e3 O-O 8.Nge2 Nc6 9.O-O b6 10.b3 Ba6 11.Ba3 Re8 12.Qd2 e5 13.dxe5 Nxe5 14.Rfd1 Nd3 15.Qc2 Nxf2 16.Kxf2 Ng4+ 17.Kg1 Nxe3 18.Qd2 Nxg2 19.Kxg2 d4 20.Nxd4 Bb7+ 21.Kf1 Qd7',
    ),
    start: 19,
    summary: 'Fischer sacrifica um cavalo para abrir o rei branco. Byrne abandonou numa posição em que os comentaristas ainda achavam que ele estava bem.',
    lesson: 'Sacrificar para abrir o rei adversário — mas só depois de calcular até o fim.',
    notes: {
      23: '12...e5! Fischer abre o centro: as peças pretas ficam muito ativas.',
      27: 'O cavalo invade d3, no coração da posição branca.',
      29: '15...Nxf2! Sacrifício de cavalo que arranca o peão que protegia o rei.',
      31: 'O outro cavalo entra com xeque.',
      33: 'Garfo: o cavalo ataca a dama de c2, a torre de d1 e o bispo de g2 ao mesmo tempo.',
      37: '19...d4! O peão sai da frente e abre a grande diagonal para o bispo dar xeque em b7.',
      39: 'Xeque na grande diagonal, em direção ao rei branco.',
      41: 'Se 22.Qf2, vem 22...Qh3+ 23.Kg1 Re1+!! 24.Rxe1 Bxd4 e o mate em g2 não tem boa defesa. Byrne abandonou aqui — e os mestres que comentavam a partida na sala ao lado ainda achavam que as brancas estavam bem! O ataque preto é decisivo.',
    },
  },
  {
    id: 'spassky-1972-g6',
    title: 'Match do Século, 6ª partida',
    white: 'Bobby Fischer',
    black: 'Boris Spassky',
    event: 'Campeonato Mundial, Reykjavik',
    year: 1972,
    fischer: 'w',
    moves: sans(
      '1.c4 e6 2.Nf3 d5 3.d4 Nf6 4.Nc3 Be7 5.Bg5 O-O 6.e3 h6 7.Bh4 b6 8.cxd5 Nxd5 9.Bxe7 Qxe7 10.Nxd5 exd5 11.Rc1 Be6 12.Qa4 c5 13.Qa3 Rc8 14.Bb5 a6 15.dxc5 bxc5 16.O-O Ra7 17.Be2 Nd7 18.Nd4 Qf8 19.Nxe6 fxe6 20.e4 d4 21.f4 Qe7 22.e5 Rb8 23.Bc4 Kh8 24.Qh3 Nf8 25.b3 a5 26.f5 exf5 27.Rxf5 Nh7 28.Rcf1 Qd8 29.Qg3 Re7 30.h4 Rbb7 31.e6 Rbc7 32.Qe5 Qe8 33.a4 Qd8 34.R1f2 Qe8 35.R2f3 Qd8 36.Bd3 Qe8 37.Qe4 Nf6 38.Rxf6 gxf6 39.Rxf6 Kg8 40.Bc4 Kh8 41.Qf4',
    ),
    start: 20,
    summary: 'Fischer contra o campeão mundial. Jogo posicional limpo: pressão no centro, peões avançando e só então o ataque.',
    lesson: 'Construir a posição com calma e lógica: centro, colunas abertas, e só depois atacar.',
    notes: {
      0: 'Surpresa: Fischer jogava quase sempre 1.e4. Nesta partida ele abriu com 1.c4.',
      38: '20.e4! Fischer ataca o centro imediatamente.',
      42: '22.e5! O peão tira espaço das pretas e abre caminho para o ataque no lado do rei.',
      50: '26.f5! Abre a coluna f para as torres.',
      60: '31.e6: o peão passado avança e as peças pretas ficam presas na defesa.',
      74: '38.Rxf6! Fischer entrega a qualidade para destruir a defesa do rei.',
      80: 'Spassky abandonou — e aplaudiu a partida junto com o público.',
    },
  },
  {
    id: 'petrosian-1971-g7',
    title: 'A troca que ninguém esperava',
    white: 'Bobby Fischer',
    black: 'Tigran Petrosian',
    event: 'Match dos Candidatos, Buenos Aires',
    year: 1971,
    fischer: 'w',
    moves: sans(
      '1.e4 c5 2.Nf3 e6 3.d4 cxd4 4.Nxd4 a6 5.Bd3 Nc6 6.Nxc6 bxc6 7.O-O d5 8.c4 Nf6 9.cxd5 cxd5 10.exd5 exd5 11.Nc3 Be7 12.Qa4+ Qd7 13.Re1 Qxa4 14.Nxa4 Be6 15.Be3 O-O 16.Bc5 Rfe8 17.Bxe7 Rxe7 18.b4 Kf8 19.Nc5 Bc8 20.f3 Rea7 21.Re5 Bd7 22.Nxd7+ Rxd7 23.Rc1 Rd6 24.Rc7 Nd7 25.Re2 g6 26.Kf2 h5 27.f4 h4 28.Kf3 f5 29.Ke3 d4+ 30.Kd2 Nb6 31.Ree7 Nd5 32.Rf7+ Ke8 33.Rb7 Nxb4 34.Bc4',
    ),
    start: 16,
    summary: 'Aula de técnica: Fischer troca as damas, domina as colunas e a 7ª fileira e transforma uma pequena vantagem em vitória.',
    lesson: 'Com vantagem, trocar as damas, dominar a coluna aberta e a 7ª fileira e simplificar.',
    notes: {
      22: '12.Qa4+: Fischer força a troca de damas. Ele confiava na sua técnica de finais.',
      34: '18.b4! Fixa os peões pretos e prepara Nc5.',
      36: 'O cavalo em c5 é uma peça excelente.',
      42: '22.Nxd7+! O lance mais comentado: Fischer troca o seu ótimo cavalo pelo bispo. Com a torre entrando em c7, o bispo de d3 contra o cavalo preto é ainda melhor.',
      46: 'Torre na 7ª fileira, atacando os peões.',
      60: 'As duas torres na 7ª fileira: as pretas não conseguem segurar.',
      66: 'Petrosian abandonou. Fischer venceu esse match por 6,5 a 2,5.',
    },
  },
  {
    id: 'myagmarsuren-1967',
    title: 'Ataque com sacrifício de dama',
    white: 'Bobby Fischer',
    black: 'Lhamsuren Myagmarsuren',
    event: 'Interzonal de Sousse',
    year: 1967,
    fischer: 'w',
    moves: sans(
      '1.e4 e6 2.d3 d5 3.Nd2 Nf6 4.g3 c5 5.Bg2 Nc6 6.Ngf3 Be7 7.O-O O-O 8.e5 Nd7 9.Re1 b5 10.Nf1 b4 11.h4 a5 12.Bf4 a4 13.a3 bxa3 14.bxa3 Na5 15.Ne3 Ba6 16.Bh3 d4 17.Nf1 Nb6 18.Ng5 Nd5 19.Bd2 Bxg5 20.Bxg5 Qd7 21.Qh5 Rfc8 22.Nd2 Nc3 23.Bf6 Qe8 24.Ne4 g6 25.Qg5 Nxe4 26.Rxe4 c4 27.h5 cxd3 28.Rh4 Ra7 29.Bg2 dxc2 30.Qh6 Qf8 31.Qxh7+',
    ),
    start: 14,
    summary: 'Enquanto as pretas atacam na ala da dama, Fischer avança no lado do rei e termina com um sacrifício de dama.',
    lesson: 'Ataque no lado do rei com peões (h4–h5) e peças. Quando a defesa cede, o sacrifício final dá mate.',
    notes: {
      2: '2.d3: o Ataque Índio do Rei, que Fischer usava contra a Francesa. Desenvolvimento simples: g3, Bg2 e roque.',
      14: '8.e5! Ganha espaço e expulsa o cavalo de f6, o melhor defensor do rei preto.',
      20: '11.h4: enquanto as pretas avançam na ala da dama, Fischer prepara o ataque no lado do rei.',
      40: 'A dama vai para perto do rei preto.',
      44: '23.Bf6! O bispo se instala em f6, colado no rei preto.',
      52: '27.h5: o peão abre linhas na frente do rei.',
      54: 'A torre entra no ataque pela 4ª fileira.',
      56: '29.Bg2! O lance que prepara tudo: o bispo vai dar o mate final em e4.',
      60: '31.Qxh7+!! Sacrifício de dama, e as pretas abandonaram: 31...Kxh7 32.hxg6+ (xeque descoberto da torre) Kxg6 33.Be4# — ou 32...Kg8 33.Rh8#.',
    },
  },
]

export const FISCHER_PRINCIPLES: { title: string; text: string }[] = [
  { title: 'Lances claros e ativos', text: 'Coloque cada peça na melhor casa e evite lances passivos. Fischer quase nunca "esperava".' },
  { title: 'Centro e desenvolvimento primeiro', text: 'Nas aberturas ele seguia os princípios clássicos: centro, peças em jogo e roque.' },
  { title: 'Calcule até o fim', text: 'Antes de cada lance, olhe todos os xeques, capturas e ameaças — as suas e as do adversário.' },
  { title: 'Ataque o rei que ficou no centro', text: 'Se o adversário não rocou, abra colunas (e, f) e traga as torres.' },
  { title: 'Com vantagem, simplifique', text: 'Fischer trocava peças (até as damas) e ganhava o final com técnica.' },
  { title: 'Jogue para ganhar', text: 'Ele lutava em toda partida, mesmo em posições iguais. Nada de empate rápido.' },
]
