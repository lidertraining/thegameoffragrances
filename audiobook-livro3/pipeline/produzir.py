#!/usr/bin/env python3
"""Monta todos os capitulos que ja tem URL gravada no roteiro.

Este e o comando que roda no PC do Caio depois que o Claude gerou o audio:

    python3 pipeline/produzir.py

Ele varre 01-blocos/*.roteiro.json, monta cada capitulo que esta completo,
pula os que ainda nao tem audio e, no fim, escreve REGISTRO-PRODUCAO.md com
a ficha tecnica do livro — o mesmo registro que existe para o Livro 2.

Precisa de: Python 3.9+ e ffmpeg no PATH. Mais nada.
"""

import json
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
BLOCOS = RAIZ / "01-blocos"
FINAIS = RAIZ / "03-capitulos"


def checar_ffmpeg():
    try:
        subprocess.run(["ffmpeg", "-version"], capture_output=True, check=True)
        return True
    except (OSError, subprocess.CalledProcessError):
        print("ffmpeg nao encontrado no PATH.")
        print("  Windows:  winget install Gyan.FFmpeg   (e abra um terminal novo)")
        print("  macOS:    brew install ffmpeg")
        print("  Linux:    sudo apt install ffmpeg")
        return False


def main():
    if not checar_ffmpeg():
        return 1

    roteiros = sorted(BLOCOS.glob("*.roteiro.json"))
    if not roteiros:
        print(f"nenhum roteiro em {BLOCOS}/ — rode extrair.py e fatiar.py antes.")
        return 1

    prontos, pendentes, falhas = [], [], []
    for r in roteiros:
        dados = json.loads(r.read_text(encoding="utf-8"))
        sem_url = [b["n"] for b in dados["blocos"] if not b.get("url")]
        if sem_url:
            pendentes.append((dados["titulo"], len(sem_url), len(dados["blocos"])))
            continue
        print(f"\n{'=' * 62}\n{dados['titulo']}\n{'=' * 62}")
        r_saida = subprocess.run(
            [sys.executable, str(RAIZ / "pipeline" / "montar.py"), str(r)] + sys.argv[1:]
        )
        (prontos if r_saida.returncode == 0 else falhas).append(dados["titulo"])

    print(f"\n{'=' * 62}")
    if prontos:
        print(f"montados ({len(prontos)}): " + ", ".join(prontos))
    if falhas:
        print(f"falharam ({len(falhas)}): " + ", ".join(falhas))
    for titulo, faltam, total in pendentes:
        print(f"aguardando audio: {titulo} ({faltam} de {total} blocos sem URL)")

    if prontos and not falhas and not pendentes:
        escrever_registro()
    return 1 if falhas else 0


def escrever_registro():
    """Ficha tecnica do livro, no mesmo formato do registro do Livro 2."""
    linhas = [
        "# Audiobook — A Ultima Revolucao, Livro 3",
        "",
        "## Ficha tecnica",
        "",
        "- **Voz:** Caio Loeben — Narrador (`d0d94c1c-e9c3-4d1c-afff-bb2839e487a7`, `element`)",
        "- **Motor:** Higgsfield -> `generate_audio`, model `text2speech_v2`, variant `elevenlabs`",
        "- **Montagem:** respiros por bloco (0,9 / 1,4 / 2,2 s) -> `atempo=1.08`",
        "- **Masterizacao:** loudnorm dois passos, -19 LUFS / pico -3 dBTP (faixa ACX)",
        "- **Saida:** MP3 192 kbps / 44,1 kHz / mono, com ID3 de audiobook",
        "- **Texto:** preservado palavra por palavra. So entraram pausas, respiracao e enfase.",
        "",
        "## Capitulos",
        "",
        "| # | Titulo | Duracao | Blocos | Palavras |",
        "|---|---|---|---|---|",
    ]
    total_s = total_b = total_p = 0
    for r in sorted(BLOCOS.glob("*.roteiro.json")):
        d = json.loads(r.read_text(encoding="utf-8"))
        seg = d.get("duracao_segundos", 0)
        pal = sum(b["palavras"] for b in d["blocos"])
        total_s += seg
        total_b += len(d["blocos"])
        total_p += pal
        linhas.append(
            f"| {d['capitulo'][3:5]} | {d['titulo']} | "
            f"{int(seg // 60)}min{int(seg % 60):02d} | {len(d['blocos'])} | {pal:,} |".replace(",", ".")
        )
    linhas.append(
        f"| | **Total** | **{int(total_s // 3600)}h{int(total_s % 3600 // 60):02d}min** | "
        f"**{total_b}** | **{total_p:,}** |".replace(",", ".")
    )
    linhas += ["", f"Arquivos finais em `03-capitulos/`.", ""]
    (RAIZ / "REGISTRO-PRODUCAO.md").write_text("\n".join(linhas), encoding="utf-8")
    print(f"\nregistro escrito: REGISTRO-PRODUCAO.md")


if __name__ == "__main__":
    sys.exit(main())
