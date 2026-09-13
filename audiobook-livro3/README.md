# Audiobook — A Última Revolução, Livro 3

Tudo pronto para produzir. Falta só o manuscrito.

**Voz:** Caio Loeben — Narrador · Higgsfield `d0d94c1c-e9c3-4d1c-afff-bb2839e487a7`
(clone `element`) — **testado e respondendo em 13/09/2026.**

---

## Onde entra o livro

Joga o manuscrito aqui:

```
00-fontes/
```

Aceita **.docx**, **.txt** ou **.md**. O `.docx` é o melhor — foi o formato
dos Livros 1 e 2, e o extrator lê os capítulos direto dele.
(PDF não: o texto sai com quebras de linha no meio das frases e estraga o
fatiamento. Se só existir PDF, exporte para .docx no Word antes.)

---

## Como roda

### Aqui, comigo (eu faço)

```
1. extrair.py      manuscrito  ->  um arquivo por capítulo
2. fatiar.py       capítulo    ->  blocos de ~180 palavras
3. dramatização    aplico a Partitura v2, bloco a bloco
4. normalizar.py   1822 -> "mil oitocentos e vinte e dois", CPI -> "C.P.I."
5. Higgsfield      gero o áudio de cada bloco com a sua voz
```

No fim eu gravo a URL de cada bloco no roteiro e te entrego a pasta.

### Na sua máquina (um comando)

```bash
python3 pipeline/produzir.py
```

Ele baixa tudo, confere, monta e exporta os capítulos em `03-capitulos/`.
Precisa de Python 3.9+ e ffmpeg no PATH — nada além disso.

> **Por que a montagem não roda aqui:** a política de rede desta sessão
> bloqueia o CDN do Higgsfield (`cloudfront.net`), então eu gero o áudio mas
> não consigo baixar os arquivos. É a mesma divisão do Livro 2, onde a
> montagem também foi no PC.

---

## O que a montagem faz

1. **Baixa** cada bloco e mede a duração
2. **Confere** — bloco muito mais curto que o previsto significa que o TTS
   truncou. Ele **para** e diz qual bloco regravar, em vez de entregar um
   capítulo com um pedaço faltando
3. **Cola** com o respiro que cada bloco pediu (0,9 / 1,4 / 2,2 s)
4. **Acelera** +8% (`atempo=1.08`) — o ritmo dos Livros 1 e 2, ~190 ppm
5. **Masteriza** em dois passos: −19 LUFS, pico −3 dBTP (dentro da faixa ACX)
6. **Exporta** MP3 192 kbps / 44,1 kHz / mono, com ID3 de audiobook

---

## O que melhorou desde o Livro 2

| | Livro 2 | Livro 3 |
|---|---|---|
| Pausa entre blocos | 0,9 s fixo | 0,9 / 1,4 / 2,2 s, escolhida bloco a bloco |
| Volume entre capítulos | sem controle | −19 LUFS em todos, padrão ACX |
| Bloco truncado | só se percebia ouvindo | detectado antes de montar |
| Números e siglas | na mão | `normalizar.py` acha e propõe |
| Pontas da faixa | corte seco | 0,4 s de ar na entrada, 1,8 s na saída, fades |
| Metadados | nenhum | título, álbum, faixa, gênero Audiobook |

O item do volume é o que o ouvinte mais sente: sem ele, cada capítulo sai num
nível diferente e ele mexe no volume a cada faixa.

---

## Estrutura

```
00-fontes/        o manuscrito (entra aqui)
01-blocos/        texto por capítulo + roteiro JSON de cada um
02-brutos/        MP3 crus do Higgsfield, por capítulo
03-capitulos/     os MP3 finais
pipeline/         extrair · fatiar · normalizar · montar · produzir
PARTITURA-v2.md   o método de narração
```

O roteiro JSON de cada capítulo guarda, por bloco: o **texto original**
intacto, o **texto falado** com as marcas, a **direção**, a **pausa** e a
**URL** do áudio. Regravar um bloco só mexe naquele bloco.

---

## Custo

0,3 crédito por bloco curto medido no teste. Os Livros 1 e 2 ficaram em
~330 créditos o livro inteiro. Saldo hoje: **3.000 créditos** (plano ultra).
Sobra folga para regravar o que for preciso.
