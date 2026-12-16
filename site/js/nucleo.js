// Núcleo compartilhado entre o site (navegador) e o gerador (Node).
// Regras de exibição, campanhas, preços e o HTML dos cartões de produto.

export const TAMANHOS_FOTO = [400, 800, 1600];
const FMT = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const dinheiro = (v) => FMT.format(Number(v) || 0);

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function slugify(s) {
  return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function semAcento(s) {
  return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Data de hoje (AAAA-MM-DD) no fuso de Recife/Brasília. */
export function hojeBR(agora = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(agora);
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

/** A campanha está no ar hoje? */
export function campanhaNoAr(c, hoje = hojeBR()) {
  if (!c) return false;
  if (c.estado === 'ligada') return true;
  if (c.estado === 'programada') return !!c.inicio && !!c.fim && c.inicio <= hoje && hoje <= c.fim;
  return false;
}

/** Campanhas no ar (na ordem de prioridade definida no painel). */
export function campanhasAtivas(dados, hoje = hojeBR(), previa = null) {
  if (previa) {
    const c = dados.campanhas.find((x) => x.id === previa);
    return c ? [c] : [];
  }
  if (dados.aparencia?.forcarNormal) return [];
  return dados.campanhas.filter((c) => campanhaNoAr(c, hoje));
}

/** O produto aparece na loja? */
export function produtoVisivel(p, ativas) {
  if (!p.visivel) return false;
  if (!p.somenteCampanha) return true;
  return ativas.some((c) => c.produtos.includes(p.id));
}

export function urlFoto(base, foto, tam = 800) {
  return `${base}fotos/${foto.id}-${tam}.${foto.ext || 'webp'}`;
}

export function srcsetFoto(base, foto) {
  const w = foto.w || 1600, h = foto.h || 1600, maior = Math.max(w, h);
  const vistos = new Set();
  return TAMANHOS_FOTO.map((t) => {
    const largura = Math.round(w * Math.min(1, t / maior));
    if (vistos.has(largura)) return null;
    vistos.add(largura);
    return `${urlFoto(base, foto, t)} ${largura}w`;
  }).filter(Boolean).join(', ');
}

export function urlProduto(base, p) {
  return `${base}produto/${p.slug}/`;
}

export function precoUnidade(p) {
  return p.unidade ? `/ ${p.unidade}` : '';
}

// ---------- cores (variações) ----------
// No catálogo: p.temCores = true e p.cores = [{ id: 'c1', nome: 'Rosa', foto: '<id de uma das fotos do produto>' }].
/** Cores que o cliente pode escolher (vazio = produto sem cores, funciona como sempre). */
export function coresDoProduto(p) {
  if (!p || !p.temCores || !Array.isArray(p.cores)) return [];
  return p.cores.filter((c) => c && c.id && String(c.nome || '').trim())
    .map((c) => ({ ...c, nome: String(c.nome).trim(), f: p.fotos.find((f) => f.id === c.foto) || null }));
}

/** Chave do item no pedido: "idProduto" ou "idProduto::idCor". */
export const chaveItem = (id, cor) => (cor ? `${id}::${cor}` : id);
export function lerChaveItem(chave) {
  const [id, cor = ''] = String(chave).split('::');
  return { id, cor };
}

/** Bolinhas com as fotos das cores (cartão do produto). */
export function bolinhasCores(p, base, max = 5) {
  const cores = coresDoProduto(p);
  if (!cores.length) return '';
  const mostrar = cores.length > max ? cores.slice(0, max - 1) : cores;
  const resto = cores.length - mostrar.length;
  return `<div class="card-cores" title="${esc(cores.map((c) => c.nome).join(', '))}"><span class="bolinhas" aria-hidden="true">${mostrar.map((c) => (c.f
    ? `<img src="${urlFoto(base, c.f, 400)}" alt="" loading="lazy" decoding="async">`
    : `<i>${esc(c.nome.slice(0, 1))}</i>`)).join('')}${resto ? `<b>+${resto}</b>` : ''}</span><span>${cores.length} cores</span></div>`;
}

const ICONE = (nome, extra = '') => `<svg class="i ${extra}" aria-hidden="true"><use href="#i-${nome}"></use></svg>`;
export { ICONE as icone };

/** Cartão de produto (vitrine). */
export function cartaoProduto(p, ctx) {
  const { base, categorias, ativas = [], eager = false } = ctx;
  const cat = categorias.find((c) => c.id === p.categoria);
  const campanha = ativas.find((c) => c.produtos.includes(p.id));
  const fotos = p.fotos.length ? p.fotos : [null];
  const url = urlProduto(base, p);
  const nCores = coresDoProduto(p).length;
  const imgs = fotos.map((f, i) => f
    ? `<img src="${urlFoto(base, f, 800)}" srcset="${srcsetFoto(base, f)}" sizes="(min-width: 1100px) 260px, (min-width: 700px) 30vw, 46vw" width="${f.w}" height="${f.h}" alt="${esc(p.nome)}${fotos.length > 1 ? ` — foto ${i + 1}` : ''}" ${i === 0 && eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`
    : `<div class="sem-foto">${ICONE('laco')}</div>`).join('');
  const selos = [
    p.esgotado ? '<span class="selo selo-esgotado">Esgotado</span>' : '',
    campanha && campanha.tema !== 'padrao' ? `<span class="selo selo-campanha">${esc(campanha.nome)}</span>` : '',
    !p.esgotado && p.novidade ? '<span class="selo selo-novo">Novidade</span>' : '',
  ].join('');
  return `<article class="card${p.esgotado ? ' esgotado' : ''}" data-id="${esc(p.id)}">
  <div class="card-midia">
    <a class="card-fotos" href="${url}" aria-label="Ver ${esc(p.nome)}">${imgs}</a>
    ${fotos.length > 1 ? `<div class="card-pontos" aria-hidden="true">${fotos.map((_, i) => `<i${i === 0 ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}
    <div class="card-selos">${selos}</div>
    <button class="btn-fav" type="button" data-fav="${esc(p.id)}" aria-pressed="false" aria-label="Favoritar ${esc(p.nome)}">${ICONE('coracao')}</button>
  </div>
  <div class="card-corpo">
    <p class="card-meta">${esc(cat ? cat.nome : '')}<span>REF ${esc(p.ref)}</span></p>
    <h3 class="card-nome"><a href="${url}">${esc(p.nome)}</a></h3>
    ${bolinhasCores(p, base)}
    <p class="preco"><strong>${dinheiro(p.preco)}</strong> <span>${esc(precoUnidade(p))}</span></p>
    <div class="card-acao" data-acao="${esc(p.id)}">${p.esgotado
      ? '<button class="btn btn-linha" type="button" disabled>Esgotado</button>'
      : nCores ? botaoEscolherCores(url, 0)
      : `<button class="btn btn-add" type="button" data-add="${esc(p.id)}">${ICONE('mais')}<span>Adicionar</span></button>`}</div>
  </div>
</article>`;
}

/** Botão do cartão para produtos com cores: leva à página do produto, onde o cliente escolhe. */
export function botaoEscolherCores(url, noPedido) {
  return `<a class="btn btn-add" href="${url}">${ICONE('mais')}<span>${noPedido ? `${noPedido} no pedido · cores` : 'Escolher cores'}</span></a>`;
}

/** Ordena: disponíveis primeiro, esgotados no fim, mantendo a ordem do painel. */
export function ordenarDisponiveis(lista) {
  return [...lista].sort((a, b) => (a.esgotado === b.esgotado ? 0 : a.esgotado ? 1 : -1));
}

/** Produtos de uma seção (novidades/destaques) respeitando a ordem escolhida. */
export function produtosDaSecao(dados, secao, ativas) {
  const mapa = new Map(dados.produtos.map((p) => [p.id, p]));
  const lista = (secao.produtos || []).map((id) => mapa.get(id)).filter((p) => p && produtoVisivel(p, ativas) && !p.esgotado);
  return secao.limite > 0 ? lista.slice(0, secao.limite) : lista; // 0 ou vazio = todos
}

export function produtosDaCampanha(dados, c) {
  const mapa = new Map(dados.produtos.map((p) => [p.id, p]));
  return ordenarDisponiveis(c.produtos.map((id) => mapa.get(id)).filter((p) => p && p.visivel));
}

/** Dados públicos: sem lixeira, sem produtos ocultos, sem caminhos de originais. */
export function dadosPublicos(dados) {
  const limpaFoto = ({ id, w, h, ext }) => ({ id, w, h, ext });
  return {
    versao: dados.versao,
    atualizadoEm: dados.atualizadoEm,
    loja: dados.loja,
    categorias: dados.categorias,
    produtos: dados.produtos.filter((p) => p.visivel).map((p) => ({ ...p, fotos: p.fotos.map(limpaFoto) })),
    inicio: dados.inicio,
    aparencia: dados.aparencia,
    campanhas: dados.campanhas,
  };
}

/** Mensagem do pedido para o WhatsApp. */
export function mensagemPedido(loja, itens, extras = {}) {
  const linhas = [loja.mensagemPedido || 'Olá! Gostaria de fazer este pedido:', ''];
  let total = 0;
  // itens do mesmo produto em cores diferentes saem juntos: uma linha por cor
  const grupos = new Map();
  for (const it of itens) {
    if (!grupos.has(it.p.id)) grupos.set(it.p.id, []);
    grupos.get(it.p.id).push(it);
  }
  for (const grupo of grupos.values()) {
    const { p } = grupo[0];
    const q = grupo.reduce((s, x) => s + x.q, 0);
    const sub = p.preco * q;
    total += sub;
    const comCor = grupo.filter((x) => x.cor);
    if (!comCor.length) {
      linhas.push(`• ${q}× ${p.nome} — REF ${p.ref}`);
    } else {
      linhas.push(`• ${p.nome} — REF ${p.ref}`);
      for (const x of grupo) linhas.push(`   ${x.q}× ${x.cor ? `Cor: ${x.cor.nome}` : 'Sem cor definida'}`);
    }
    linhas.push(`   ${comCor.length ? `${q} peças × ` : ''}${dinheiro(p.preco)} ${precoUnidade(p)} → ${dinheiro(sub)}`);
  }
  linhas.push('', `*Total dos produtos: ${dinheiro(total)}*`);
  if (extras.nome) linhas.push(`Nome: ${extras.nome}`);
  if (extras.cidade) linhas.push(`Cidade: ${extras.cidade}`);
  if (extras.obs) linhas.push(`Observação: ${extras.obs}`);
  if (extras.linkFotos) linhas.push('', '📷 *Fotos do pedido* (toque para ver):', extras.linkFotos);
  return linhas.join('\n');
}

// ---------- link "fotos do pedido" ----------
// O pedido vai codificado no próprio link (sem servidor): ?i=chave.qtd_chave.qtd
// Item com cor: chave~idCor.qtd (ex.: 1a2b3c4d~c2.5)
// A chave é o id do produto sem "produto-", encurtado para 8 letras quando isso não confunde com outro produto.
const PREFIXO_ID = 'produto-';
const idCurto = (id) => (String(id).startsWith(PREFIXO_ID) ? String(id).slice(PREFIXO_ID.length) : String(id));

export function chaveProduto(id, todosIds) {
  const c = idCurto(id);
  if (c.length <= 8) return c;
  const pre = c.slice(0, 8);
  const unica = todosIds.every((outro) => outro === id || !idCurto(outro).startsWith(pre));
  return unica ? pre : c;
}

export function codificarItensPedido(itens, todosIds) {
  return itens.map(({ p, q, cor }) => `${chaveProduto(p.id, todosIds)}${cor ? `~${cor.id}` : ''}.${q}`).join('_');
}

/** Lê ?i= de volta para [{ chave, q, p, cor }] (p = null se o produto saiu do catálogo; cor = null sem cor). */
export function decodificarItensPedido(codigo, produtos) {
  const porCurto = new Map(produtos.map((p) => [idCurto(p.id), p]));
  return String(codigo || '').split('_').map((parte) => {
    const m = /^([a-z0-9-]+)(?:~([a-z0-9]{1,12}))?\.(\d{1,3})$/i.exec(parte.trim());
    if (!m) return null;
    const chave = m[1].toLowerCase();
    const idCor = m[2] ? m[2].toLowerCase() : '';
    let p = porCurto.get(chave) || null;
    if (!p) {
      const candidatos = produtos.filter((x) => idCurto(x.id).startsWith(chave));
      if (candidatos.length === 1) [p] = candidatos;
    }
    const cor = idCor ? (p && coresDoProduto(p).find((c) => c.id === idCor)) || { id: idCor, nome: '', f: null } : null;
    return { chave: idCor ? `${chave}~${idCor}` : chave, q: Number(m[3]), p, cor };
  }).filter((x) => x && x.q > 0);
}

export function linkWhats(numero, texto) {
  return `https://wa.me/${String(numero).replace(/\D/g, '')}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}
