const estado = { perfumes: [], notas: [], grupoDe: {} };

const NIVEIS = ['Notas de Topo', 'Notas de Coração', 'Notas de Base'];

const FAMILIAS = {
  Floral: { rotulo: '🌸 Floral', desc: 'flores, frutas e doçura delicada' },
  Amber: { rotulo: '🟠 Âmbar (Oriental)', desc: 'especiarias, resinas, baunilha e calor' },
  Woods: { rotulo: '🌳 Amadeirado', desc: 'madeiras, musgos e profundidade' },
  Fresh: { rotulo: '🌊 Fresco', desc: 'cítricos, aquáticos, verdes e aromáticos' },
};

function familiaDoGrupo(grupo) {
  if (!grupo) return null;
  const g = grupo.toUpperCase();
  if (g.includes('CÍTRICOS')) return 'Fresh';
  if (g.includes('FRUTAS') || g.includes('FLORES')) return 'Floral';
  if (g.includes('ESPECIARIAS') || g.includes('GOURMAND') || g.includes('RESINAS') || g.includes('ALMÍSCAR') || g.includes('BEBIDAS')) return 'Amber';
  if (g.includes('MADEIRAS')) return 'Woods';
  if (g.includes('SINTÉTICAS')) return 'Fresh';
  return null;
}

function corTexto(hex) {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return '#fff';
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#1c1826' : '#fff';
}

function embaralhar(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function mostrarTela(id) {
  document.querySelectorAll('.tela').forEach(t => t.classList.remove('ativa'));
  document.getElementById(id).classList.add('ativa');
}

/* Escada de títulos por desempenho (fração da pontuação máxima) */
const TITULOS = [
  [0.85, 'Lenda da Perfumaria! 👑'],
  [0.70, 'Mestre Perfumista! 🏆'],
  [0.55, 'Nariz afiado! ✨'],
  [0.40, 'Nariz em treinamento 👃'],
  [0.20, 'Aprendiz de perfumista 🌱'],
  [0, 'Nariz entupido 🤧'],
];

function tituloPorPontos(pontos, max) {
  return TITULOS.find(([fracao]) => pontos >= max * fracao)[1];
}

/* ============ CATEGORIAS E RANKING ============ */

const CATS = [30, 60, 90, 110, 130, 150, 170, 190, 212, 234];
const MODOS_ROTULO = { adivinhe: '🔍 Adivinhe o Perfume', notas: '🎯 Adivinhe as Notas', quiz: '📚 Quiz de Cultura', mito: '🃏 Verdade ou Mito' };
const caps = { adivinhe: 30, notas: 30 };

function escapar(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function rankingLer() {
  try { return JSON.parse(localStorage.getItem('perfumaria-ranking')) || []; } catch { return []; }
}

function rankingAdicionar(entrada) {
  const r = rankingLer();
  r.push(entrada);
  r.sort((a, b) => b.pontos - a.pontos);
  const top = r.slice(0, 100);
  localStorage.setItem('perfumaria-ranking', JSON.stringify(top));
  return r.indexOf(entrada) + 1;
}

function prepararSalvar(prefixo, modo, pontos, cat) {
  const input = document.getElementById(prefixo + '-nome');
  const btn = document.getElementById(prefixo + '-salvar');
  input.value = localStorage.getItem('perfumaria-nome') || '';
  input.disabled = false;
  btn.disabled = false;
  btn.textContent = '🏆 Salvar no ranking';
  btn.onclick = () => {
    const nome = input.value.trim();
    if (!nome) { input.focus(); return; }
    localStorage.setItem('perfumaria-nome', nome);
    const pos = rankingAdicionar({ nome, pontos, modo, cat, data: new Date().toISOString().slice(0, 10) });
    btn.textContent = `✅ Salvo — ${pos}º lugar geral`;
    btn.disabled = true;
    input.disabled = true;
  };
}

function abrirCategorias(modo) {
  document.getElementById('cat-titulo').textContent = MODOS_ROTULO[modo];
  const melhores = {};
  rankingLer().forEach(e => {
    if (e.modo === modo && e.cat) melhores[e.cat] = Math.max(melhores[e.cat] || 0, e.pontos);
  });
  const lista = document.getElementById('cat-lista');
  lista.innerHTML = '';
  CATS.forEach((cap, i) => {
    const btn = document.createElement('button');
    btn.className = 'card cat-btn';
    btn.innerHTML = `<span class="card-titulo">Categoria ${i + 1} · Top ${cap}</span>
      <span class="card-desc">${cap === 234 ? 'Catálogo completo — todos os 234 perfumes' : `Os ${cap} perfumes mais famosos`}</span>
      ${melhores[cap] ? `<span class="melhor">Seu recorde: ${melhores[cap]} pts</span>` : ''}`;
    btn.addEventListener('click', () => {
      caps[modo] = cap;
      if (modo === 'adivinhe') { mostrarTela('tela-adivinhe'); advIniciar(); }
      else { mostrarTela('tela-notas'); notIniciar(); }
    });
    lista.appendChild(btn);
  });
  mostrarTela('tela-categorias');
}

let rkFiltro = 'todos';

function rkRender() {
  const fEl = document.getElementById('rk-filtros');
  fEl.innerHTML = '';
  [['todos', 'Todos'], ['adivinhe', '🔍 Perfume'], ['notas', '🎯 Notas'], ['quiz', '📚 Quiz'], ['mito', '🃏 V ou M']].forEach(([id, rot]) => {
    const chip = document.createElement('button');
    chip.className = 'nota-chip' + (rkFiltro === id ? ' sel' : '');
    chip.textContent = rot;
    chip.addEventListener('click', () => { rkFiltro = id; rkRender(); });
    fEl.appendChild(chip);
  });
  const lista = document.getElementById('rk-lista');
  const dados = rankingLer().filter(e => rkFiltro === 'todos' || e.modo === rkFiltro).slice(0, 20);
  lista.innerHTML = dados.length ? '' : '<p class="rk-vazio">Nenhuma pontuação salva ainda.<br>Jogue e salve a sua!</p>';
  dados.forEach((e, i) => {
    const div = document.createElement('div');
    div.className = 'rk-item';
    const pos = ['🥇', '🥈', '🥉'][i] || `${i + 1}º`;
    div.innerHTML = `<span class="rk-pos">${pos}</span>
      <span class="rk-nome">${escapar(e.nome)}<span class="rk-info">${MODOS_ROTULO[e.modo] || e.modo}${e.cat ? ' · Top ' + e.cat : ''} · ${e.data}</span></span>
      <span class="rk-pontos">${e.pontos} pts</span>`;
    lista.appendChild(div);
  });
}

function abrirRanking() {
  rkFiltro = 'todos';
  rkRender();
  mostrarTela('tela-ranking');
}

/* ============ ADIVINHE O PERFUME ============ */

const adv = { rodada: 0, pontos: 0, streak: 0, usados: new Set(), atual: null, total: 10 };

function advElegiveis() {
  return estado.perfumes.slice(0, caps.adivinhe).filter(p =>
    !adv.usados.has(p.id) &&
    NIVEIS.every(n => p.piramide && p.piramide[n] && p.piramide[n].length >= 2)
  );
}

function advIniciar() {
  adv.rodada = 0; adv.pontos = 0; adv.streak = 0; adv.usados.clear();
  document.getElementById('adv-fim').classList.add('oculto');
  document.getElementById('adv-conteudo').classList.remove('oculto');
  advNovaRodada();
}

function advNovaRodada() {
  adv.rodada++;
  if (adv.rodada > adv.total) return advFim();

  const elegiveis = advElegiveis();
  if (!elegiveis.length) return advFim();
  const alvo = elegiveis[Math.floor(Math.random() * elegiveis.length)];
  adv.usados.add(alvo.id);

  // distratores da mesma categoria (fama parecida) e mesmo gênero
  const distratores = embaralhar(
    estado.perfumes.slice(0, caps.adivinhe).filter(p => p.id !== alvo.id && p.genero === alvo.genero)
  ).slice(0, 3);
  while (distratores.length < 3) {
    const extra = estado.perfumes[Math.floor(Math.random() * estado.perfumes.length)];
    if (extra.id !== alvo.id && !distratores.includes(extra)) distratores.push(extra);
  }

  adv.atual = alvo;

  document.getElementById('adv-rodada').textContent = `${adv.rodada}/${adv.total}`;
  document.getElementById('adv-pontos').textContent = `${adv.pontos} pts`;
  document.getElementById('adv-streak').textContent = adv.streak >= 2 ? `🔥${adv.streak}` : '';
  document.getElementById('adv-feedback').innerHTML = '';

  const acordesEl = document.getElementById('adv-acordes');
  acordesEl.innerHTML = '';
  (alvo.acordes || []).slice(0, 4).forEach(a => {
    const div = document.createElement('div');
    div.className = 'acorde';
    div.innerHTML = `<div class="acorde-barra" style="width:${a.f}%;background:${a.cor || '#555'}"></div><span style="color:${corTexto(a.cor)}${corTexto(a.cor) !== '#fff' ? ';text-shadow:none' : ''}">${a.a}</span>`;
    acordesEl.appendChild(div);
  });

  const pirEl = document.getElementById('adv-piramide');
  pirEl.innerHTML = '';
  NIVEIS.forEach(nivel => {
    const notas = alvo.piramide[nivel] || [];
    const maxP = Math.max(...notas.map(n => n.p || 0));
    const div = document.createElement('div');
    div.className = 'nivel';
    div.innerHTML = `<h4>${nivel.replace('Notas de ', '')}</h4><div class="notas">${
      notas.map(n => `<span class="nota-chip${n.p === maxP && maxP > 0 ? ' forte' : ''}">${n.n}</span>`).join('')
    }</div>`;
    pirEl.appendChild(div);
  });

  const opcoesEl = document.getElementById('adv-opcoes');
  opcoesEl.innerHTML = '';
  embaralhar([alvo, ...distratores]).forEach(p => {
    const btn = document.createElement('button');
    btn.className = 'opcao';
    btn.textContent = `${p.marca} — ${p.nome}`;
    btn.addEventListener('click', () => advResponder(btn, p));
    opcoesEl.appendChild(btn);
  });
}

function advResponder(btn, escolhido) {
  const certo = escolhido.id === adv.atual.id;
  document.querySelectorAll('#adv-opcoes .opcao').forEach(b => {
    b.disabled = true;
    if (b.textContent === `${adv.atual.marca} — ${adv.atual.nome}`) b.classList.add('certa');
  });
  if (!certo) btn.classList.add('errada');

  const fb = document.getElementById('adv-feedback');
  if (certo) {
    adv.streak++;
    const ganho = 100 + (adv.streak - 1) * 25;
    adv.pontos += ganho;
    fb.innerHTML = `✅ +${ganho} pts!<span class="detalhe">${adv.atual.nome} (${adv.atual.ano || '?'})${adv.atual.perfumistas.length ? ' · nariz: ' + adv.atual.perfumistas[0] : ''}</span>`;
  } else {
    adv.streak = 0;
    fb.innerHTML = `❌ Era ${adv.atual.marca} — ${adv.atual.nome}<span class="detalhe">${adv.atual.ano || ''}${adv.atual.perfumistas.length ? ' · nariz: ' + adv.atual.perfumistas[0] : ''}</span>`;
  }
  document.getElementById('adv-pontos').textContent = `${adv.pontos} pts`;
  setTimeout(advNovaRodada, 1800);
}

function advFim() {
  document.getElementById('adv-conteudo').classList.add('oculto');
  document.getElementById('adv-fim').classList.remove('oculto');
  const max = adv.total * 100 + (25 * (adv.total - 1) * adv.total) / 2;
  const titulo = tituloPorPontos(adv.pontos, max);
  document.getElementById('adv-resultado-final').textContent = `${titulo} — ${adv.pontos} pontos (Top ${caps.adivinhe})`;
  prepararSalvar('adv', 'adivinhe', adv.pontos, caps.adivinhe);
}

/* ============ PERFUME BUILDER ============ */

const bld = { selecao: { 'Notas de Topo': [], 'Notas de Coração': [], 'Notas de Base': [] } };

const MAX_POR_CAMADA = 5;

/* Notas divertidas garantidas no pool de cada camada (além das mais frequentes do dataset) */
const NOTAS_BONUS = {
  'Notas de Topo': ['Manga', 'Melancia', 'Abacaxi', 'Coco', 'Morango', 'Melão', 'Kiwi', 'Tangerina', 'Pera', 'Maçã', 'Hortelã', 'Gengibre', 'Champanhe', 'Maracujá'],
  'Notas de Coração': ['Cereja', 'Pêssego', 'Framboesa', 'Lichia', 'Amora', 'Romã', 'Figo', 'Uva', 'Banana', 'Chá Verde', 'Lavanda', 'Mel', 'Pistache', 'Sal Marinho'],
  'Notas de Base': ['Chocolate', 'Caramelo', 'Café', 'Cacau', 'Avelã', 'Algodão-Doce', 'Rum', 'Whisky Bourbon', 'Conhaque', 'Leite', 'Sorvete', 'Couro', 'Camurça', 'Açúcar mascavo'],
};

/* Grupos para notas bônus que não existem no dataset de 234 perfumes */
const GRUPO_BONUS = {
  Melancia: 'FRUTAS, VEGETAIS & NOZES',
  Kiwi: 'FRUTAS, VEGETAIS & NOZES',
  Banana: 'FRUTAS, VEGETAIS & NOZES',
  Champanhe: 'BEBIDAS',
};

const DESCRITORES = [
  ['CÍTRICOS', 'Cítrico'],
  ['FRUTAS', 'Frutado'],
  ['FLORES BRANCAS', 'Floral Branco'],
  ['FLORES', 'Floral'],
  ['ESPECIARIAS', 'Especiado'],
  ['GOURMAND', 'Gourmand'],
  ['MADEIRAS', 'Amadeirado'],
  ['RESINAS', 'Balsâmico'],
  ['ALMÍSCAR', 'Atalcado'],
  ['BEBIDAS', 'Licoroso'],
  ['SINTÉTICAS', 'Aromático'],
];

function descritorDoGrupo(grupo) {
  if (!grupo) return null;
  const g = grupo.toUpperCase();
  const hit = DESCRITORES.find(([chave]) => g.includes(chave));
  return hit ? hit[1] : null;
}

const VIBES = {
  'Cítrico': 'espirrou, virou banho de loja 🍋',
  'Frutado': 'uma salada de frutas chique 🍉',
  'Floral Branco': 'jardim perfumado à meia-noite 🌙',
  'Floral': 'um buquê ambulante 💐',
  'Especiado': 'quente feito chai latte 🌶️',
  'Gourmand': 'sobremesa de pulso 🍮',
  'Amadeirado': 'abraço de lenhador elegante 🪵',
  'Balsâmico': 'incenso de templo secreto 🕯️',
  'Atalcado': 'cheirinho de bebê rico 🍼',
  'Licoroso': 'happy hour engarrafado 🥃',
  'Aromático': 'laboratório de perfumista maluco ⚗️',
};

const NOME_PREFIXOS = ['Eau de', 'Elixir de', 'Essência de', 'Néctar de', 'Poção de', 'Aura de'];
const NOME_SUFIXOS = ['Intense', 'Extrême', 'Absolu', 'Royale', 'Noturno', 'Splash', 'Selvagem', 'Suprême'];

function bldPoolPorNivel() {
  const cont = {};
  NIVEIS.forEach(n => (cont[n] = {}));
  estado.perfumes.forEach(p => {
    NIVEIS.forEach(nivel => {
      (p.piramide?.[nivel] || []).forEach(nota => {
        cont[nivel][nota.n] = (cont[nivel][nota.n] || 0) + 1;
      });
    });
  });
  const pools = {};
  NIVEIS.forEach(nivel => {
    const top = Object.entries(cont[nivel])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 36)
      .map(([n]) => n);
    NOTAS_BONUS[nivel].forEach(n => { if (!top.includes(n)) top.push(n); });
    pools[nivel] = top;
  });
  return pools;
}

function bldIniciar() {
  NIVEIS.forEach(n => (bld.selecao[n] = []));
  document.getElementById('bld-resultado').classList.add('oculto');
  document.getElementById('bld-etapas').classList.remove('oculto');
  const pools = bldPoolPorNivel();
  document.querySelectorAll('.camada').forEach(camadaEl => {
    const nivel = camadaEl.dataset.nivel;
    const poolEl = camadaEl.querySelector('.pool');
    poolEl.innerHTML = '';
    pools[nivel].forEach(nome => {
      const chip = document.createElement('button');
      chip.className = 'nota-chip';
      chip.textContent = nome;
      chip.addEventListener('click', () => bldToggle(nivel, nome));
      poolEl.appendChild(chip);
    });
  });
  bldRender();
}

function bldToggle(nivel, nome) {
  const sel = bld.selecao[nivel];
  const i = sel.indexOf(nome);
  if (i >= 0) sel.splice(i, 1);
  else if (sel.length < MAX_POR_CAMADA) sel.push(nome);
  bldRender();
}

function bldRender() {
  document.querySelectorAll('.camada').forEach(camadaEl => {
    const nivel = camadaEl.dataset.nivel;
    const selEl = camadaEl.querySelector('.selecionadas');
    selEl.innerHTML = '';
    bld.selecao[nivel].forEach(nome => {
      const chip = document.createElement('button');
      chip.className = 'sel-chip';
      chip.textContent = nome;
      chip.addEventListener('click', () => bldToggle(nivel, nome));
      selEl.appendChild(chip);
    });
    camadaEl.querySelectorAll('.pool .nota-chip').forEach(chip => {
      chip.classList.toggle('usada', bld.selecao[nivel].includes(chip.textContent));
    });
  });
  const pronto = NIVEIS.every(n => bld.selecao[n].length >= 1);
  document.getElementById('bld-criar').disabled = !pronto;
}

function bldCriar() {
  const escolhidas = NIVEIS.flatMap(n => bld.selecao[n].map(nome => ({ nome, nivel: n })));

  const grupoDa = nome => estado.grupoDe[nome] || GRUPO_BONUS[nome];

  // família dominante pela taxonomia das notas escolhidas
  const votos = {};
  escolhidas.forEach(({ nome }) => {
    const fam = familiaDoGrupo(grupoDa(nome));
    if (fam) votos[fam] = (votos[fam] || 0) + 1;
  });
  const famDominante = Object.entries(votos).sort((a, b) => b[1] - a[1])[0];
  const fam = famDominante ? FAMILIAS[famDominante[0]] : null;

  // perfil olfativo divertido pelos descritores dominantes
  const votosDesc = {};
  escolhidas.forEach(({ nome }) => {
    const d = descritorDoGrupo(grupoDa(nome));
    if (d) votosDesc[d] = (votosDesc[d] || 0) + 1;
  });
  const rankDesc = Object.entries(votosDesc).sort((a, b) => b[1] - a[1]).map(([d]) => d);
  let perfil;
  if (!rankDesc.length) perfil = 'Mistério Olfativo Total';
  else if (rankDesc.length === 1) perfil = rankDesc[0];
  else if (rankDesc.length === 2) perfil = `${rankDesc[0]} ${rankDesc[1]}`;
  else perfil = `${rankDesc[0]} ${rankDesc[1]} com toque ${rankDesc[2]}`;
  const vibe = VIBES[rankDesc[0]] || 'um aroma indecifrável 🌀';

  // nome fantasia com uma nota escolhida em destaque
  const destaque = escolhidas[Math.floor(Math.random() * escolhidas.length)].nome;
  const sorteia = arr => arr[Math.floor(Math.random() * arr.length)];
  const nomeFantasia = `${sorteia(NOME_PREFIXOS)} ${destaque} ${sorteia(NOME_SUFIXOS)}`;

  // similaridade com perfumes reais: nota no mesmo nível = 1, em outro nível = 0.5
  const ranking = estado.perfumes
    .map(p => {
      let score = 0;
      escolhidas.forEach(({ nome, nivel }) => {
        const noNivel = (p.piramide?.[nivel] || []).some(x => x.n === nome);
        const emQualquer = NIVEIS.some(nv => (p.piramide?.[nv] || []).some(x => x.n === nome));
        if (noNivel) score += 1;
        else if (emQualquer) score += 0.5;
      });
      return { p, pct: Math.round((score / escolhidas.length) * 100) };
    })
    .sort((a, b) => b.pct - a.pct || b.p.pop - a.p.pop)
    .slice(0, 3);

  document.getElementById('bld-etapas').classList.add('oculto');
  document.getElementById('bld-resultado').classList.remove('oculto');
  document.getElementById('bld-nome-perfume').textContent = `✨ ${nomeFantasia}`;
  document.getElementById('bld-familia').innerHTML =
    `<strong>${perfil}</strong> — ${vibe}` +
    (fam ? `<br><small>Família olfativa: ${fam.rotulo} · ${fam.desc}</small>` : '');
  const parecidosEl = document.getElementById('bld-parecidos');
  parecidosEl.innerHTML = '<p style="color:var(--texto-2);font-size:.85rem;margin-bottom:4px">Sua criação lembra:</p>';
  ranking.forEach(({ p, pct }) => {
    const div = document.createElement('div');
    div.className = 'parecido';
    div.innerHTML = `<span class="pct">${pct}%</span><strong>${p.nome}</strong><br><span class="marca">${p.marca}${p.ano ? ' · ' + p.ano : ''}</span>`;
    parecidosEl.appendChild(div);
  });
}

/* ============ ADIVINHE AS NOTAS ============ */

const not = { rodada: 0, pontos: 0, streak: 0, usados: new Set(), corretas: [], escolha: new Set(), total: 8, respondido: false };

function todasNotas(p) {
  const set = new Set();
  NIVEIS.forEach(nv => (p.piramide?.[nv] || []).forEach(x => set.add(x.n)));
  return [...set];
}

function notIniciar() {
  not.rodada = 0; not.pontos = 0; not.streak = 0; not.usados.clear();
  document.getElementById('not-fim').classList.add('oculto');
  document.getElementById('not-conteudo').classList.remove('oculto');
  notNovaRodada();
}

function notNovaRodada() {
  not.rodada++;
  if (not.rodada > not.total) return notFim();

  const elegiveis = estado.perfumes.slice(0, caps.notas).filter(p => !not.usados.has(p.id) && todasNotas(p).length >= 4);
  if (!elegiveis.length) return notFim();
  const alvo = elegiveis[Math.floor(Math.random() * elegiveis.length)];
  not.usados.add(alvo.id);

  const notasDo = todasNotas(alvo);
  not.corretas = embaralhar(notasDo).slice(0, 4);
  const frequentes = [...estado.notas].sort((a, b) => b.freq - a.freq).slice(0, 80);
  const decoys = embaralhar(frequentes.filter(x => !notasDo.includes(x.n))).slice(0, 5).map(x => x.n);
  not.escolha = new Set();
  not.respondido = false;

  document.getElementById('not-rodada').textContent = `${not.rodada}/${not.total}`;
  document.getElementById('not-pontos').textContent = `${not.pontos} pts`;
  document.getElementById('not-streak').textContent = not.streak >= 2 ? `🔥${not.streak}` : '';
  document.getElementById('not-feedback').innerHTML = '';
  document.getElementById('not-perfume').innerHTML =
    `${alvo.marca} — ${alvo.nome}<small>${alvo.ano || ''}${alvo.perfumistas.length ? ' · nariz: ' + alvo.perfumistas[0] : ''}</small>`;

  const grid = document.getElementById('not-chips');
  grid.innerHTML = '';
  embaralhar([...not.corretas, ...decoys]).forEach(nome => {
    const chip = document.createElement('button');
    chip.className = 'nota-chip';
    chip.textContent = nome;
    chip.addEventListener('click', () => notToggle(chip, nome));
    grid.appendChild(chip);
  });
  document.getElementById('not-confirmar').disabled = true;
}

function notToggle(chip, nome) {
  if (not.respondido) return;
  if (not.escolha.has(nome)) { not.escolha.delete(nome); chip.classList.remove('sel'); }
  else if (not.escolha.size < 4) { not.escolha.add(nome); chip.classList.add('sel'); }
  document.getElementById('not-confirmar').disabled = not.escolha.size !== 4;
}

function notConfirmar() {
  if (not.respondido || not.escolha.size !== 4) return;
  not.respondido = true;
  document.getElementById('not-confirmar').disabled = true;

  let acertos = 0;
  document.querySelectorAll('#not-chips .nota-chip').forEach(chip => {
    chip.disabled = true;
    const nome = chip.textContent;
    const certa = not.corretas.includes(nome);
    const marcada = not.escolha.has(nome);
    chip.classList.remove('sel');
    if (certa && marcada) { chip.classList.add('acertou'); acertos++; }
    else if (!certa && marcada) chip.classList.add('errou');
    else if (certa && !marcada) chip.classList.add('faltou');
  });

  // pontuação progressiva: 1ª nota vale 10, 2ª +20, 3ª +30, 4ª +40
  const ESCADA = [0, 10, 30, 60, 100];
  let ganho = ESCADA[acertos];
  const fb = document.getElementById('not-feedback');
  if (acertos === 4) {
    not.streak++;
    ganho += 50 + (not.streak - 1) * 25;
    fb.innerHTML = `✅ Perfeito! +${ganho} pts<span class="detalhe">4 notas certas (10+20+30+40) + bônus de rodada perfeita</span>`;
  } else {
    not.streak = 0;
    const conta = [null, '10', '10+20', '10+20+30'][acertos] || '0';
    fb.innerHTML = `${acertos > 0 ? '🟡' : '❌'} ${acertos}/4 notas · +${ganho} pts<span class="detalhe">${acertos > 0 ? `(${conta}) — ` : ''}As douradas eram as que faltaram</span>`;
  }
  not.pontos += ganho;
  document.getElementById('not-pontos').textContent = `${not.pontos} pts`;
  setTimeout(notNovaRodada, 2600);
}

function notFim() {
  document.getElementById('not-conteudo').classList.add('oculto');
  document.getElementById('not-fim').classList.remove('oculto');
  const max = not.total * 150 + (25 * (not.total - 1) * not.total) / 2;
  const titulo = tituloPorPontos(not.pontos, max);
  document.getElementById('not-resultado-final').textContent = `${titulo} — ${not.pontos} pontos (Top ${caps.notas})`;
  prepararSalvar('not', 'notas', not.pontos, caps.notas);
}

/* ============ FEEDBACK COM "SAIBA MAIS" + BOTÃO PRÓXIMA ============ */

function feedbackComProxima(fbEl, html, extra, ultima, onNext) {
  let conteudo = html;
  if (extra) conteudo += `<details class="saiba-mais"><summary>💡 Saiba mais</summary><p>${extra}</p></details>`;
  fbEl.innerHTML = conteudo;
  const btn = document.createElement('button');
  btn.className = 'btn-primario btn-proxima';
  btn.textContent = ultima ? 'Ver resultado 🏁' : 'Próxima ➜';
  btn.addEventListener('click', onNext, { once: true });
  fbEl.appendChild(btn);
}

function extraDePerfume(p) {
  const partes = [];
  if (p.ano) partes.push(`${p.nome}, da casa ${p.marca}, chegou ao mercado em ${p.ano}.`);
  else partes.push(`${p.nome} é uma criação da casa ${p.marca}.`);
  if (p.perfumistas && p.perfumistas.length) partes.push(`A fórmula é assinada por ${p.perfumistas.join(' e ')}.`);
  const acs = (p.acordes || []).slice(0, 4).map(x => x.a);
  if (acs.length) partes.push(`O caráter dele vem dos acordes de ${acs.join(', ')} — é essa combinação que define a "cara" do perfume.`);
  return partes.join(' ');
}

/* ============ QUIZ DE CULTURA ============ */
/* Banco de perguntas: fatos verificados em research/2026-07-10/fundamentos-perfumaria.md (fontes lá) */

const QUIZ_BANCO = [
  { q: 'Quanto tempo duram as notas de topo de um perfume?', ops: ['15–30 minutos', '2–4 horas', '6–12 horas', 'Mais de 24 horas'], certa: 0, det: 'São as moléculas mais leves — a primeira impressão do perfume.',
    extra: 'As notas de topo são moléculas pequenas e voláteis, como cítricos (limão, bergamota) e ervas aromáticas. Elas existem justamente pra causar a primeira impressão — perfumista chama essa fase de "abertura". Por isso nunca julgue um perfume nos primeiros minutos na loja: espere pelo menos meia hora pra conhecer o coração e a base, que são o que vai morar com você o dia todo.' },
  { q: 'As notas de coração de um perfume duram tipicamente…', ops: ['5 minutos', '2–4 horas', '12–16 horas', '30 segundos'], certa: 1, det: 'Elas emergem 20–40 min após a aplicação e formam o caráter do perfume.',
    extra: 'O coração é considerado a "alma" do perfume — geralmente flores, especiarias e frutas. É a fase que mais tempo passa com você em situações sociais, então é ela que as pessoas vão associar à sua presença. Perfumistas constroem o coração pra fazer a ponte perfeita entre a abertura brilhante e a base profunda.' },
  { q: 'Quem criou a Fragrance Wheel (roda das fragrâncias), em 1992?', ops: ['Michael Edwards', 'Ernest Beaux', 'Jacques Guerlain', 'Alberto Morillas'], certa: 0, det: 'O taxonomista Michael Edwards já classificou mais de 60.000 fragrâncias.',
    extra: 'Edwards é australiano e publica desde 1984 o guia "Fragrances of the World", a maior base de classificação de perfumes do planeta. A roda organiza as famílias em círculo, mostrando quais são vizinhas e combinam entre si — ferramenta usada até hoje por vendedores e perfumistas pra recomendar perfumes parecidos com o que você já ama.' },
  { q: 'Em 2021, o termo "Oriental" da Fragrance Wheel foi substituído por…', ops: ['Amber (Âmbar)', 'Spicy', 'Gourmand', 'Exotic'], certa: 0, det: 'A mudança foi feita pelo próprio Michael Edwards.',
    extra: 'O termo "Oriental" era usado desde o século XIX pra descrever perfumes quentes de baunilha, resinas e especiarias, mas carregava estereótipos sobre o Oriente. Edwards trocou por "Amber", nome do acorde característico da família. Grandes marcas e sites como a Fragrantica adotaram a mudança nos anos seguintes.' },
  { q: 'Quantas famílias principais tem a Fragrance Wheel?', ops: ['4', '7', '12', '20'], certa: 0, det: 'Floral, Amber, Woods e Fresh — divididas em 14 subfamílias.',
    extra: 'As quatro famílias se subdividem em 14 subfamílias, como floral frutado, amadeirado seco e cítrico aromático. Perfumes que ficam na fronteira entre duas famílias herdam características das duas — é por isso que dois "florais" podem cheirar completamente diferentes. Descobrir sua família favorita é o atalho pra nunca mais errar uma compra às cegas.' },
  { q: 'Qual formato tem a MAIOR concentração de óleo perfumado?', ops: ['Parfum / Extrait', 'Eau de Toilette', 'Eau de Cologne', 'Eau Fraîche'], certa: 0, det: 'Extrait: 20–40% de óleo. Eau Fraîche fica em 1–3%.',
    extra: 'Quanto mais óleo, menos álcool: o extrait é mais denso, projeta mais perto do corpo e dura muito mais na pele. É também por isso que extraits vêm em frascos menores e custam mais caro — você está pagando literalmente por mais "suco" concentrado e menos diluição.' },
  { q: 'Um Eau de Toilette (EDT) tem tipicamente…', ops: ['5–15% de óleo', '30–40% de óleo', '1% de óleo', '50% de óleo'], certa: 0, det: 'Por isso dura menos que um Eau de Parfum (15–20%).',
    extra: 'A sigla importa na hora da compra: o mesmo perfume em EDT e EDP pode ter fórmulas diferentes, não só concentrações. Muitas casas reforçam a base no EDP e deixam o EDT mais leve e cítrico — Dior Homme e Bleu de Chanel são exemplos famosos em que cada versão é quase um perfume diferente.' },
  { q: 'A molécula Hedione (Firmenich, 1962) tem cheiro de…', ops: ['Jasmim leve e transparente', 'Couro queimado', 'Melancia', 'Pinho'], certa: 0, det: 'Foi sintetizada pelo químico Edouard Demole.',
    extra: 'Hedione vem de "hedone", prazer em grego. Sozinha ela quase não cheira — funciona como "luz" que abre e expande os outros ingredientes da fórmula. O primeiro grande uso foi no Eau Sauvage da Dior (1966), e estudos de neurociência mostraram que ela ativa regiões do cérebro ligadas à atração.' },
  { q: 'A molécula Calone (1966) trouxe à perfumaria a faceta…', ops: ['Marinha / ozônica', 'Amadeirada', 'Atalcada', 'Couro'], certa: 0, det: 'Lembra brisa do mar e melancia — base dos perfumes aquáticos dos anos 90.',
    extra: 'A Calone foi descoberta pela Pfizer (sim, a farmacêutica!) e ficou engavetada por 20 anos. Explodiu com Aramis New West (1988) e L\'Eau d\'Issey (1992), definindo o cheiro "limpo e aquático" da década de 90. Até hoje é o atalho olfativo que os perfumistas usam pra dizer "brisa do mar".' },
  { q: 'O Ambroxan foi criado para substituir qual material raro?', ops: ['Âmbar-gris (do cachalote)', 'Almíscar de veado', 'Sândalo indiano', 'Oud selvagem'], certa: 0, det: 'Sintetizado pela Firmenich nos anos 1950.',
    extra: 'O âmbar-gris de verdade é raríssimo e caro, então a Firmenich isolou em laboratório a molécula responsável pelo cheiro. O Ambroxan é quente, mineral e levemente salgado — e virou protagonista da perfumaria moderna: é praticamente o esqueleto inteiro do Molecule 02 e peça-chave do Sauvage da Dior.' },
  { q: 'A Eau de Cologne original (1709) foi criada por…', ops: ['Johann Maria Farina', 'François Coty', 'Coco Chanel', 'Jean-Paul Guerlain'], certa: 0, det: 'Em Colônia, Alemanha — a fábrica de perfume mais antiga do mundo ainda ativa.',
    extra: 'Farina, um italiano vivendo em Colônia, descreveu sua criação como "uma manhã de primavera na Itália depois da chuva". A água de Colônia virou febre nas cortes europeias — Napoleão gastava litros por mês. O nome da cidade acabou virando sinônimo de categoria: toda "colônia" leve de hoje descende dela.' },
  { q: 'Fougère Royale (1882) entrou pra história como o primeiro perfume a usar…', ops: ['Cumarina sintética', 'Rosa natural', 'Álcool', 'Baunilha'], certa: 0, det: 'De Paul Parquet (Houbigant) — nasceu a perfumaria moderna e a família fougère.',
    extra: 'Fougère significa "samambaia" em francês — uma planta que não tem cheiro! Paul Parquet imaginou como ela cheiraria se tivesse: lavanda, musgo de carvalho e a cumarina sintética (cheiro de feno recém-cortado). A fórmula fez tanto sucesso que a família fougère domina a perfumaria masculina até hoje.' },
  { q: 'Chanel N°5 (1921) ficou famoso por destacar quais moléculas?', ops: ['Aldeídos', 'Terpenos', 'Ésteres de frutas', 'Fenóis'], certa: 0, det: 'Criação de Ernest Beaux para Gabrielle Chanel.',
    extra: 'A lenda diz que um assistente de Ernest Beaux superdosou os aldeídos por acidente, criando aquele brilho "champagne" inédito. Gabrielle escolheu a quinta amostra apresentada — daí o nome N°5. Foi o primeiro grande perfume a celebrar um cheiro abstrato, que não tenta imitar nenhuma flor específica.' },
  { q: 'O Kyphi, do Egito Antigo (~2400 a.C.), era…', ops: ['Um incenso composto dos templos', 'Um óleo de banho romano', 'Um perfume alcoólico', 'Uma vela perfumada'], certa: 0, det: 'Com olíbano, mirra, vinho, mel e zimbro — citado nos Textos das Pirâmides.',
    extra: 'O Kyphi era queimado ao pôr do sol nos templos como oferenda ao deus Rá. Aliás, "perfume" vem do latim "per fumum" — "através da fumaça" — porque os primeiros perfumes da humanidade eram exatamente isso: incenso. Receitas de Kyphi sobreviveram gravadas nas paredes dos templos de Edfu e Philae.' },
  { q: 'A Hungary Water (~1370) foi o primeiro…', ops: ['Perfume alcoólico europeu', 'Perfume em spray', 'Perfume unissex', 'Perfume sintético'], certa: 0, det: 'Alecrim destilado em álcool, atribuída à rainha Elisabeth da Hungria.',
    extra: 'Antes dela, os perfumes europeus eram à base de óleo ou vinagre, como na Antiguidade. Dissolver aromas em álcool mudou tudo: mais frescor, mais projeção e conservação. A lenda diz que a rainha, já com 70 anos, teria recebido um pedido de casamento graças à água milagrosa — puro marketing medieval, mas funcionou por séculos.' },
  { q: 'O que é a IFRA?', ops: ['Órgão de autorregulação da indústria de fragrâncias', 'Uma marca de nicho francesa', 'Um festival de perfumaria', 'Um tipo de concentração'], certa: 0, det: 'Publica os IFRA Standards, que restringem ingredientes com risco comprovado.',
    extra: 'Fundada em 1973, a IFRA se apoia em testes científicos de um painel independente (RIFM) e publica padrões que limitam ou banem substâncias que causam alergia ou fototoxicidade. Praticamente toda a indústria segue essas regras — é por isso que perfumes clássicos são reformulados de tempos em tempos e "não cheiram como antigamente".' },
  { q: 'O musgo de carvalho (oakmoss) foi restringido pela IFRA por causa de…', ops: ['Atranol e cloroatranol (alergias)', 'Cheiro forte demais', 'Extinção da planta', 'Preço alto'], certa: 0, det: 'Restrição severa (<100 ppm), não banimento — forçou a reformulação dos clássicos chipre.',
    extra: 'O oakmoss é um líquen que dá a assinatura terrosa e úmida dos chipres clássicos, como o Mitsouko da Guerlain. Quando a IFRA restringiu o atranol, as casas correram pra versões purificadas do musgo e substitutos sintéticos. Colecionadores caçam frascos "vintage" justamente pra sentir as fórmulas originais.' },
  { q: 'Na perfumaria, um "acorde" é…', ops: ['Uma mistura que cria impressão única e indivisível', 'Uma nota isolada', 'O frasco do perfume', 'A fixação na pele'], certa: 0, det: '"Mais que a soma das partes" — perfumistas partem de 3–5 materiais por acorde.',
    extra: 'O termo vem da música: assim como dó-mi-sol soam como um som só, os materiais de um acorde se fundem num cheiro novo, impossível de separar de nariz. Exemplos clássicos: o acorde chipre (bergamota + musgo + labdanum) e o gourmand (baunilha + açúcar queimado). Criar acordes é o coração do ofício do perfumista.' },
  { q: 'A molécula Iso E Super tem cheiro de…', ops: ['Madeira aveludada', 'Limão siciliano', 'Chocolate', 'Rosa búlgara'], certa: 0, det: 'Uma madeira "que preenche espaço" — presente em boa parte dos perfumes modernos.',
    extra: 'Criada em 1973 pela IFF, é tão suave que algumas pessoas mal a percebem — mas dá volume e um aveludado que gruda na pele por horas. O Molecule 01 da Escentric Molecules é literalmente só Iso E Super diluída, e virou cult. Estima-se que ela esteja em mais da metade dos perfumes lançados hoje.' },
  { q: 'Notas de base de um Eau de Parfum duram na pele cerca de…', ops: ['6–12+ horas', '15 minutos', '1 hora', '2 minutos'], certa: 0, det: 'São as moléculas maiores, de evaporação lenta — a fixação do perfume.',
    extra: 'A base é feita de moléculas pesadas: madeiras, resinas, almíscares e baunilha. É o que sobra na sua blusa no dia seguinte — os perfumistas chamam de "drydown". Dizem no meio que é a base que faz você recomprar um perfume, porque é ela que a memória afetiva guarda.' },
];

const qz = { rodada: 0, pontos: 0, streak: 0, perguntas: [], atual: null, total: 10 };

function qzPerguntaDinamica(tipo, usadosIds) {
  const pool = estado.perfumes.slice(0, 120).filter(p => !usadosIds.has(p.id));
  if (tipo === 'perfumista') {
    const com = pool.filter(p => p.perfumistas.length === 1);
    const alvo = com[Math.floor(Math.random() * com.length)];
    if (!alvo) return null;
    usadosIds.add(alvo.id);
    const outros = embaralhar([...new Set(
      estado.perfumes.flatMap(p => p.perfumistas).filter(n => !alvo.perfumistas.includes(n))
    )]).slice(0, 3);
    const ops = embaralhar([alvo.perfumistas[0], ...outros]);
    return { q: `Quem é o perfumista (nariz) de ${alvo.marca} — ${alvo.nome}?`, ops, certa: ops.indexOf(alvo.perfumistas[0]), det: `Lançado em ${alvo.ano || '?'}.`, extra: extraDePerfume(alvo) };
  }
  if (tipo === 'ano') {
    const com = pool.filter(p => p.ano);
    const alvo = com[Math.floor(Math.random() * com.length)];
    if (!alvo) return null;
    usadosIds.add(alvo.id);
    const anos = new Set([alvo.ano]);
    while (anos.size < 4) {
      const desloc = (Math.floor(Math.random() * 8) + 2) * (Math.random() < 0.5 ? -1 : 1);
      const a = alvo.ano + desloc;
      if (a <= new Date().getFullYear()) anos.add(a);
    }
    const ops = embaralhar([...anos].map(String));
    return { q: `Em que ano foi lançado ${alvo.marca} — ${alvo.nome}?`, ops, certa: ops.indexOf(String(alvo.ano)), det: alvo.perfumistas.length ? `Nariz: ${alvo.perfumistas.join(', ')}.` : '', extra: extraDePerfume(alvo) };
  }
  // tipo === 'acorde'
  const com = pool.filter(p => (p.acordes || []).length >= 1);
  const alvo = com[Math.floor(Math.random() * com.length)];
  if (!alvo) return null;
  usadosIds.add(alvo.id);
  const forte = alvo.acordes[0].a;
  const todosAcordes = [...new Set(estado.perfumes.flatMap(p => (p.acordes || []).map(x => x.a)))];
  const nomesDo = alvo.acordes.map(x => x.a);
  const outros = embaralhar(todosAcordes.filter(a => !nomesDo.includes(a))).slice(0, 3);
  const ops = embaralhar([forte, ...outros]);
  return { q: `Qual é o acorde MAIS FORTE de ${alvo.marca} — ${alvo.nome}?`, ops, certa: ops.indexOf(forte), det: `Acordes principais: ${nomesDo.slice(0, 3).join(', ')}.`, extra: extraDePerfume(alvo) };
}

function qzIniciar() {
  qz.rodada = 0; qz.pontos = 0; qz.streak = 0;
  const usadosIds = new Set();
  const estaticas = embaralhar(QUIZ_BANCO).slice(0, 6);
  const dinamicas = ['perfumista', 'ano', 'acorde', ['perfumista', 'ano', 'acorde'][Math.floor(Math.random() * 3)]]
    .map(t => qzPerguntaDinamica(t, usadosIds))
    .filter(Boolean);
  qz.perguntas = embaralhar([...estaticas, ...dinamicas]);
  qz.total = qz.perguntas.length;
  document.getElementById('qz-fim').classList.add('oculto');
  document.getElementById('qz-conteudo').classList.remove('oculto');
  qzNovaRodada();
}

function qzNovaRodada() {
  qz.rodada++;
  if (qz.rodada > qz.total) return qzFim();
  const base = qz.perguntas[qz.rodada - 1];
  const respostaCerta = base.ops[base.certa];
  const ops = embaralhar(base.ops);
  qz.atual = { ...base, ops, certa: ops.indexOf(respostaCerta) };

  document.getElementById('qz-rodada').textContent = `${qz.rodada}/${qz.total}`;
  document.getElementById('qz-pontos').textContent = `${qz.pontos} pts`;
  document.getElementById('qz-streak').textContent = qz.streak >= 2 ? `🔥${qz.streak}` : '';
  document.getElementById('qz-feedback').innerHTML = '';
  document.getElementById('qz-pergunta').textContent = qz.atual.q;

  const opcoesEl = document.getElementById('qz-opcoes');
  opcoesEl.innerHTML = '';
  qz.atual.ops.forEach((texto, i) => {
    const btn = document.createElement('button');
    btn.className = 'opcao';
    btn.textContent = texto;
    btn.addEventListener('click', () => qzResponder(btn, i));
    opcoesEl.appendChild(btn);
  });
}

function qzResponder(btn, i) {
  const certo = i === qz.atual.certa;
  document.querySelectorAll('#qz-opcoes .opcao').forEach((b, j) => {
    b.disabled = true;
    if (j === qz.atual.certa) b.classList.add('certa');
  });
  if (!certo) btn.classList.add('errada');

  const fb = document.getElementById('qz-feedback');
  let html;
  if (certo) {
    qz.streak++;
    const ganho = 100 + (qz.streak - 1) * 25;
    qz.pontos += ganho;
    html = `✅ +${ganho} pts!<span class="detalhe">${qz.atual.det || ''}</span>`;
  } else {
    qz.streak = 0;
    html = `❌ Resposta certa: ${qz.atual.ops[qz.atual.certa]}<span class="detalhe">${qz.atual.det || ''}</span>`;
  }
  document.getElementById('qz-pontos').textContent = `${qz.pontos} pts`;
  feedbackComProxima(fb, html, qz.atual.extra, qz.rodada >= qz.total, qzNovaRodada);
}

function qzFim() {
  document.getElementById('qz-conteudo').classList.add('oculto');
  document.getElementById('qz-fim').classList.remove('oculto');
  const max = qz.total * 100 + (25 * (qz.total - 1) * qz.total) / 2;
  const titulo = tituloPorPontos(qz.pontos, max);
  document.getElementById('qz-resultado-final').textContent = `${titulo} — ${qz.pontos} pontos`;
  prepararSalvar('qz', 'quiz', qz.pontos, null);
}

/* ============ VERDADE OU MITO ============ */
/* Afirmações com base em consenso de perfumaria (química de evaporação, IFRA, história) */

const MITO_BANCO = [
  { t: 'Esfregar um pulso no outro depois de borrifar ajuda o perfume a fixar.', v: false, det: 'A fricção esquenta a pele e acelera a evaporação das notas de topo. Borrifou? Deixa secar sozinho, confia. 🙌',
    extra: 'O atrito também "amassa" a estrutura das moléculas mais delicadas e mistura o perfume com o óleo natural da pele antes da hora — resultado: a abertura some e o cheiro muda. O jeito certo é borrifar a 10–15 cm de distância e deixar secar naturalmente, sem tocar. O hábito de esfregar vem das nossas avós e é provavelmente o mito mais repetido da perfumaria.' },
  { t: 'Guardar o perfume no banheiro é uma boa ideia.', v: false, det: 'Calor + vapor + luz = perfume morrendo antes da hora. O lugar dele é na caixinha, num canto fresco e escuro.',
    extra: 'As variações de temperatura e umidade de cada banho quente quebram as moléculas aos poucos, num processo parecido com o que o sol faz. Um perfume bem guardado dura de 5 a 10 anos; no banheiro, pode azedar em 1 ou 2. Gaveta do quarto, dentro da caixa original, é a "adega" perfeita dos perfumes.' },
  { t: 'Aplicar nos pontos de pulsação (pescoço, pulsos) ajuda a projetar o cheiro.', v: true, det: 'O calor da pele nesses pontos empurra as moléculas pro ar. Física a favor do seu cheiro. 🔥',
    extra: 'A dica vem das perfumarias francesas do século XIX e a ciência confirma: onde o sangue passa perto da pele, a temperatura é maior e a evaporação é constante. Além de pescoço e pulsos, funcionam atrás das orelhas e na dobra do cotovelo. Bônus de especialista: borrifar no peito, por baixo da camisa, cria uma "reserva" que sobe aos poucos ao longo do dia.' },
  { t: 'Parfum (extrait) tem mais óleo perfumado que um Eau de Toilette.', v: true, det: 'Extrait: ~20–40% de concentração. EDP: 15–20%. EDT: 5–15%. Por isso dura (e custa) mais.',
    extra: 'Além da duração, a concentração muda o caráter: o mesmo perfume em extrait costuma ficar mais denso, escuro e próximo ao corpo, enquanto o EDT é mais leve e brilhante. Não existe "melhor ou pior" — existe a intensidade certa pra ocasião: EDT pro escritório e pro verão, extrait pra noite e pro frio.' },
  { t: 'Perfume nunca estraga.', v: false, det: 'Oxida sim: o topo azeda e o líquido escurece — em geral depois de 3 a 5 anos mal guardado.',
    extra: 'Os sinais de que oxidou: cheiro azedo ou metálico na abertura, cor mais escura que a original e borrifador "suando". As notas cítricas são sempre as primeiras a morrer. Detalhe curioso: frascos cheios duram mais que frascos pela metade, porque o verdadeiro inimigo é o oxigênio que fica dentro do vidro.' },
  { t: 'O mesmo perfume pode cheirar diferente em cada pessoa.', v: true, det: 'pH, oleosidade, temperatura da pele e até dieta mudam a química. Perfume é dueto: metade é você. 🎭',
    extra: 'É por isso que testar na própria pele antes de comprar é regra de ouro — o papelzinho da loja mostra o perfume "cru", não como ele fica em você. Dieta rica em especiarias, medicamentos, hormônios e até estresse alteram o resultado final. O perfume que ficou incrível no seu amigo pode ser só "ok" em você, e vice-versa.' },
  { t: 'Pele hidratada segura o perfume por mais tempo.', v: true, det: 'Pele seca é tobogã de molécula. Hidratante sem cheiro antes de borrifar é o hack mais barato que existe.',
    extra: 'A explicação é física: o hidratante cria uma camada oleosa que "segura" as moléculas do perfume e retarda a evaporação — a pele seca simplesmente não tem onde prendê-las. Algumas marcas vendem o hidratante da mesma linha do perfume, mas um creme neutro sem cheiro faz o mesmo trabalho por uma fração do preço.' },
  { t: 'Quanto mais caro o perfume, melhor a fixação.', v: false, det: 'Preço paga marca, frasco e marketing. Fixação depende de concentração e composição — tem baratinho que dura o dia.',
    extra: 'O que encarece um perfume: matérias-primas raras, frasco de designer, publicidade com celebridade e margem da marca. Fixação vem da concentração de óleo e das moléculas escolhidas — Ambroxan e almíscares sintéticos duram MUITO e são baratos. Não à toa, vários perfumes árabes de preço acessível superam designers famosos em duração.' },
  { t: 'O oud vem de uma madeira infectada por fungo.', v: true, det: 'A árvore Aquilaria produz a resina perfumada justamente pra se defender da infecção. Ouro líquido literal. 🪵',
    extra: 'Só cerca de 2% das árvores Aquilaria se infectam naturalmente — por isso o oud selvagem chega a custar mais que ouro, grama por grama. Hoje a maioria das plantações inocula o fungo de propósito pra produzir a resina, e boa parte dos "ouds" de perfumaria ocidental nem oud verdadeiro tem: são acordes sintéticos que imitam o cheiro.' },
  { t: 'O âmbar-gris dos perfumes clássicos vem de baleia.', v: true, det: 'É uma secreção do intestino do cachalote que boia no mar por anos até virar ouro da perfumaria. Chique, né? 🐋',
    extra: 'O cachalote expele essa massa cerosa, que flutua por anos no oceano sendo "curada" pelo sal e pelo sol até ganhar um cheiro doce, mineral e animal. Achar um pedaço na praia é ganhar na loteria: já houve achados vendidos por dezenas de milhares de dólares. Hoje a perfumaria usa quase só o substituto sintético, o Ambroxan.' },
  { t: 'As notas de topo são as que duram mais na pele.', v: false, det: 'É o contrário: são as primeiras a evaporar (15–30 min). Quem fica até o fim da festa é a base.',
    extra: 'Essa ordem de evaporação é o próprio design do perfume — a famosa "pirâmide olfativa": cítricos e ervas abrem o show, flores seguram o meio, madeiras e resinas fecham. Curiosidade: alguns perfumes modernos são "lineares" de propósito, cheirando praticamente igual do início ao fim, sem essa evolução.' },
  { t: 'Feromônios em perfume comprovadamente atraem outras pessoas.', v: false, det: 'Zero evidência científica em humanos. É papo de marketing — o que atrai é cheirar bem mesmo. 😏',
    extra: 'Humanos nem sequer têm o órgão vomeronasal funcional que os animais usam pra detectar feromônios. Os estudos que viraram manchete nos anos 90 nunca foram replicados com rigor científico. O efeito real de um bom perfume é psicológico: quem se sente cheiroso muda a postura e a confiança — e ISSO, sim, atrai.' },
  { t: 'Se você não sente mais o próprio perfume, é porque ele já saiu.', v: false, det: 'Fadiga olfativa: seu nariz se acostuma e "desliga". Todo mundo ao redor continua sentindo.',
    extra: 'O cérebro filtra cheiros constantes pra conseguir detectar novidades — é instinto de sobrevivência, o mesmo motivo de você não sentir o cheiro da sua própria casa. Cuidado com a armadilha: reaplicar porque "não sente mais" é como as pessoas acabam usando perfume demais. Truque: aplique na nuca, onde seu nariz não alcança o tempo todo.' },
  { t: 'No calor o perfume projeta mais.', v: true, det: 'Calor acelera a evaporação: projeta mais e some mais rápido. No inverno, chama os encorpados. ☀️',
    extra: 'Regra prática dos colecionadores: frescos, cítricos e aquáticos no verão; âmbar, baunilha, couro e especiarias no frio. No inverno, as moléculas pesadas evaporam devagar demais — por isso aquele amadeirado potente parece "mudo" num dia gelado, e o cítrico fresco desaparece em minutos no calor de 35 graus.' },
  { t: 'Borrifar pro alto e atravessar a "nuvem" é o jeito mais eficiente de aplicar.', v: false, det: 'Bonito no filme, mas a maior parte cai no chão. Direto na pele rende muito mais.',
    extra: 'Estilistas de cinema amam a cena, mas na prática 70–80% do produto vai pro chão e pros móveis. A nuvem só faz sentido pra distribuir uma névoa leve no cabelo. Pra pele, o eficiente é direto: 2 a 4 borrifadas a um palmo de distância nos pontos de calor rendem mais que 10 borrifadas na nuvem.' },
  { t: 'O jasmim natural contém indol, molécula que também existe no cocô.', v: true, det: 'Em dose baixa, o indol dá o lado "carnal" dos florais brancos. A dose faz o veneno. 💩➡️🌸',
    extra: 'Jasmim, tuberosa, flor de laranjeira e gardênia — todos os "florais brancos" têm indol natural. Em concentração alta, cheira a naftalina e esgoto; diluído, dá calor humano e sensualidade à flor. Os perfumistas chamam esse lado de "animálico", e é ele que separa um floral vivo e pulsante de um floral de amaciante.' },
  { t: 'Almíscar animal ainda é o padrão nos perfumes de hoje.', v: false, det: 'O almíscar de veado foi substituído por versões sintéticas há décadas — bem-estar animal e custo.',
    extra: 'O almíscar natural vinha de uma glândula do veado-almiscareiro, hoje espécie protegida por tratado internacional (CITES). Os "almíscares brancos" sintéticos são atualmente as moléculas mais produzidas de toda a perfumaria — estão em quase tudo, do perfume de nicho ao sabão em pó. Aquele cheiro de "roupa limpa"? É almíscar sintético.' },
  { t: 'Perfume em tecido e cabelo costuma durar mais que na pele.', v: true, det: 'Fibras seguram as moléculas e não têm calor pra evaporar. Só cuidado: álcool resseca o cabelo e pode manchar tecido claro.',
    extra: 'Não é à toa que provadores profissionais usam tiras de papel: fibras seguram cheiro por dias. No cabelo, o ideal é borrifar na escova antes de pentear ou usar "hair mists", que têm menos álcool. Em tecido, teste antes num canto escondido — alguns perfumes escuros mancham seda e roupas claras. Cachecol perfumado no inverno é clássico francês.' },
  { t: 'Existe molécula com cheiro "de homem" e molécula "de mulher".', v: false, det: 'Divisão 100% cultural e de marketing. Lavanda já foi "feminina" e rosa já foi coisa de rei. 👑',
    extra: 'Quimicamente não existe gênero em molécula — a divisão é convenção de marketing que muda por época e país. No Brasil, lavanda é "coisa de homem"; na Inglaterra vitoriana era perfume de dama. No Oriente Médio, homens usam rosa e oud há séculos. A perfumaria de nicho praticamente aboliu o rótulo: o cheiro é de quem gostar dele.' },
  { t: 'Cheirar café entre um teste e outro "reseta" o olfato.', v: false, det: 'Lenda de loja de shopping. Melhor: cheirar a dobra do próprio braço ou respirar ar puro uns segundos.',
    extra: 'O mito nasceu porque o aroma forte do café "distrai" o nariz — mas não reseta receptor nenhum, só adiciona mais um cheiro à confusão. Testes com provadores profissionais mostraram que respirar ar puro ou cheirar a própria pele neutra funciona melhor. Regra de ouro na loja: no máximo 3 ou 4 perfumes por visita — depois disso o nariz já era.' },
  { t: 'Guardar o perfume na caixa, longe de luz e calor, prolonga a vida dele.', v: true, det: 'Luz e temperatura são os maiores inimigos do suco. A caixinha não é enfeite. 📦',
    extra: 'Fabricantes estimam vida útil de 3 a 5 anos fora da caixa — e praticamente o dobro dentro dela. Luz UV é o pior inimigo: quebra as moléculas em semanas se o frasco viver na janela. Os frascos âmbar escuros existem justamente por isso. Colecionador raiz vai além e guarda os mais preciosos em adega de vinho, a 12–14 °C constantes.' },
];

const vm = { rodada: 0, pontos: 0, streak: 0, cartas: [], atual: null, total: 10, respondido: false };

function vmIniciar() {
  vm.rodada = 0; vm.pontos = 0; vm.streak = 0;
  vm.cartas = embaralhar(MITO_BANCO).slice(0, vm.total);
  document.getElementById('vm-fim').classList.add('oculto');
  document.getElementById('vm-conteudo').classList.remove('oculto');
  vmNovaRodada();
}

function vmNovaRodada() {
  vm.rodada++;
  if (vm.rodada > vm.total) return vmFim();
  vm.atual = vm.cartas[vm.rodada - 1];
  vm.respondido = false;
  document.getElementById('vm-rodada').textContent = `${vm.rodada}/${vm.total}`;
  document.getElementById('vm-pontos').textContent = `${vm.pontos} pts`;
  document.getElementById('vm-streak').textContent = vm.streak >= 2 ? `🔥${vm.streak}` : '';
  document.getElementById('vm-feedback').innerHTML = '';
  const carta = document.getElementById('vm-carta');
  carta.className = 'vm-carta entra';
  carta.textContent = vm.atual.t;
  document.getElementById('vm-btn-mito').disabled = false;
  document.getElementById('vm-btn-verdade').disabled = false;
}

function vmResponder(disseVerdade) {
  if (vm.respondido) return;
  vm.respondido = true;
  document.getElementById('vm-btn-mito').disabled = true;
  document.getElementById('vm-btn-verdade').disabled = true;
  const carta = document.getElementById('vm-carta');
  carta.classList.remove('entra');
  carta.classList.add(disseVerdade ? 'sai-dir' : 'sai-esq');

  const certo = disseVerdade === vm.atual.v;
  const rotulo = vm.atual.v ? '✅ VERDADE' : '❌ MITO';
  const fb = document.getElementById('vm-feedback');
  let html;
  if (certo) {
    vm.streak++;
    const ganho = 100 + (vm.streak - 1) * 25;
    vm.pontos += ganho;
    html = `Acertou! É ${rotulo} · +${ganho} pts<span class="detalhe">${vm.atual.det}</span>`;
  } else {
    vm.streak = 0;
    html = `Vacilou! Era ${rotulo}<span class="detalhe">${vm.atual.det}</span>`;
  }
  document.getElementById('vm-pontos').textContent = `${vm.pontos} pts`;
  feedbackComProxima(fb, html, vm.atual.extra, vm.rodada >= vm.total, vmNovaRodada);
}

function vmFim() {
  document.getElementById('vm-conteudo').classList.add('oculto');
  document.getElementById('vm-fim').classList.remove('oculto');
  const max = vm.total * 100 + (25 * (vm.total - 1) * vm.total) / 2;
  const titulo = tituloPorPontos(vm.pontos, max);
  document.getElementById('vm-resultado-final').textContent = `${titulo} — ${vm.pontos} pontos`;
  prepararSalvar('vm', 'mito', vm.pontos, null);
}

/* ============ INTRO INTERATIVA ============ */

const intro = { passo: 0, total: 4 };

function introIniciar() {
  intro.passo = 0;
  mostrarTela('tela-intro');
  introRender();
}

function introConcluir() {
  localStorage.setItem('perfumaria-intro-vista', '1');
  mostrarTela('tela-home');
}

function introRender() {
  document.getElementById('intro-dots').innerHTML =
    Array.from({ length: intro.total }, (_, i) => `<span class="dot${i === intro.passo ? ' on' : ''}"></span>`).join('');
  const c = document.getElementById('intro-conteudo');
  const btn = document.getElementById('intro-avancar');
  btn.disabled = false;

  if (intro.passo === 0) {
    c.innerHTML = `
      <h2 class="intro-titulo">Todo perfume é uma pirâmide 🔺</h2>
      <p class="instrucao" style="text-align:center">O cheiro muda ao longo das horas. Toque em cada camada pra revelar o segredo:</p>
      <div class="intro-piramide forma">
        <button class="intro-camada">☀️ Notas de Topo</button>
        <button class="intro-camada">❤️ Notas de Coração</button>
        <button class="intro-camada">🌙 Notas de Base</button>
      </div>`;
    const revs = [
      'A primeira impressão: evapora em 15–30 minutos. Cítricos, frutas leves e muito frescor.',
      'O caráter do perfume: dura de 2 a 4 horas. Flores, especiarias e frutas maduras.',
      'A fixação: 6 a 12+ horas na pele. Madeiras, âmbar, almíscar e baunilha.',
    ];
    btn.textContent = 'Toque nas 3 camadas 👆';
    btn.disabled = true;
    let vistos = 0;
    c.querySelectorAll('.intro-camada').forEach((b, i) => b.addEventListener('click', () => {
      if (b.classList.contains('rev')) return;
      b.classList.add('rev');
      b.insertAdjacentHTML('beforeend', `<span class="intro-rev">${revs[i]}</span>`);
      if (++vistos === 3) { btn.disabled = false; btn.textContent = 'Entendi! →'; }
    }));
    return;
  }

  if (intro.passo === 1) {
    c.innerHTML = `
      <h2 class="intro-titulo">Toda fragrância tem uma família 🎨</h2>
      <p class="instrucao" style="text-align:center">A Roda das Fragrâncias tem 4 grandes famílias. Toque pra conhecer cada uma:</p>
      <div class="intro-piramide" id="intro-fams"></div>`;
    const el = document.getElementById('intro-fams');
    Object.values(FAMILIAS).forEach(f => {
      const b = document.createElement('button');
      b.className = 'intro-camada';
      b.textContent = f.rotulo;
      b.addEventListener('click', () => {
        if (b.classList.contains('rev')) return;
        b.classList.add('rev');
        b.insertAdjacentHTML('beforeend', `<span class="intro-rev">${f.desc}</span>`);
      });
      el.appendChild(b);
    });
    btn.textContent = 'Avançar →';
    return;
  }

  if (intro.passo === 2) {
    c.innerHTML = `
      <h2 class="intro-titulo">Acerte em sequência e suba de título 🔥</h2>
      <p class="instrucao" style="text-align:center">Cada acerto vale pontos — e acertos seguidos dão bônus de streak. Testa aqui:</p>
      <button class="intro-borrifa" id="intro-borrifa">💨 Borrifar!</button>
      <p id="intro-streak-demo" style="text-align:center;font-weight:700;min-height:26px;color:var(--acento)"></p>
      <div class="intro-jogos">
        ${[...TITULOS].reverse().map(([f, t]) =>
          `<div class="intro-jogo">${t}<span style="color:var(--texto-2);float:right">${Math.round(f * 100)}%+</span></div>`).join('')}
      </div>`;
    let demo = 0;
    document.getElementById('intro-borrifa').addEventListener('click', () => {
      demo++;
      const ganho = 100 + (demo - 1) * 25;
      document.getElementById('intro-streak-demo').textContent =
        demo >= 2 ? `+${ganho} pts · 🔥 streak ${demo}!` : `+${ganho} pts!`;
    });
    btn.textContent = 'Avançar →';
    return;
  }

  c.innerHTML = `
    <h2 class="intro-titulo">Agora é com você 🎮</h2>
    <p class="instrucao" style="text-align:center">5 jogos, 234 perfumes reais e 377 notas te esperando. Qual vai ser o primeiro?</p>
    <div class="intro-jogos">
      <div class="intro-jogo">🔍 <strong>Adivinhe o Perfume</strong> — leia a pirâmide anônima e descubra qual é</div>
      <div class="intro-jogo">⚗️ <strong>Perfume Builder</strong> — crie o seu e veja com qual ícone ele parece</div>
      <div class="intro-jogo">🎯 <strong>Adivinhe as Notas</strong> — sabe o perfume? Prove que conhece a composição</div>
      <div class="intro-jogo">📚 <strong>Quiz de Cultura</strong> — história e moléculas, só fato verificado</div>
      <div class="intro-jogo">🃏 <strong>Verdade ou Mito</strong> — deslize pelas lendas da perfumaria</div>
    </div>`;
  btn.textContent = '🚀 Bora jogar!';
}

/* ============ BOOT ============ */

async function carregar() {
  const [perfumes, notas] = await Promise.all([
    fetch('data/perfumes.json').then(r => r.json()),
    fetch('data/notas.json').then(r => r.json()),
  ]);
  estado.perfumes = perfumes;
  estado.notas = notas;
  notas.forEach(x => (estado.grupoDe[x.n] = x.grupo));

  document.querySelectorAll('[data-modo]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modo = btn.dataset.modo;
      if (modo === 'adivinhe' || modo === 'notas') { abrirCategorias(modo); }
      if (modo === 'builder') { mostrarTela('tela-builder'); bldIniciar(); }
      if (modo === 'quiz') { mostrarTela('tela-quiz'); qzIniciar(); }
      if (modo === 'mito') { mostrarTela('tela-mito'); vmIniciar(); }
    });
  });
  document.querySelectorAll('[data-voltar]').forEach(btn =>
    btn.addEventListener('click', () => mostrarTela('tela-home'))
  );
  document.getElementById('adv-reiniciar').addEventListener('click', advIniciar);
  document.getElementById('bld-criar').addEventListener('click', bldCriar);
  document.getElementById('bld-refazer').addEventListener('click', bldIniciar);
  document.getElementById('not-confirmar').addEventListener('click', notConfirmar);
  document.getElementById('not-reiniciar').addEventListener('click', notIniciar);
  document.getElementById('qz-reiniciar').addEventListener('click', qzIniciar);
  document.getElementById('vm-reiniciar').addEventListener('click', vmIniciar);
  document.getElementById('vm-btn-mito').addEventListener('click', () => vmResponder(false));
  document.getElementById('vm-btn-verdade').addEventListener('click', () => vmResponder(true));
  const vmCarta = document.getElementById('vm-carta');
  let vmX0 = null;
  vmCarta.addEventListener('touchstart', e => { vmX0 = e.touches[0].clientX; }, { passive: true });
  vmCarta.addEventListener('touchend', e => {
    if (vmX0 === null) return;
    const dx = e.changedTouches[0].clientX - vmX0;
    vmX0 = null;
    if (Math.abs(dx) > 60) vmResponder(dx > 0);
  }, { passive: true });
  document.getElementById('btn-ranking').addEventListener('click', abrirRanking);
  document.getElementById('btn-tutorial').addEventListener('click', introIniciar);
  document.getElementById('intro-pular').addEventListener('click', introConcluir);
  document.getElementById('intro-avancar').addEventListener('click', () => {
    if (intro.passo >= intro.total - 1) return introConcluir();
    intro.passo++;
    introRender();
  });
  if (!localStorage.getItem('perfumaria-intro-vista')) introIniciar();
}

carregar();
