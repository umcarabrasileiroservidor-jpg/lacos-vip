// Página "Fotos do pedido": abre pelo link que vai junto da mensagem do WhatsApp.
// Mostra foto, nome, REF e quantidade de cada item, para facilitar a separação.
import { esc, dinheiro, urlFoto, urlProduto, precoUnidade, icone, decodificarItensPedido } from './nucleo.js';

const raiz = document.querySelector('[data-pedido-recebido]');
const BASE = document.querySelector('meta[name="base-site"]')?.content || '/';
const dados = JSON.parse(document.getElementById('dados').textContent);
const params = new URLSearchParams(location.search);
const codigo = params.get('i') || '';
const nome = (params.get('n') || '').slice(0, 40);
const itens = decodificarItensPedido(codigo, dados.produtos);

const chaveMarcas = `lvip-separados:${codigo}`;
const lerMarcas = () => { try { return JSON.parse(localStorage.getItem(chaveMarcas)) || []; } catch { return []; } };
let marcas = new Set(lerMarcas());
const gravarMarcas = () => { try { localStorage.setItem(chaveMarcas, JSON.stringify([...marcas])); } catch { /* modo privado */ } };

function render() {
  if (!itens.length) {
    raiz.innerHTML = `<div class="pr-vazio">${icone('sacola')}<h1>Link de pedido inválido</h1><p>Não encontramos itens neste link. Confira se ele foi copiado inteiro da mensagem.</p><a class="btn btn-primario" href="${BASE}">Ver catálogo</a></div>`;
    return;
  }
  const pecas = itens.reduce((s, x) => s + x.q, 0);
  const total = itens.reduce((s, x) => s + (x.p ? x.p.preco * x.q : 0), 0);
  const feitos = itens.filter((x) => marcas.has(x.chave)).length;
  raiz.innerHTML = `
  <header class="pr-topo">
    <p class="pr-sobre">Fotos do pedido</p>
    <h1>${nome ? `Pedido de ${esc(nome)}` : 'Pedido recebido'}</h1>
    <p class="pr-resumo"><span><b>${itens.length}</b> ${itens.length === 1 ? 'item' : 'itens'}</span><span><b>${pecas}</b> ${pecas === 1 ? 'peça' : 'peças'}</span><span>Total <b>${dinheiro(total)}</b></span></p>
    <div class="pr-progresso" role="status"><span>${feitos} de ${itens.length} separados</span><div class="pr-barra"><i style="width:${Math.round((feitos / itens.length) * 100)}%"></i></div></div>
  </header>
  <ol class="pr-lista">${itens.map((x, n) => item(x, n)).join('')}</ol>
  <p class="pr-nota">Preços e fotos atuais do catálogo. Marque “Separado” à medida que for montando o pedido (fica salvo neste aparelho).</p>`;
}

function item({ chave, q, p, cor }, n) {
  const feito = marcas.has(chave);
  if (!p) {
    return `<li class="pr-item pr-sumiu${feito ? ' feito' : ''}"><div class="pr-foto"><div class="sem-foto">${icone('laco')}</div><span class="pr-qtd">${q}×</span></div>
      <div class="pr-info"><h2>Produto fora do catálogo</h2><p>Este item não está mais visível na loja (código ${esc(chave)}). Veja o nome na mensagem do WhatsApp.</p>
      ${marcador(chave, feito, n)}</div></li>`;
  }
  const f = cor?.f || p.fotos[0];
  const foto = f
    ? `<a href="${urlFoto(BASE, f, 1600)}" target="_blank" rel="noopener" aria-label="Ampliar foto de ${esc(p.nome)}"><img src="${urlFoto(BASE, f, 800)}" alt="${esc(p.nome)}" width="${f.w}" height="${f.h}" ${n < 4 ? '' : 'loading="lazy"'} decoding="async"></a>`
    : `<div class="sem-foto">${icone('laco')}</div>`;
  const outras = p.fotos.filter((g) => g !== f);
  const extras = !cor && outras.length ? `<div class="pr-mais">${outras.slice(0, 4).map((g) => `<a href="${urlFoto(BASE, g, 1600)}" target="_blank" rel="noopener"><img src="${urlFoto(BASE, g, 400)}" alt="" loading="lazy"></a>`).join('')}</div>` : '';
  return `<li class="pr-item${feito ? ' feito' : ''}">
    <div class="pr-foto">${foto}<span class="pr-qtd" aria-label="Quantidade">${q}×</span></div>
    <div class="pr-info">
      <p class="pr-ref">REF ${esc(p.ref)}${p.esgotado ? ' · <em>esgotado agora</em>' : ''}</p>
      <h2><a href="${urlProduto(BASE, p)}">${esc(p.nome)}</a></h2>
      ${cor ? `<p class="pr-cor">Cor: <b>${cor.nome ? esc(cor.nome) : 'veja na mensagem do WhatsApp'}</b></p>` : ''}
      <p class="pr-preco"><b>${q}</b> × ${dinheiro(p.preco)} ${esc(precoUnidade(p))} = <strong>${dinheiro(p.preco * q)}</strong></p>
      ${extras}
      ${marcador(chave, feito, n)}
    </div>
  </li>`;
}

const marcador = (chave, feito, n) => `<label class="pr-marca"><input type="checkbox" data-separado="${esc(chave)}"${feito ? ' checked' : ''} aria-describedby="pr-${n}"><span id="pr-${n}">Separado</span></label>`;

raiz.addEventListener('change', (e) => {
  const c = e.target.dataset?.separado;
  if (!c) return;
  if (e.target.checked) marcas.add(c); else marcas.delete(c);
  gravarMarcas();
  render();
});

render();
