#!/usr/bin/env python3
"""Aplica a partitura de um capitulo ao roteiro — e prova que o texto nao mudou.

A partitura e um arquivo de texto ao lado do roteiro, um bloco por secao:

    ### 3 | pausa=1.4 | construcao: frases curtas, sobe por acumulo
    Texto do bloco com as marcas…
    quebras de linha onde a voz respira

    e linha em branco na virada.

    ### 4 | pausa=0.9 | ...

O script grava `texto_falado`, `direcao` e `pausa_depois` em cada bloco do
roteiro e recusa qualquer bloco em que as PALAVRAS do texto falado nao sejam
exatamente as do texto original — na mesma ordem, nenhuma a mais, nenhuma a
menos. Pontuacao, quebra de linha e caixa alta sao livres; palavra, nao.

Tambem confere: no maximo 1 palavra em CAPS por bloco e 3 por capitulo, e
pausas so em {0.9, 1.4, 2.2}.

Uso:
    python3 partitura.py ../01-blocos/cap01-O-Bilhete.partitura.txt
    python3 partitura.py ../01-blocos/cap01-O-Bilhete.partitura.txt --so-validar
"""

import json
import re
import sys
from pathlib import Path

PAUSAS = {0.9, 1.4, 2.2}
CABECALHO = re.compile(r"^###\s*(\d+)\s*\|\s*pausa=([\d.]+)\s*\|\s*(.*)$")


def palavras(texto):
    return [w.lower() for w in re.findall(r"\w+", texto)]


def caps_novos(original, falado):
    """Palavras que estao em CAPS no falado e nao estavam no original."""
    orig = set(w for w in re.findall(r"\w+", original) if w.isupper() and len(w) > 1)
    return [w for w in re.findall(r"\w+", falado) if w.isupper() and len(w) > 1 and w not in orig]


def ler_partitura(caminho):
    blocos, atual = {}, None
    for linha in Path(caminho).read_text(encoding="utf-8").splitlines():
        m = CABECALHO.match(linha)
        if m:
            if atual:
                blocos[atual["n"]] = atual
            atual = {"n": int(m.group(1)), "pausa": float(m.group(2)),
                     "direcao": m.group(3).strip(), "linhas": []}
            continue
        if atual is not None:
            atual["linhas"].append(linha.rstrip())
    if atual:
        blocos[atual["n"]] = atual
    for b in blocos.values():
        b["texto"] = "\n".join(b["linhas"]).strip("\n")
    return blocos


def diff_palavras(a, b):
    """Primeira posicao em que as listas divergem, com contexto."""
    for i, (x, y) in enumerate(zip(a, b)):
        if x != y:
            return i, " ".join(a[max(0, i - 4):i + 4]), " ".join(b[max(0, i - 4):i + 4])
    i = min(len(a), len(b))
    return i, " ".join(a[max(0, i - 4):i + 4]), " ".join(b[max(0, i - 4):i + 4])


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        print(__doc__)
        return 1
    part_path = Path(args[0])
    rot_path = part_path.with_name(part_path.name.replace(".partitura.txt", ".roteiro.json"))
    roteiro = json.loads(rot_path.read_text(encoding="utf-8"))
    partitura = ler_partitura(part_path)

    erros, caps_total = [], 0
    faltando = [b["n"] for b in roteiro["blocos"] if b["n"] not in partitura]
    if faltando:
        erros.append(f"blocos sem partitura: {faltando}")

    for b in roteiro["blocos"]:
        p = partitura.get(b["n"])
        if not p:
            continue
        orig, falado = palavras(b["texto"]), palavras(p["texto"])
        if orig != falado:
            i, ctx_o, ctx_f = diff_palavras(orig, falado)
            erros.append(
                f"bloco {b['n']}: palavra {i} diverge\n"
                f"      original: …{ctx_o}…\n"
                f"      falado:   …{ctx_f}…\n"
                f"      ({len(orig)} vs {len(falado)} palavras)"
            )
        caps = caps_novos(b["texto"], p["texto"])
        caps_total += len(caps)
        if len(caps) > 1:
            erros.append(f"bloco {b['n']}: {len(caps)} CAPS ({', '.join(caps)}) — maximo 1")
        if p["pausa"] not in PAUSAS:
            erros.append(f"bloco {b['n']}: pausa {p['pausa']} — use 0.9, 1.4 ou 2.2")
        if not p["direcao"]:
            erros.append(f"bloco {b['n']}: sem direcao")
    if caps_total > 3:
        erros.append(f"{caps_total} CAPS no capitulo — maximo 3")

    if erros:
        print(f"{part_path.name}: {len(erros)} problema(s)\n")
        for e in erros:
            print("  " + e)
        return 1

    if "--so-validar" in sys.argv:
        print(f"{part_path.name}: ok — {len(partitura)} blocos, {caps_total} CAPS, texto integro")
        return 0

    for b in roteiro["blocos"]:
        p = partitura[b["n"]]
        b["texto_falado"] = p["texto"]
        b["direcao"] = p["direcao"]
        b["pausa_depois"] = p["pausa"]
    rot_path.write_text(json.dumps(roteiro, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    viradas = sum(1 for p in partitura.values() if p["pausa"] == 1.4)
    cortes = sum(1 for p in partitura.values() if p["pausa"] == 2.2)
    print(f"{rot_path.name}: {len(partitura)} blocos gravados — "
          f"{caps_total} CAPS, {viradas} viradas, {cortes} cortes de cena, texto integro")
    return 0


if __name__ == "__main__":
    sys.exit(main())
