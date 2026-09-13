# Audiobook — A Última Revolução, Livro 3: *A Primeira República*

**Estado: pronto.** Os 6 MP3 finais foram montados no sandbox do Higgsfield
(13/09/2026) e entregues ao Caio por link privado (chat + Drive). Total: 2h19m41s.

Os 123 blocos dos 6 capítulos foram narrados com a voz clonada do Caio
(Higgsfield · `d0d94c1c-e9c3-4d1c-afff-bb2839e487a7` · ElevenLabs) em
13/09/2026. A URL de cada bloco está gravada no roteiro do capítulo, em
`01-blocos/*.roteiro.json`. Custo: 342,75 créditos.

| # | Capítulo | Blocos | Palavras | Duração |
|---|---|---|---|---|
| 1 | O Bilhete | 12 | 2.117 | 14m31s |
| 2 | O Espelho | 13 | 2.364 | 16m11s |
| 3 | A Mágica e o Motor | 24 | 4.155 | 29m25s |
| 4 | O Placar | 24 | 3.603 | 25m18s |
| 5 | A Primeira República | 21 | 3.245 | 22m19s |
| 6 | A Espécie | 29 | 4.549 | 31m58s |
| | **Total** | **123** | **21.389** | **2h19m41s** |

Fora do audiobook, de propósito: capa, ficha de direitos, sumário e o
apêndice *Notas e fontes* (bibliografia não se narra). Duas notas de revisão
esquecidas no manuscrito (`(Livro 3 — v3 — revisão de estilo…)` no cap. 4 e
`(Livro 3 — v7 — …)` no cap. 5) foram removidas do texto narrado.

---

## Para montar de novo — na sua máquina

Só se precisar regerar (ex.: regravar um bloco). Precisa de Python 3.9+ e ffmpeg no PATH.

```bash
# Windows:  winget install Gyan.FFmpeg    (abra um terminal novo depois)
# macOS:    brew install ffmpeg

cd audiobook-livro3
python3 pipeline/produzir.py
```

Um comando. Ele baixa os 123 blocos, confere cada um, cola com os respiros,
aplica o ritmo, masteriza e exporta os 6 MP3 em `03-capitulos/`, com o
`REGISTRO-PRODUCAO.md` do livro no fim. Uns 10 minutos.

**Se ele parar num bloco** dizendo `TRUNCOU?`, o motor cortou aquele bloco
no meio. Me manda o número (ex.: "cap03 bloco 17") que eu regravo só ele e
te devolvo a URL nova para colar no roteiro.

**Faça isso logo.** As URLs do Higgsfield são do CDN dele e não têm garantia
de prazo — o Livro 1 vive só nesses links até hoje. Depois de montar, os MP3
finais são seus; suba para o Drive ao lado do Livro 2.

---

## Como foi feito

```
manuscrito .docx
   │  extrair.py      capítulos pelo estilo Heading1; capa, sumário, apêndice e
   │                  notas de revisão ficam de fora
   ▼
01-blocos/capNN.txt
   │  fatiar.py       blocos de ~180 palavras, nunca partindo parágrafo;
   │                  blocos curtos são reequilibrados com o vizinho
   ▼
capNN.roteiro.json
   │  partitura.py    aplica a dramatização (capNN.partitura.txt) e PROVA que
   │                  nenhuma palavra mudou — só pontuação, quebra e ênfase
   │  normalizar.py   anos, números, siglas → grafia falável (texto_falado)
   ▼
Higgsfield          lotes.py monta lotes de 12; text2speech_v2 / elevenlabs
   ▼
montar.py           baixa · QC de truncamento · respiros por bloco · atempo 1.08
                    · loudnorm −19 LUFS / −3 dBTP · fades · MP3 192k mono + ID3
```

O texto original de cada bloco fica em `texto`, intacto. O que foi para o
motor está em `texto_falado`. A direção de cada bloco está em `direcao`.

---

## A dramatização

Está em `PARTITURA-v2.md`. O que vale saber:

- **Pausa entre blocos escolhida bloco a bloco** — 0,9 s (respiro), 1,4 s
  (virada emocional), 2,2 s (corte de cena). No Livro 2 era fixo.
- **Curva do capítulo**: confidência → construção → pico → pouso. Cada
  capítulo abre baixo e perto, e o CAPS — no máximo 3 por capítulo — só
  entra no pico.
- **Pergunta retórica ganha silêncio depois**, para o ouvinte responder.
- **Anáfora em linhas separadas**, para o motor subir o tom a cada retomada.
- **Masterização a −19 LUFS** em todos os capítulos, padrão ACX — o ouvinte
  não mexe no volume entre faixas.

---

## Estrutura

```
00-fontes/        o manuscrito (não vai para o git)
01-blocos/        texto por capítulo, partitura e roteiro JSON com as URLs
02-brutos/        MP3 crus baixados do Higgsfield (gerado na montagem)
03-capitulos/     os 6 MP3 finais (gerado na montagem)
pipeline/         extrair · fatiar · partitura · normalizar · lotes · montar · produzir
PARTITURA-v2.md   o método de narração
```
