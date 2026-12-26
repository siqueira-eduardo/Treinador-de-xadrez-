# ♞ Treinador de Xadrez — rumo aos 1500

App web (em português) para treinar xadrez com um objetivo claro: **chegar a 1500 de rating**.
Funciona inteiro no navegador — o motor Stockfish roda localmente e o progresso fica salvo no próprio aparelho.
Com uma **conta (opcional)**, o progresso também é salvo na nuvem e sincroniza entre celular e computador.

## O que tem

| Área | O que faz |
| --- | --- |
| **Painel** | Meta 1500 com barra de progresso e gráfico, treino do dia (ajustado ao seu tempo), fase atual do roteiro, temas táticos mais fracos e **sequência com folgas**: a cada 7 dias de treino você ganha 1 folga (até 2), que segura a sequência num dia sem treino. A faixa da semana mostra os dias treinados e as folgas usadas. |
| **Aulas** | Curso "Rumo aos 1500" com 15 aulas interativas em 3 módulos (peças penduradas, mates, garfo, cravada, espeto, descoberto, eliminar o defensor, finais de peões, mate em 2, atração e desvio, lance intermediário, peão passado). Cada aula tem explicação no tabuleiro com setas, exemplos lance a lance, exercícios "sua vez" (dica em duas etapas, explicação de cada erro e solução) e prática com puzzles reais do tema. O progresso entra no Painel e no treino do dia, e a aula interrompida continua de onde parou. As aulas ficam numa **trilha de tabuleiro** (cada aula é uma casa, o caminho anda em saltos de cavalo) e terminam com uma **mini partida** contra o computador usando o tema da aula. |
| **Táticas** | ~6.500 puzzles reais do Lichess (400–2100). Modo adaptativo (seu rating de puzzles sobe/desce), modo **por tema** (garfo, cravada, mate no corredor…) e **Meus erros** com repetição espaçada (1, 3, 7, 14, 30 dias). |
| **Desafios** | Treinos curtos e intensos, com recordes: **Capivarada** (dois lances parecem bons, um entrega o jogo; ache o seguro — treina a checagem de xeques, capturas e ameaças), **Corrida** (3 minutos de puzzles cada vez mais difíceis; acertos seguidos dão +3/+5/+7/+10 s, erro tira 10 s), **Sobrevivência** (sem relógio, 3 erros e acabou) e **Visão do tabuleiro** (30 s para tocar nas casas pedidas). Também **Converter a vantagem** (você começa ganhando e mantém contra o computador; inclui posições das suas partidas em que a vitória escapou) e **Ciclos** (método Woodpecker: os mesmos 24 puzzles, refeitos cada vez mais rápido, com o tempo de cada ciclo). Inspirações em [PESQUISA.md](PESQUISA.md). |
| **Raio-X** | O que suas partidas analisadas mostram: precisão por partida, erros a cada 10 lances por fase (abertura, meio-jogo, final) com o treino indicado para a pior, a peça mais usada nos erros e as vitórias que escaparam (viram posições do Converter). Tabela com tudo para quem prefere números. |
| **Jogar** | 8 níveis de bot (≈500 a ≈2200). **Modo treinador**: avisa quando seu lance entrega material ou permite mate e deixa você pensar de novo. |
| **Análise** | **Revisão da partida** no estilo dos grandes sites: nome da abertura, precisão de cada lado, gráfico de avaliação e cada lance classificado com ícone (brilhante !!, ótimo !, melhor, excelente, bom, livro, imprecisão ?!, erro ?, chance perdida, capivarada ??). Um "treinador" explica cada lance, mostra o melhor e deixa você **tentar de novo** no tabuleiro. Importa partidas do **Chess.com** e do **Lichess** pelo usuário, ou PGN colado. Seus erros viram exercícios. Cada erro vem com a **explicação do porquê**: o que o lance faz, a melhor resposta do adversário (com a linha no tabuleiro), o saldo de material e uma dica de cálculo. |
| **Aberturas** | Repertório pequeno e sólido (1.e4 com Italiana; 1...e5 e Gambito da Dama Recusado de pretas) + armadilhas clássicas + o repertório do Fischer. Cada linha tem uma **aula guiada**: o objetivo e as ideias, você tenta achar cada lance (com dica e setas), cada lance é explicado e os erros são explicados pelo motor; no fim, o plano do meio-jogo e os erros comuns. Depois, **treinar de memória** com repetição espaçada e revisão dos lances errados. |
| **Conta (opcional)** | Tela própria de entrar e criar conta (Mais → Ajustes → Conta). Cadastro e login com e-mail e senha, "esqueci minha senha". O progresso é salvo na nuvem (Supabase) e juntado automaticamente entre aparelhos. Sem conta, tudo continua funcionando só no navegador. |
| **Cálculo** | O método em 6 passos (o que mudou, xeques/capturas/ameaças, candidatos, melhor resposta, fim da linha, checagem de segurança) e o treino **Calcule sem mexer**: o tabuleiro fica parado e você entra a linha inteira de cabeça (2, 3 ou 4+ lances) antes de conferir. |
| **Fischer** | "Jogue como Fischer": adivinhe os lances de 7 partidas famosas do Bobby Fischer (com nota para cada lance), os princípios do estilo dele e o repertório dele em Aberturas. |
| **Finais** | Mates básicos, oposição, regra do quadrado, Lucena e Philidor — jogando contra o Stockfish em força máxima. |

### Por que esse plano

Abaixo de 1500, a maioria das partidas é decidida por **peças deixadas de graça e táticas simples**.
Por isso o treino diário prioriza puzzles e a revisão dos seus próprios erros; aberturas e finais entram em doses pequenas.
O roteiro tem 3 fases: *parar de entregar peças* (até 1000), *ver as táticas do adversário* (1000–1250) e *calcular e converter* (1250–1500).

### No celular

Abra o site no navegador do celular e use **"Adicionar à tela inicial"** (Chrome: menu ⋮; Safari: botão Compartilhar).
O treinador abre em tela cheia, com ícone próprio, como um app. O Painel mostra o passo a passo do seu aparelho
(e, no Android, um botão "Instalar app"); depois de dispensado, ele continua em Ajustes.

- **Funciona sem internet** depois da primeira visita: telas, puzzles e fonte ficam salvos no aparelho
  (`public/sw.js`). O motor (Jogar/Análise) fica salvo na primeira vez que você joga com internet.
  Só o login e a sincronização com a nuvem precisam de conexão.
- **A tela não apaga** durante uma partida contra o bot.
- **Som e vibração**: som de lance, captura, xeque, acerto e erro (sintetizados no aparelho) e vibração curta no seu lance (Android). Dá para desligar em Ajustes.
- Nas telas de treino o tabuleiro aparece primeiro, com o cabeçalho numa linha só: pergunta, resultado e botões
  cabem logo abaixo dele mesmo com as barras do navegador (testado de 360×640 a 430×739). Na revisão da partida,
  o treinador fica acima do tabuleiro.
- Um selo ✓/✗ aparece na casa do lance, para ver o resultado sem rolar a tela.
- **Crie uma conta antes de instalar no iPhone**: o app da tela inicial guarda os dados separado do Safari,
  e a conta é o que leva seu progresso de um para o outro.

## Rodando

Requer Node.js 20+.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera a pasta dist/ (site estático)
```

O build em `dist/` é estático e pode ser publicado em qualquer hospedagem.
O Stockfish é copiado de `node_modules/stockfish` para `public/engine/` automaticamente antes do `dev` e do `build`.

### Narração das aulas

O botão de alto-falante aparece na aula quando há áudio em `public/narracao/`. O roteiro falado sai do próprio texto
(`src/lib/spoken.ts` troca "Bxf6+" por "bispo captura efe seis, xeque") e cada trecho é um MP3 com nome próprio: se o texto
da aula mudar, o áudio antigo deixa de tocar.

```bash
node --experimental-strip-types scripts/narracao.mjs roteiro.json   # o que falta gravar
python scripts/narracao_base.py roteiro.json pt_BR-cadu-medium.onnx base  # leitura de base, para converter com RVC
node --experimental-strip-types scripts/narracao.mjs --lista        # publica os MP3 que estão na pasta
```

### Testes

```bash
npx playwright install chromium   # só na primeira vez
npm test                          # lint, lógica, conteúdo do curso e telas (cerca de 2 minutos)
npm run test:unit                 # só lógica e conteúdo (segundos)
npm run test:e2e                  # só as telas, em tamanho de celular
```

- `tests/unit`: sequência e folgas, junção de dois aparelhos, rating, Raio-X, banco de puzzles, e todo lance e toda seta do
  curso, das aberturas, dos finais e das partidas do Fischer. O Stockfish também joga o conteúdo: a resposta de cada exercício
  precisa ser a melhor (ou quase), "Mate em N" precisa ser forçado e nenhuma abertura pode terminar pior para quem treina.
- `tests/e2e`: usa o app como uma pessoa, tocando no tabuleiro (as 15 aulas inteiras, táticas, revisão, partida, análise, importação, desafios,
  conta e uso sem internet). A nuvem, o Chess.com e o Lichess são simulados: nenhum teste acessa contas de verdade.
- O lint falha com qualquer aviso. O GitHub roda tudo a cada envio (`.github/workflows/testes.yml`), inclusive no motor do Safari,
  e confere se `docs/` foi gerado a partir do código atual.

### Conta e nuvem (Supabase)

O login e o banco de dados usam o [Supabase](https://supabase.com) (projeto `ejgrwkvqonbexoubuknv`).
A tabela `progress` guarda o progresso de cada usuário em JSON, com RLS: cada pessoa só lê e escreve a própria linha
(veja `supabase/migrations/`). A chave usada no app (`src/lib/supabase.ts`) é a *publishable*, que é pública por natureza.

O cadastro passa pela Edge Function `criar-conta` (`supabase/functions/`), que cria a conta já confirmada —
assim não é preciso esperar e-mail de confirmação.

Para o "Esqueci minha senha", o *Site URL* no painel do Supabase (**Authentication → URL Configuration**)
deve ser o endereço do site publicado, para o link do e-mail voltar para o app.

### Publicação (GitHub Pages)

O site publicado fica na pasta `docs/` (GitHub Pages → *Implantar a partir de uma ramificação* → pasta `/docs`).
Depois de mudar o código, gere de novo e faça commit da pasta:

```bash
npm run build:pages
git add docs && git commit -m "Atualiza site"
```

## Estrutura

```
src/
  lib/        motor (worker Stockfish), bot, análise, puzzles, armazenamento, conta e sincronização
  data/       temas táticos, aberturas (e nomes ECO), finais, partidas do Fischer e plano de estudo
  components/ tabuleiro, barra e gráfico de avaliação, ícones de lance, lista de lances, conta/login
  pages/      Painel, Táticas, Jogar, Análise, Aberturas, Finais, Fischer, Ajustes
public/
  puzzles.json  amostra do banco de puzzles do Lichess
supabase/
  migrations/   tabela do banco de dados (progresso na nuvem)
  functions/    criar-conta (cadastro sem confirmação de e-mail)
```

## Créditos e licenças

- Puzzles: [banco aberto do Lichess](https://database.lichess.org/#puzzles) — CC0.
- Motor: [Stockfish 19](https://stockfishchess.org/) via [stockfish.js](https://github.com/nmrugg/stockfish.js) — GPLv3.
- Login e banco de dados: [Supabase](https://supabase.com).
- Tabuleiro: [react-chessboard](https://github.com/Clariity/react-chessboard). Regras: [chess.js](https://github.com/jhlywa/chess.js).
- Fonte: [Archivo](https://fonts.google.com/specimen/Archivo) (Omnibus-Type) — SIL Open Font License.
