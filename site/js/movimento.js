// Movimento da vitrine: elementos que aparecem ao rolar, título do topo surgindo palavra por palavra,
// fotos do topo com leve profundidade, barra de progresso e a historinha do "Como comprar".
// Funciona sozinho (não depende de loja.js) e acompanha as partes que a loja redesenha na tela.
// Quem pede "reduzir movimento" no celular recebe tudo parado, só com a troca de cena da historinha.
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const raiz = document.documentElement;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const ALVOS = '.secao-topo, .camp-cabeca, .card, .cat, .banner, .passos li, .historia-palco, .produto-info > *, .galeria, .rodape-grade > div';

let observador = null;
if (!calmo && 'IntersectionObserver' in window) {
  raiz.classList.add('mov');
  observador = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('visto');
      observador.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
}

function revelar() {
  if (!observador) return;
  const novos = $$(ALVOS).filter((el) => !el.hasAttribute('data-rv'));
  // escalonamento: cada item de uma mesma linha entra um pouquinho depois do anterior
  const porPai = new Map();
  for (const el of novos) {
    const pai = el.parentElement;
    const i = porPai.get(pai) || 0;
    porPai.set(pai, i + 1);
    el.setAttribute('data-rv', '');
    el.style.setProperty('--rv-i', String(i % 4));
    const r = el.getBoundingClientRect();
    // o que já passou da tela (ex.: abriu direto em #produtos) aparece sem animação
    if (r.bottom < 0) el.classList.add('visto');
    else observador.observe(el);
  }
}

function tituloPorPalavras() {
  if (calmo) return;
  const h = document.querySelector('.hero h2');
  if (!h || h.dataset.palavras) return;
  h.dataset.palavras = '1';
  let n = 0;
  const andar = (no) => {
    for (const filho of [...no.childNodes]) {
      if (filho.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const parte of filho.textContent.split(/(\s+)/)) {
          if (!parte) continue;
          if (/^\s+$/.test(parte)) { frag.append(parte); continue; }
          const s = document.createElement('span');
          s.className = 'pal';
          s.style.setProperty('--w', String(n++));
          s.textContent = parte;
          frag.append(s);
        }
        filho.replaceWith(frag);
      } else if (filho.nodeType === 1) andar(filho);
    }
  };
  andar(h);
  h.closest('.hero')?.style.setProperty('--n-pal', String(n));
}

// ---------- Historinha do "Como comprar" ----------
const historias = new WeakSet();
function prepararHistorias() {
  for (const h of $$('[data-historia]')) {
    if (historias.has(h)) continue;
    historias.add(h);
    const passos = $$('[data-passo]', h);
    const ativar = (n) => {
      passos.forEach((p) => p.classList.toggle('on', p.dataset.passo === n));
      $$('[data-cena]', h).forEach((c) => c.classList.toggle('on', c.dataset.cena === n));
    };
    if (!('IntersectionObserver' in window)) continue;
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) ativar(e.target.dataset.passo);
    }, { rootMargin: '-45% 0px -45% 0px' });
    passos.forEach((p) => io.observe(p));
  }
}

// ---------- Topo, barra de progresso e profundidade das fotos ----------
const barra = document.createElement('div');
barra.className = 'progresso';
barra.setAttribute('aria-hidden', 'true');
document.body.append(barra);

let pendente = false;
function aoRolar() {
  pendente = false;
  const y = scrollY;
  const max = document.documentElement.scrollHeight - innerHeight;
  barra.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  document.body.classList.toggle('rolou', y > 24);
  if (calmo || innerWidth < 900) return;
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const r = hero.getBoundingClientRect();
  if (r.bottom < 0) return;
  const imgs = hero.querySelectorAll('.mosaico img, .hero-imagem img');
  imgs.forEach((img, i) => { img.style.transform = `translate3d(0, ${(-r.top * (0.06 + i * 0.05)).toFixed(1)}px, 0)`; });
}
addEventListener('scroll', () => { if (!pendente) { pendente = true; requestAnimationFrame(aoRolar); } }, { passive: true });
addEventListener('resize', aoRolar, { passive: true });

function tudo() {
  tituloPorPalavras();
  prepararHistorias();
  revelar();
  aoRolar();
}

// A loja redesenha partes da página (campanha do dia, filtros, busca): acompanhamos.
let agendado = 0;
new MutationObserver(() => {
  cancelAnimationFrame(agendado);
  agendado = requestAnimationFrame(tudo);
}).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });

tudo();
