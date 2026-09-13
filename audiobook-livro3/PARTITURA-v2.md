# Partitura de Narração v2

Como o Livro 3 é dramatizado. Evolução do método usado no Livro 2 — o que
funcionou continua, o que faltava entrou.

**A regra que não se negocia:** o texto do livro não muda. Nenhuma palavra é
acrescentada, cortada ou trocada de lugar. A dramatização vive inteira na
pontuação, na quebra de linha e no silêncio. É o mesmo texto — respirando.

---

## Por que a partitura existe

O motor de TTS não tem campo de direção. Não dá para dizer "agora sussurre".
A única coisa que ele lê é o texto que chega. Então a direção precisa estar
escrita *dentro* do texto, em marcas que ele interpreta como prosódia.

É exatamente como uma partitura: a nota é a mesma, o que muda é o andamento,
a pausa e a acentuação.

---

## As marcas

| Marca | O que o motor faz | Quando usar |
|---|---|---|
| `…` | pausa de ~0,6 s, com queda de tom | antes da virada de uma frase; depois de pergunta retórica |
| quebra de linha | respiração curta, ~0,25 s | entre frases que são golpes separados |
| linha em branco | virada de bloco, ~0,5 s | mudança de assunto ou de temperatura |
| `—` | inflexão de aposto, sem parar | inciso, explicação no meio da frase |
| CAPS | um pico de ênfase | no máximo **1 por bloco**, **3 por capítulo** |
| `,` | quase nada — o motor acelera | nunca use vírgula para criar pausa |

A vírgula é a armadilha mais comum. Onde o texto pede peso, a vírgula entrega
pressa. Troque por quebra de linha.

---

## As pausas entre blocos (o que faltava no v1)

No Livro 2 todo bloco era seguido de 0,9 s fixo. Funcionou, mas achatou o
capítulo: a virada de cena soava igual à troca de parágrafo.

Agora cada bloco declara a própria pausa, no campo `pausa_depois` do roteiro:

| Segundos | Nome | Para que serve |
|---|---|---|
| **0,9** | respiro | emenda normal entre blocos |
| **1,4** | virada | muda o assunto ou a temperatura emocional |
| **2,2** | corte de cena | troca de tempo, de lugar, ou antes de uma revelação |

O silêncio é conteúdo. Depois de uma frase que dói, 2,2 s de nada faz mais
pelo ouvinte do que qualquer entonação. É onde ele pensa na própria vida —
que é o ponto do livro inteiro.

**Consequência prática:** um bloco nunca termina no meio de um raciocínio.
O corte entre blocos vira parte do sentido, então ele cai onde a ideia fecha.

---

## A curva do capítulo

Todo capítulo tem um desenho de intensidade. Isso vai escrito no campo
`direcao` de cada bloco, e guia onde entram as marcas.

```
  intensidade
      │                            ╭──╮  pico
      │                       ╭────╯  ╰─╮
      │            ╭──────────╯          ╰──╮  pouso
      │  ╭─────────╯                        ╰────
      └──┴──────────────────────────────────────── tempo
      confidência    construção      pico    pouso
```

- **Confidência** (bloco 1): baixo, perto, sem pressa. Quem abre um capítulo
  gritando perde o ouvinte. Comece como quem conta um segredo.
- **Construção**: o ritmo sobe por acúmulo, não por volume. Frases mais
  curtas, mais quebras de linha, menos reticências.
- **Pico**: um só por capítulo. É onde mora o CAPS, se houver.
- **Pouso**: depois do pico, desacelere. Reticências voltam. A última frase
  do capítulo é dita devagar, e o silêncio de 2,2 s a sustenta.

Livro 1, capítulo 1, foi construído exatamente assim — confissão íntima que
cresce até o convite final. É o que fez ele funcionar.

---

## Três regras que mudam mais o resultado

**1. Pergunta retórica pede pausa depois.**
O ouvinte responde mentalmente. Se a narração atropela, ele não responde — e
quem não responde não se envolve. Toda pergunta ganha `…` ou uma pausa de
virada logo depois.

**2. Repetição anafórica em linhas separadas.**
Quando o texto repete a estrutura — "Não é isso. Não é aquilo. Não é o
outro." — cada repetição vai na própria linha. O motor sobe o tom a cada
retomada, e a figura funciona como foi escrita para funcionar.

**3. Ênfase por posição vence ênfase por CAPS.**
A palavra mais forte da frase já carrega peso quando cai no fim. O CAPS é o
último recurso, não o primeiro — usado demais, o ouvinte para de sentir.

---

## O que fica de fora

- **Trilha sonora e efeito.** Voz seca. Música por baixo de narração de
  não-ficção distrai e envelhece rápido.
- **Vozes de personagem.** É a voz do autor contando, não um audiodrama.
- **Acrescentar texto.** Nem "capítulo um", nem vinheta, nem chamada — a não
  ser que o Caio aprove item por item.

---

## Como isso vira áudio

O `direcao` e a `pausa_depois` de cada bloco ficam gravados no roteiro JSON,
ao lado do texto. O texto original fica em `texto`, intacto, para sempre. O
que vai para o motor é `texto_falado` — a mesma coisa, com as marcas e com
números e siglas em grafia falável.

Dá para voltar ao original de qualquer bloco a qualquer momento, e regravar
só ele.
