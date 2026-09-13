#!/usr/bin/env python3
"""Monta os lotes de geracao para o Higgsfield e grava os resultados no roteiro.

O motor recebe 12 blocos por chamada. Cada bloco tem um indice global
unico no livro: capitulo * 100 + numero do bloco (301 = cap. 3, bloco 1),
para nunca confundir jobs de capitulos diferentes.

    python3 lotes.py pedir cap03 2          # JSON do 2o lote do cap. 3 (blocos 13-24)
    python3 lotes.py jobs '<json>'          # grava job_id por indice
    python3 lotes.py urls '<json>'          # grava url por indice
    python3 lotes.py status                 # o que falta

O JSON de `jobs` e `urls` e a resposta do Higgsfield, colada como veio:
uma lista de objetos com `index` e `job_id` (ou `result_url`).
"""

import json
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
BLOCOS = RAIZ / "01-blocos"
VOZ = "d0d94c1c-e9c3-4d1c-afff-bb2839e487a7"
TAMANHO_LOTE = 12


def roteiros():
    return {p.name[:5]: p for p in sorted(BLOCOS.glob("cap0*.roteiro.json"))}


def carregar(cap):
    p = roteiros()[cap]
    return p, json.loads(p.read_text(encoding="utf-8"))


def salvar(p, dados):
    p.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def indice_global(cap, n):
    return int(cap[3:5]) * 100 + n


def pedir(cap, lote):
    _, r = carregar(cap)
    ini = (lote - 1) * TAMANHO_LOTE
    blocos = r["blocos"][ini:ini + TAMANHO_LOTE]
    if not blocos:
        print(f"{cap}: lote {lote} nao existe ({len(r['blocos'])} blocos)")
        return 1
    pedidos = [
        {
            "index": indice_global(cap, b["n"]),
            "params": {
                "model": "text2speech_v2",
                "variant": "elevenlabs",
                "voice_type": "element",
                "voice_id": VOZ,
                "use_unlim": False,
                "prompt": b["texto_falado"],
            },
        }
        for b in blocos
    ]
    print(json.dumps({"requests": pedidos}, ensure_ascii=False))
    return 0


def gravar(campo, itens):
    """campo: 'job_id' ou 'url'. itens: lista com index + job_id/result_url."""
    por_cap = {}
    for it in itens:
        idx = int(it["index"])
        cap = f"cap{idx // 100:02d}"
        valor = it.get("job_id") if campo == "job_id" else it.get("result_url") or it.get("url")
        if valor:
            por_cap.setdefault(cap, {})[idx % 100] = valor
    total = 0
    for cap, mapa in por_cap.items():
        p, r = carregar(cap)
        for b in r["blocos"]:
            if b["n"] in mapa:
                b[campo] = mapa[b["n"]]
                total += 1
        salvar(p, r)
    print(f"{total} {campo}(s) gravados")


def status():
    for cap, p in roteiros().items():
        r = json.loads(p.read_text(encoding="utf-8"))
        n = len(r["blocos"])
        jobs = sum(1 for b in r["blocos"] if b.get("job_id"))
        urls = sum(1 for b in r["blocos"] if b.get("url"))
        lotes = -(-n // TAMANHO_LOTE)
        marca = "pronto" if urls == n else ""
        print(f"{cap} {r['titulo']:<24} {n:>2} blocos  {lotes} lotes  jobs {jobs:>2}/{n}  urls {urls:>2}/{n}  {marca}")


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    cmd = sys.argv[1]
    if cmd == "pedir":
        return pedir(sys.argv[2], int(sys.argv[3]))
    if cmd in ("jobs", "urls"):
        dados = json.loads(sys.argv[2])
        itens = dados if isinstance(dados, list) else (dados.get("jobs") or dados.get("results") or dados)
        gravar("job_id" if cmd == "jobs" else "url", itens)
        return 0
    if cmd == "status":
        status()
        return 0
    print(__doc__)
    return 1


if __name__ == "__main__":
    sys.exit(main())
