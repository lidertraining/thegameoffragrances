#!/usr/bin/env python3
"""Baixa os blocos gerados e monta o capitulo final.

Cadeia de montagem:

  1. baixa cada bloco (MP3 do Higgsfield) e mede a duracao
  2. QC: bloco muito mais curto que o previsto = TTS truncou. Avisa e para.
  3. concatena com o respiro pedido por bloco (pausa_depois, em segundos)
  4. aplica o ritmo (atempo 1.08 = +8%, o padrao dos livros 1 e 2)
  5. normaliza o loudness em dois passos para -19 LUFS / pico -3 dBTP
     (faixa ACX: RMS entre -23 e -18 dB, pico <= -3 dB)
  6. fade de 120 ms nas pontas, 0,4 s de ar na entrada, 1,8 s na saida
  7. exporta MP3 192 kbps / 44,1 kHz / mono com ID3 de audiobook

O passo 5 e o que faltava no Livro 2: sem ele, cada capitulo sai num volume
um pouco diferente e o ouvinte mexe no volume a cada faixa.

Uso:
    python3 montar.py ../01-blocos/cap01-o-contrato.roteiro.json
    python3 montar.py ../01-blocos/cap01-o-contrato.roteiro.json --so-baixar
"""

import json
import re
import shutil
import subprocess
import sys
import tempfile
import unicodedata
import urllib.request
from pathlib import Path

LUFS_ALVO = -19.0     # dentro da faixa ACX, com folga
PICO_ALVO = -3.0      # dBTP
LRA_ALVO = 11.0
AR_INICIO = 0.4
AR_FIM = 1.8
FADE = 0.12
PPM = 140             # palavras/min BRUTAS (antes do atempo), medidas no Livro 3
TOLERANCIA_QC = 0.80  # abaixo de 80% do previsto, o bloco truncou

ALBUM = "A Ultima Revolucao — Livro 3"
ARTISTA = "Caio Loeben"


def ffmpeg(*args, captura=False):
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args]
    return subprocess.run(cmd, check=True, capture_output=captura, text=True)


def duracao(caminho):
    saida = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(caminho)],
        check=True, capture_output=True, text=True,
    )
    return float(saida.stdout.strip())


def baixar(url, destino):
    if destino.exists() and destino.stat().st_size > 10_000:
        return destino
    destino.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "audiobook/1.0"})
    with urllib.request.urlopen(req, timeout=180) as r, open(destino, "wb") as f:
        shutil.copyfileobj(r, f)
    return destino


def medir_loudness(caminho):
    """Primeiro passo do loudnorm: mede o material e devolve os valores."""
    p = subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(caminho), "-af",
         f"loudnorm=I={LUFS_ALVO}:TP={PICO_ALVO}:LRA={LRA_ALVO}:print_format=json",
         "-f", "null", "-"],
        capture_output=True, text=True,
    )
    bloco = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p.stderr, re.S)
    if not bloco:
        return None
    return json.loads(bloco.group())


def slug(texto):
    s = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        print(__doc__)
        return 1

    roteiro_path = Path(args[0])
    roteiro = json.loads(roteiro_path.read_text(encoding="utf-8"))
    blocos = roteiro["blocos"]
    raiz = roteiro_path.parent.parent
    brutos = raiz / "02-brutos" / roteiro["capitulo"]
    finais = raiz / "03-capitulos"
    finais.mkdir(parents=True, exist_ok=True)

    faltando = [b["n"] for b in blocos if not b.get("url")]
    if faltando:
        print(f"sem URL nos blocos: {faltando}")
        print("gere esses blocos no Higgsfield e grave a url no roteiro antes de montar.")
        return 1

    # 1 + 2: baixa e confere
    print(f"{roteiro['titulo']} — {len(blocos)} blocos")
    problemas = []
    for b in blocos:
        arq = brutos / f"bloco-{b['n']:02d}.mp3"
        baixar(b["url"], arq)
        d = duracao(arq)
        b["_arquivo"] = str(arq)
        b["_duracao"] = d
        previsto = b["palavras"] / PPM * 60
        razao = d / previsto if previsto else 1
        marca = ""
        if razao < TOLERANCIA_QC:
            marca = f"  <-- TRUNCOU? {razao:.0%} do previsto"
            problemas.append(b["n"])
        print(f"  bloco {b['n']:>2}: {d / 60:>5.2f} min  ({b['palavras']:>4} pal.){marca}")

    if problemas:
        print(f"\nblocos suspeitos de truncamento: {problemas}")
        print("regrave esses blocos antes de montar (ou passe --forcar para ignorar).")
        if "--forcar" not in sys.argv:
            return 1

    bruto_total = sum(b["_duracao"] for b in blocos)
    pausas = sum(b.get("pausa_depois", 0.9) for b in blocos[:-1])
    print(f"\nbruto: {bruto_total / 60:.1f} min + {pausas:.1f} s de respiros")

    if "--so-baixar" in sys.argv:
        return 0

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        pecas = []

        # 3: tudo para WAV 44,1k mono, intercalando os silencios pedidos.
        ar = tmp / "ar-inicio.wav"
        ffmpeg("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", str(AR_INICIO),
               "-c:a", "pcm_s16le", str(ar))
        pecas.append(ar)

        for i, b in enumerate(blocos):
            voz = tmp / f"voz-{b['n']:02d}.wav"
            ffmpeg("-i", b["_arquivo"], "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", str(voz))
            pecas.append(voz)
            pausa = AR_FIM if i == len(blocos) - 1 else b.get("pausa_depois", 0.9)
            if pausa > 0:
                sil = tmp / f"sil-{b['n']:02d}.wav"
                ffmpeg("-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono",
                       "-t", f"{pausa:.2f}", "-c:a", "pcm_s16le", str(sil))
                pecas.append(sil)

        lista = tmp / "lista.txt"
        # O demuxer concat le caminho com barra normal em todos os sistemas;
        # no Windows a barra invertida do Path quebraria a lista.
        lista.write_text(
            "".join(f"file '{str(p).replace(chr(92), '/')}'\n" for p in pecas),
            encoding="utf-8",
        )
        colado = tmp / "colado.wav"
        ffmpeg("-f", "concat", "-safe", "0", "-i", str(lista), "-c", "copy", str(colado))

        # 4: ritmo
        ritmo = roteiro.get("ritmo", 1.08)
        acelerado = tmp / "ritmo.wav"
        ffmpeg("-i", str(colado), "-filter:a", f"atempo={ritmo}", str(acelerado))

        # 5: loudness em dois passos
        m = medir_loudness(acelerado)
        if m:
            af = (
                f"loudnorm=I={LUFS_ALVO}:TP={PICO_ALVO}:LRA={LRA_ALVO}"
                f":measured_I={m['input_i']}:measured_TP={m['input_tp']}"
                f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
                f":offset={m['target_offset']}:linear=true:print_format=summary"
            )
        else:
            af = f"loudnorm=I={LUFS_ALVO}:TP={PICO_ALVO}:LRA={LRA_ALVO}"

        # 6: fades nas pontas
        total = duracao(acelerado)
        af += f",afade=t=in:st=0:d={FADE},afade=t=out:st={total - FADE:.3f}:d={FADE}"

        # 7: exporta
        numero = re.match(r"cap(\d+)", roteiro["capitulo"])
        faixa = numero.group(1) if numero else "1"
        titulo = roteiro["titulo"]
        saida = finais / f"LIVRO3-CAP{faixa}-{slug(titulo)}.mp3"

        ffmpeg(
            "-i", str(acelerado),
            "-af", af,
            "-ar", "44100", "-ac", "1", "-b:a", "192k",
            "-metadata", f"title={faixa}. {titulo}",
            "-metadata", f"album={ALBUM}",
            "-metadata", f"artist={ARTISTA}",
            "-metadata", f"album_artist={ARTISTA}",
            "-metadata", f"track={int(faixa)}",
            "-metadata", "genre=Audiobook",
            "-metadata", "comment=Narrado com a voz do autor",
            str(saida),
        )

        final = duracao(saida)
        conferencia = medir_loudness(saida)

    print(f"\n{saida.name}")
    print(f"  duracao: {int(final // 60)}min{int(final % 60):02d}s")
    print(f"  tamanho: {saida.stat().st_size / 1e6:.1f} MB")
    if conferencia:
        print(f"  loudness: {float(conferencia['input_i']):.1f} LUFS  "
              f"pico {float(conferencia['input_tp']):.1f} dBTP")

    for b in blocos:
        for campo in ("_arquivo", "_duracao"):
            b.pop(campo, None)
    roteiro["duracao_segundos"] = round(final, 1)
    roteiro_path.write_text(
        json.dumps(roteiro, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
