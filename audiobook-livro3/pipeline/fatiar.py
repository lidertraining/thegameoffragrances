#!/usr/bin/env python3
"""Corta um capitulo em blocos de narracao e escreve o roteiro JSON.

Por que fatiar: o motor de TTS perde consistencia de entonacao em textos
longos e, quando falha, falha o bloco inteiro. Blocos de ~180 palavras
(2 a 2,5 min falados) mantem a voz estavel, permitem regravar so o pedaco
ruim e dao a montagem controle sobre cada respiro entre blocos.

O corte NUNCA parte um paragrafo ao meio, a menos que o paragrafo sozinho
passe do teto — ai o corte cai em fronteira de frase.

Uso:
    python3 fatiar.py ../01-blocos/cap01-o-contrato.txt
    python3 fatiar.py ../01-blocos/cap01-o-contrato.txt --alvo 180 --teto 260

Gera cap01-o-contrato.roteiro.json: a lista de blocos com o texto e a pausa
que vem depois de cada um. Esse JSON e o que a dramatizacao edita e o que a
montagem consome.
"""

import json
import re
import sys
from pathlib import Path

ALVO = 180      # palavras por bloco (~2 min narrados a 190 ppm)
TETO = 260      # acima disso, corta em fronteira de frase
PISO = 60       # abaixo disso, funde com o bloco anterior

PAUSA_PADRAO = 0.90   # respiro comum entre blocos
PAUSA_VIRADA = 1.40   # virada de bloco emocional
PAUSA_SECAO = 2.20    # troca de cena / secao dentro do capitulo


def contar(texto):
    return len(texto.split())


def partir_em_frases(paragrafo):
    """Corta em fronteira de frase, preservando reticencias e abreviacoes."""
    protegido = re.sub(r"…", "\x00", paragrafo)
    protegido = re.sub(
        r"\b(Sr|Sra|Dr|Dra|Prof|art|n)\.", lambda m: m.group(1) + "\x01", protegido
    )
    frases = re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Ý\"'])", protegido)
    return [f.replace("\x00", "…").replace("\x01", ".").strip() for f in frases if f.strip()]


def rebalancear(curto, longo, piso):
    """Empurra frases do bloco longo para o curto ate os dois ficarem legiveis.

    Usado quando fundir estouraria o teto: em vez de deixar um bloco de 20
    palavras (que sai com entonacao de frase solta), reparte o par ao meio.
    """
    frases_a = partir_em_frases(curto.replace("\n\n", " "))
    frases_b = partir_em_frases(longo.replace("\n\n", " "))
    if not frases_b:
        return None, None
    meta = (contar(curto) + contar(longo)) // 2
    while contar(" ".join(frases_a)) < min(meta, piso * 2) and len(frases_b) > 1:
        frases_a.append(frases_b.pop(0))
    novo_a, novo_b = " ".join(frases_a), " ".join(frases_b)
    if contar(novo_a) < piso or contar(novo_b) < piso:
        return None, None
    return novo_a, novo_b


def fatiar(paragrafos, alvo=ALVO, teto=TETO, piso=PISO):
    blocos = []
    atual = []

    def fechar():
        if atual:
            blocos.append("\n\n".join(atual))
            atual.clear()

    for p in paragrafos:
        n = contar(p)
        # Paragrafo maior que o teto sozinho: quebra por frase.
        if n > teto:
            fechar()
            frases, acumulado = [], 0
            for frase in partir_em_frases(p):
                if acumulado and acumulado + contar(frase) > alvo:
                    blocos.append(" ".join(frases))
                    frases, acumulado = [], 0
                frases.append(frase)
                acumulado += contar(frase)
            if frases:
                blocos.append(" ".join(frases))
            continue

        atual_n = sum(contar(x) for x in atual)
        if atual and atual_n + n > teto:
            fechar()
        atual.append(p)
        if sum(contar(x) for x in atual) >= alvo:
            fechar()
    fechar()

    # Bloco curto demais quebra a continuidade da voz (o motor recomeca a
    # entonacao do zero a cada bloco). Funde com o vizinho: para a frente
    # quando ha um proximo, senao para tras.
    i = 0
    while i < len(blocos):
        if len(blocos) > 1 and contar(blocos[i]) < piso:
            if i + 1 < len(blocos) and contar(blocos[i]) + contar(blocos[i + 1]) <= teto:
                blocos[i] = blocos[i] + "\n\n" + blocos.pop(i + 1)
                continue
            # Nao cabe fundir: reequilibra o par, passando frases do vizinho
            # grande para o curto ate os dois ficarem apresentaveis.
            if i + 1 < len(blocos):
                a, b = rebalancear(blocos[i], blocos[i + 1], piso)
                if a and b:
                    blocos[i], blocos[i + 1] = a, b
                    i += 1
                    continue
            if i > 0:
                blocos[i - 1] = blocos[i - 1] + "\n\n" + blocos.pop(i)
                i -= 1
                continue
        i += 1
    return blocos


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        print(__doc__)
        return 1

    def opcao(nome, padrao):
        if nome in sys.argv:
            return int(sys.argv[sys.argv.index(nome) + 1])
        return padrao

    origem = Path(args[0])
    alvo = opcao("--alvo", ALVO)
    teto = opcao("--teto", TETO)

    texto = origem.read_text(encoding="utf-8")
    paragrafos = [p.strip() for p in texto.split("\n\n") if p.strip()]
    blocos = fatiar(paragrafos, alvo=alvo, teto=teto)

    titulo = re.sub(r"^cap\d+-", "", origem.stem).replace("-", " ").title()
    roteiro = {
        "capitulo": origem.stem,
        "titulo": titulo,
        "voz": "d0d94c1c-e9c3-4d1c-afff-bb2839e487a7",
        "ritmo": 1.08,
        "blocos": [
            {
                "n": i,
                "texto": b,
                "palavras": contar(b),
                "pausa_depois": PAUSA_PADRAO,
                "direcao": "",
                "job_id": None,
                "url": None,
            }
            for i, b in enumerate(blocos, start=1)
        ],
    }
    # O ultimo bloco fecha o capitulo: silencio maior antes do corte.
    roteiro["blocos"][-1]["pausa_depois"] = PAUSA_SECAO

    destino = origem.with_suffix(".roteiro.json")
    destino.write_text(json.dumps(roteiro, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    total = sum(b["palavras"] for b in roteiro["blocos"])
    print(f"{origem.name}: {len(blocos)} blocos, {total} palavras")
    print(f"duracao estimada: {total / 190:.1f} min a 190 ppm")
    for b in roteiro["blocos"]:
        alerta = "  <-- longo" if b["palavras"] > teto else ""
        print(f"  bloco {b['n']:>2}: {b['palavras']:>4} pal.{alerta}")
    print(f"\nroteiro: {destino}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
