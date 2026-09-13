#!/usr/bin/env python3
"""Extrai o texto de um manuscrito (.docx, .txt ou .md) e separa em capitulos.

Sem dependencias externas: .docx e um zip com word/document.xml, e nos lemos
direto o XML. Cada <w:p> vira um paragrafo; <w:br> e <w:tab> viram espaco.

Uso:
    python3 extrair.py ../00-fontes/Livro3.docx ../01-blocos
    python3 extrair.py ../00-fontes/Livro3.docx ../01-blocos --listar

O resultado e um arquivo por capitulo: cap01.txt, cap02.txt, ... e um
capitulos.json com titulo e contagem de palavras de cada um.
"""

import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path
from xml.etree import ElementTree

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"

# Titulos de capitulo que aparecem sozinhos numa linha. Cobre os formatos
# usados nos livros 1 e 2: "CAPITULO 1", "Capitulo 1 - O Contrato", "1. O Teatro".
PADROES_CAPITULO = [
    re.compile(r"^cap[ií]tulo\s+([0-9]{1,2}|[ivxIVX]{1,5})\b[\s\.\-–—:]*(.*)$", re.I),
    re.compile(r"^cap\.?\s*([0-9]{1,2})\b[\s\.\-–—:]*(.*)$", re.I),
    re.compile(r"^([0-9]{1,2})\s*[\.\-–—:]\s*(\S.{2,60})$"),
]

# Secoes que nao sao capitulo mas quebram o fluxo (viram capitulo proprio,
# porque no audiobook cada uma e uma faixa).
PADROES_SECAO = re.compile(
    r"^(pref[aá]cio|pr[oó]logo|introdu[cç][aã]o|ep[ií]logo|conclus[aã]o|"
    r"posf[aá]cio|agradecimentos|sobre o autor|ap[eê]ndice)\b",
    re.I,
)


def texto_do_docx(caminho):
    """Devolve a lista de paragrafos de um .docx, na ordem."""
    return [texto for _, texto in paragrafos_do_docx(caminho)]


def paragrafos_do_docx(caminho):
    """Devolve [(estilo, texto)] por paragrafo. Estilo e o pStyle do Word
    ("Heading1" marca capitulo no manuscrito do Livro 3)."""
    with zipfile.ZipFile(caminho) as z:
        xml = z.read("word/document.xml")
    raiz = ElementTree.fromstring(xml)
    paragrafos = []
    for p in raiz.iter(f"{W}p"):
        estilo = p.find(f"{W}pPr/{W}pStyle")
        estilo = estilo.get(f"{W}val", "") if estilo is not None else ""
        pedacos = []
        for no in p.iter():
            if no.tag == f"{W}t":
                pedacos.append(no.text or "")
            elif no.tag in (f"{W}br", f"{W}tab"):
                pedacos.append(" ")
        linha = "".join(pedacos).strip()
        if linha:
            paragrafos.append((estilo, linha))
    return paragrafos


def texto_do_txt(caminho):
    bruto = Path(caminho).read_text(encoding="utf-8", errors="replace")
    # Markdown: tira marcacao de titulo, mantendo o texto do titulo.
    linhas = [re.sub(r"^#{1,6}\s*", "", l).strip() for l in bruto.splitlines()]
    return [l for l in linhas if l]


def limpar(linha):
    """Normaliza tipografia que atrapalha a leitura em voz alta."""
    linha = unicodedata.normalize("NFC", linha)
    linha = linha.replace(" ", " ")           # espaco duro
    linha = linha.replace("​", "")            # zero-width
    linha = re.sub(r"[“”]", '"', linha)
    linha = re.sub(r"[‘’]", "'", linha)
    linha = re.sub(r"\.\.\.", "…", linha)          # reticencias como um caractere
    linha = re.sub(r"[ \t]+", " ", linha)
    return linha.strip()


# Nota de revisao esquecida no manuscrito, entre parenteses, no estilo
# "(Livro 3 — v7 — revisao de estilo, 05/09/2026 — ...)". Nunca vai para o audio.
NOTA_EDITORIAL = re.compile(
    r"^\(\s*Livro\s+\d\s*[—–-]\s*v\d+\b.*\)\s*$", re.I | re.S
)


def e_nota_editorial(linha):
    return bool(NOTA_EDITORIAL.match(linha))


def e_titulo(linha):
    """Se a linha for titulo de capitulo/secao, devolve (numero, titulo)."""
    if len(linha) > 80:
        return None
    for padrao in PADROES_CAPITULO:
        m = padrao.match(linha)
        if m:
            numero, titulo = m.group(1), (m.group(2) or "").strip()
            return numero, titulo
    if PADROES_SECAO.match(linha):
        return None, linha.strip()
    # Linha curta, toda em maiuscula, sem pontuacao final: titulo solto.
    if (
        len(linha) <= 60
        and linha == linha.upper()
        and any(c.isalpha() for c in linha)
        and not linha.endswith((".", "!", "?", ":", ";", ","))
    ):
        return None, linha.strip().title()
    return None


def separar_capitulos(paragrafos, notas_removidas=None):
    """`paragrafos` e uma lista de textos ou de (estilo, texto).

    Se algum paragrafo vier com estilo Heading1, ele e a unica marca de
    capitulo que conta — e tudo antes do primeiro Heading1 (capa, ficha
    de direitos, sumario) fica de fora, porque nao se narra.
    """
    pares = [p if isinstance(p, tuple) else ("", p) for p in paragrafos]
    tem_heading = any(estilo == "Heading1" for estilo, _ in pares)
    if tem_heading:
        primeiro = next(i for i, (e, _) in enumerate(pares) if e == "Heading1")
        pares = pares[primeiro:]

    capitulos = []
    atual = {"numero": None, "titulo": "Abertura", "paragrafos": []}
    for estilo, bruto in pares:
        linha = limpar(bruto)
        if not linha:
            continue
        if e_nota_editorial(linha):
            if notas_removidas is not None:
                notas_removidas.append((atual["titulo"], linha))
            continue
        if tem_heading:
            achado = (None, "") if estilo == "Heading1" else None
        else:
            achado = e_titulo(linha)
        if achado is not None:
            numero, titulo = achado
            # Titulo vazio ("CAPITULO 3" sozinho): o proximo paragrafo e o nome.
            if atual["paragrafos"] or capitulos:
                capitulos.append(atual)
            atual = {"numero": numero, "titulo": titulo or "", "paragrafos": [],
                     "cabecalho": linha}
            continue
        if not atual["titulo"]:
            atual["titulo"] = linha.rstrip(".")
            continue
        atual["paragrafos"].append(linha)
    capitulos.append(atual)

    # Descarta blocos vazios (capa, folha de rosto) e renumera.
    capitulos = [c for c in capitulos if c["paragrafos"]]
    for i, cap in enumerate(capitulos, start=1):
        cap["indice"] = i
        cap["palavras"] = sum(len(p.split()) for p in cap["paragrafos"])
        if not cap["titulo"]:
            cap["titulo"] = f"Capitulo {i}"
    return capitulos


def ascii_slug(texto):
    s = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    s = re.sub(r"[^A-Za-z0-9]+", "-", s).strip("-")
    return s[:45] or "capitulo"


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    origem = Path(sys.argv[1])
    destino = Path(sys.argv[2])
    so_listar = "--listar" in sys.argv

    if not origem.exists():
        print(f"nao encontrei: {origem}")
        return 1

    if origem.suffix.lower() == ".docx":
        paragrafos = paragrafos_do_docx(origem)
    elif origem.suffix.lower() in (".txt", ".md", ".markdown"):
        paragrafos = texto_do_txt(origem)
    else:
        print(f"formato nao suportado: {origem.suffix} (use .docx, .txt ou .md)")
        return 1

    notas = []
    capitulos = separar_capitulos(paragrafos, notas_removidas=notas)

    # Apendice de notas e fontes e leitura de referencia, nao de ouvido:
    # fica fora do audiobook a menos que o Caio peca (--com-apendice).
    if "--com-apendice" not in sys.argv:
        fora = [c for c in capitulos
                if re.match(r"^ap[eê]ndice", c.get("cabecalho", "") + " " + c["titulo"], re.I)
                or re.match(r"^ap[eê]ndice", c["titulo"], re.I)]
        capitulos = [c for c in capitulos if c not in fora]
        for i, cap in enumerate(capitulos, start=1):
            cap["indice"] = i
        for c in fora:
            print(f"fora do audiobook: {c['titulo']} ({c['palavras']} palavras) — use --com-apendice para incluir")

    if notas:
        print(f"\n{len(notas)} nota(s) de revisao removida(s) do texto narrado:")
        for onde, nota in notas:
            print(f"  [{onde}] {nota[:120]}{'…' if len(nota) > 120 else ''}")
        print()
    total = sum(c["palavras"] for c in capitulos)

    horas = total / 190 / 60
    tempo = f"{horas:.1f} h" if horas >= 1 else f"{total / 190:.0f} min"
    print(f"{origem.name}: {len(capitulos)} capitulos, {total:,} palavras".replace(",", "."))
    print(f"duracao estimada a 190 ppm: {tempo}\n")
    for cap in capitulos:
        mins = cap["palavras"] / 190
        # Menos de 30 palavras quase sempre e capa, folha de rosto ou dedicatoria:
        # nao vira faixa do audiobook sem o Caio mandar.
        aviso = "   <-- capa/folha de rosto? confira" if cap["palavras"] < 30 else ""
        print(f"  {cap['indice']:>2}. {cap['titulo'][:44]:<46} {cap['palavras']:>6} pal.  ~{mins:>5.1f} min{aviso}")

    if so_listar:
        return 0

    destino.mkdir(parents=True, exist_ok=True)
    indice = []
    for cap in capitulos:
        nome = f"cap{cap['indice']:02d}-{ascii_slug(cap['titulo'])}"
        arquivo = destino / f"{nome}.txt"
        arquivo.write_text("\n\n".join(cap["paragrafos"]) + "\n", encoding="utf-8")
        indice.append(
            {
                "indice": cap["indice"],
                "titulo": cap["titulo"],
                "arquivo": arquivo.name,
                "palavras": cap["palavras"],
            }
        )
    (destino / "capitulos.json").write_text(
        json.dumps(indice, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"\nescrito em {destino}/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
