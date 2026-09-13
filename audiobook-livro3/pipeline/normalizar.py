#!/usr/bin/env python3
"""Aponta o que o motor de TTS le errado e propoe a grafia falada.

Regra de ouro do projeto: o texto do livro nao muda. Essa troca acontece SO
no que vai para o motor — o arquivo-fonte em 01-blocos/ continua intacto.

O que o motor erra em portugues:
  - anos e numeros grandes ("1822" vira "mil oitocentos e vinte e dois")
  - siglas que ele tenta ler como palavra (CPI, ONU, STF, PIB)
  - simbolos (%, R$, §, art.)
  - ordinais e algarismos romanos

Uso:
    python3 normalizar.py ../01-blocos/cap01-o-contrato.roteiro.json          # so relata
    python3 normalizar.py ../01-blocos/cap01-o-contrato.roteiro.json --aplicar
"""

import json
import re
import sys
from pathlib import Path

UNI = ["zero", "um", "dois", "tres", "quatro", "cinco", "seis", "sete", "oito", "nove"]
DEZ_A_DEZENOVE = [
    "dez", "onze", "doze", "treze", "quatorze", "quinze",
    "dezesseis", "dezessete", "dezoito", "dezenove",
]
DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta",
           "sessenta", "setenta", "oitenta", "noventa"]
CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos",
            "seiscentos", "setecentos", "oitocentos", "novecentos"]

# Siglas que o motor precisa soletrar, com a grafia pontuada que forca isso.
# So as que o brasileiro soletra. PIB, ONU, SUS, OTAN se falam como palavra
# e o motor ja acerta — ficam de fora de proposito.
SIGLAS = {
    "CPI": "C.P.I.", "STF": "S.T.F.", "STJ": "S.T.J.", "TSE": "T.S.E.",
    "CPF": "C.P.F.", "CNPJ": "C.N.P.J.", "PEC": "P.E.C.", "TCU": "T.C.U.",
    "OAB": "O.A.B.", "IBGE": "I.B.G.E.", "BNDES": "B.N.D.E.S.",
    "FGTS": "F.G.T.S.", "INSS": "I.N.S.S.", "IPTU": "I.P.T.U.",
    "IPVA": "I.P.V.A.", "FMI": "F.M.I.", "EUA": "Estados Unidos",
    "ONG": "O.N.G.", "ONGs": "O.N.G.s", "IA": "I.A.", "PT": "P.T.", "PL": "P.L.", "QI": "Q.I.",
}

ROMANOS = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}


def ate_999(n):
    if n == 100:
        return "cem"
    partes = []
    c, resto = divmod(n, 100)
    if c:
        partes.append(CENTENAS[c])
    d, u = divmod(resto, 10)
    if d == 1:
        partes.append(DEZ_A_DEZENOVE[u])
    else:
        if d:
            partes.append(DEZENAS[d])
        if u:
            partes.append(UNI[u])
    return " e ".join(partes)


def por_extenso(n):
    """Numero cardinal ate 999.999 em portugues."""
    if n == 0:
        return "zero"
    if n < 1000:
        return ate_999(n)
    milhares, resto = divmod(n, 1000)
    cabeca = "mil" if milhares == 1 else f"{ate_999(milhares)} mil"
    if resto == 0:
        return cabeca
    ligacao = " e " if (resto < 100 or resto % 100 == 0) else " "
    return cabeca + ligacao + ate_999(resto)


def ano_por_extenso(a):
    """1822 -> mil oitocentos e vinte e dois. 2026 -> dois mil e vinte e seis."""
    return por_extenso(a)


def romano_para_int(s):
    total, anterior = 0, 0
    for c in reversed(s.upper()):
        v = ROMANOS.get(c, 0)
        total = total - v if v < anterior else total + v
        anterior = max(anterior, v)
    return total


def achar_trocas(texto):
    """Devolve [(original, falado, motivo)] sem alterar nada."""
    trocas = []

    for m in re.finditer(r"\b(1[0-9]{3}|20[0-9]{2})\b", texto):
        ano = int(m.group())
        trocas.append((m.group(), ano_por_extenso(ano), "ano"))

    for m in re.finditer(r"\b\d{1,3}(?:\.\d{3})+\b", texto):
        n = int(m.group().replace(".", ""))
        if n <= 999999:
            trocas.append((m.group(), por_extenso(n), "numero grande"))

    for m in re.finditer(r"\b(\d{1,3}),(\d{1,2})\b", texto):
        inteiro, decimal = int(m.group(1)), m.group(2)
        falado = f"{por_extenso(inteiro)} virgula {' '.join(UNI[int(d)] for d in decimal)}"
        trocas.append((m.group(), falado, "decimal"))

    for m in re.finditer(r"(\d+)\s*%", texto):
        trocas.append((m.group(), f"{por_extenso(int(m.group(1)))} por cento", "percentual"))

    for m in re.finditer(r"R\$\s*([\d\.]+)", texto):
        limpo = m.group(1).replace(".", "")
        if limpo.isdigit() and int(limpo) <= 999999:
            trocas.append((m.group(), f"{por_extenso(int(limpo))} reais", "moeda"))

    for sigla, falado in SIGLAS.items():
        if re.search(rf"\b{sigla}\b", texto):
            trocas.append((sigla, falado, "sigla"))

    for m in re.finditer(r"\b(?:s[eé]culo|Artigo|artigo|art\.)\s+([IVXLCDM]{2,})\b", texto):
        n = romano_para_int(m.group(1))
        if n:
            trocas.append((m.group(1), por_extenso(n), "algarismo romano"))

    for original, falado, motivo in [
        ("§", "paragrafo", "simbolo"),
        ("&", "e", "simbolo"),
        ("nº", "numero", "abreviacao"),
        ("art.", "artigo", "abreviacao"),
    ]:
        if original in texto:
            trocas.append((original, falado, motivo))

    # Deduplica preservando a ordem.
    vistos, unicas = set(), []
    for t in trocas:
        if t[0] not in vistos:
            vistos.add(t[0])
            unicas.append(t)
    return unicas


def aplicar(texto, trocas):
    # Do mais longo para o mais curto, pra "1822" nao virar peca de "18".
    for original, falado, _ in sorted(trocas, key=lambda t: -len(t[0])):
        texto = re.sub(rf"(?<!\w){re.escape(original)}(?!\w)", falado, texto)
    return texto


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        print(__doc__)
        return 1
    caminho = Path(args[0])
    vai_aplicar = "--aplicar" in sys.argv

    roteiro = json.loads(caminho.read_text(encoding="utf-8"))
    total = 0
    for bloco in roteiro["blocos"]:
        base = bloco.get("texto_falado") or bloco["texto"]
        trocas = achar_trocas(base)
        if not trocas:
            continue
        total += len(trocas)
        print(f"\nbloco {bloco['n']}:")
        for original, falado, motivo in trocas:
            print(f"   {original!r} -> {falado!r}   ({motivo})")
        if vai_aplicar:
            bloco["texto_falado"] = aplicar(base, trocas)

    if not total:
        print("nada a trocar — o texto ja esta falavel.")
        return 0

    if vai_aplicar:
        caminho.write_text(json.dumps(roteiro, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"\n{total} trocas gravadas em 'texto_falado'. O campo 'texto' segue intacto.")
    else:
        print(f"\n{total} trocas propostas. Rode com --aplicar para gravar.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
