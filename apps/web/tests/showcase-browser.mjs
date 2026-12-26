// Dependency-free browser regression using installed Edge and isolated API fixtures.
// Run: node apps/web/tests/showcase-browser.mjs (requires Microsoft Edge on Windows).
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
process.chdir(fileURLToPath(new URL('../../../', import.meta.url)));
const artifacts = resolve('.tmp/showcase-browser');
await mkdir(artifacts, { recursive: true });
// Perfil do Edge limpo a cada execução: favoritos/cookies de uma rodada anterior quebram as asserções.
await rm(resolve(artifacts, 'edge-profile'), { recursive: true, force: true });
const base = 'http://localhost:3107';
const apiBase = 'http://localhost:4337';
const createdAt = '2025-01-01T00:00:00Z';
const owner = { id: 'owner', name: 'Responsável de teste', avatar: null };
const broker = { id: 'broker', name: 'Corretor de teste', avatar: null };
const categories = ['venda', 'aluguel', 'temporada'];
const listings = ['SALE', 'MONTHLY_RENT', 'DAILY_RENT'].map((operationType, i) => ({ id: `listing-${i}`, name: ['Casa de venda', 'Apartamento mensal', 'Casa de temporada'][i], operationType, category: i ? 'aluguel' : 'venda', type: i === 1 ? 'apartamento' : 'casa', location: ['Centro, Santos', 'Pinheiros, São Paulo', 'Praia, Guarujá'][i], cidade: ['Santos', 'São Paulo', 'Guarujá'][i], bairro: ['Centro', 'Pinheiros', 'Praia'][i], uf: 'SP', price: [500000, 2500, 300][i], billingCycle: i === 2 ? 'noite' : 'mês', images: ['a', 'b', 'quebrada'].map((photo, order) => ({ id: photo, url: `${apiBase}/fixture.svg?${photo}`, order })), bedrooms: 2, bathrooms: 1, parking: 1, viewCount: 3 - i, createdAt, organizationId: 'org', organization: { id: 'org', name: 'Imobiliária de teste', verified: false }, status: 'APPROVED', amenities: null }));
const organization = { id: 'org', name: 'Imobiliária de teste', logo: null, coverUrl: null, description: 'Descrição usada somente no teste isolado.', publicLocation: 'São Paulo, SP', phone: '11999990000', whatsapp: '11999990000', businessHours: null, email: null, legalName: null, address: null, verified: false, hasSeason: true, createdAt, members: [{ id: 'm-owner', userId: 'owner', status: 'ACTIVE', role: 'OWNER', user: owner }, { id: 'm-broker', userId: 'broker', status: 'ACTIVE', role: 'BROKER', user: broker }] };
const account = { ...owner, accountType: 'AGENCY', companyName: 'Imobiliária de teste', createdAt, phone: null, publicPhone: null, publicEmail: null, logoUrl: null, coverUrl: null, publicDescription: null, publicLocation: null, creci: null, verified: false };
const profile = { user: account, organization, reviews: [], listings };
// Anunciante sem imobiliária: continua no perfil com abas.
const individual = { user: { ...account, id: 'individual', name: 'Anunciante individual', accountType: 'INDIVIDUAL', companyName: null, publicDescription: 'Descrição do anunciante individual.' }, organization: null, reviews: [], listings: [listings[0]] };
// Mesmo formato de ShowcaseView (src/lib/showcase-api.ts).
const showcase = {
  organization: { id: 'org', name: organization.name, logo: null, verified: false, since: createdAt, description: organization.description, responsible: { name: owner.name, avatar: null } },
  slug: 'imobiliaria-teste', canonicalPath: '/i/imobiliaria-teste', isDefault: false,
  appearance: { title: 'Seu imóvel começa aqui', subtitle: 'Subtítulo de teste', ctaLabel: null, primaryAction: 'whatsapp', coverKind: 'image', coverUrl: null, coverMobileUrl: null, coverSlides: [], coverYoutubeId: null, coverFocusX: 50, coverFocusY: 50, coverText: false },
  theme: { template: 'classico', primary: '#e61e4d', secondary: '#0f172a', background: '#f8fafc', text: '#0f172a', font: 'padrao', logoSize: 'medium', titleAlign: 'left', coverHeight: 'medium', featuredLayout: 'grid', catalogLayout: 'grid' },
  blocks: [
    { id: 'hero', type: 'hero' }, { id: 'featured', type: 'featured' }, { id: 'catalog', type: 'catalog' },
    { id: 'faq', type: 'faq', title: 'Perguntas frequentes', items: [{ question: 'Pergunta de teste?', answer: 'Resposta de teste.' }] },
    { id: 'about', type: 'about' }, { id: 'team', type: 'team' },
    { id: 'form', type: 'form', title: 'Encontre meu imóvel', text: 'Conte o que procura.', consent: 'Autorizo o contato da imobiliária.' },
    { id: 'contact', type: 'contact' },
  ],
  seo: { title: null, description: null, imageUrl: null }, featured: [listings[2]],
  team: [{ name: owner.name, avatar: null, role: 'Proprietário' }, { name: broker.name, avatar: null, role: 'Corretor' }],
  areas: ['Santos', 'Guarujá'], contact: { whatsapp: '5511999990000', phone: '(11) 99999-0000', email: null, businessHours: null, location: 'São Paulo, SP' },
  inventory: { total: 3, modalities: { venda: 1, aluguel: 1, temporada: 1 } }, reviews: [],
};
const showcaseWrites = [], leads = [], events = [], searches = [];
// Chave curta no formato do servidor (JWT com id e validade); a identidade vai legível na assinatura.
const shortKey = userId => `e30.${Buffer.from(JSON.stringify({ id: userId, exp: Math.floor(Date.now() / 1000) + 1800 })).toString('base64url')}.curta-${userId}`;
const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const api = createServer(async (req, res) => {
  const url = new URL(req.url, apiBase);
  const path = url.pathname;
  const json = (value, status = 200) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(value)); };
  const readJson = async () => { let body = ''; for await (const chunk of req) body += chunk; return JSON.parse(body); };
  res.setHeader('Access-Control-Allow-Origin', base);
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  if (req.method === 'OPTIONS') { res.statusCode = 204; return res.end(); }
  if (req.method === 'POST' && path === '/users/me/showcase/image') {
    for await (const _ of req); // consome o multipart
    return json({ url: `${apiBase}/fixture.svg?uploaded-${url.searchParams.get('kind')}` });
  }
  if (req.method === 'PATCH' && path === '/users/me/showcase') {
    showcaseWrites.push({ auth: req.headers.authorization, body: await readJson() });
    return json({ success: true });
  }
  if (req.method === 'POST' && path === '/public/showcases/org/leads') { leads.push(await readJson()); return json({ success: true }, 201); }
  if (req.method === 'POST' && path.startsWith('/public/showcases/org/events/')) { events.push(path.split('/').pop() + url.search); res.statusCode = 204; return res.end(); }
  if (path === '/fixture.svg' && url.search !== '?quebrada') {
    res.setHeader('Content-Type', 'image/svg+xml');
    return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#e2e8f0"/><text x="40" y="200" font-size="24">Imagem de teste isolado</text></svg>');
  }
  if (['/public/showcases/by-user/owner', '/public/showcases/by-user/broker', '/public/showcases/imobiliaria-teste'].includes(path)) return json(showcase);
  if (path === '/catalog/search') {
    searches.push(url.searchParams);
    const category = url.searchParams.get('categoria');
    const q = plain(url.searchParams.get('q') ?? '');
    const found = listings.filter((listing, i) => (!category || categories[i] === category) && plain(`${listing.name} ${listing.location}`).includes(q));
    return json({ listings: found, total: found.length, page: 1, pageSize: 24, totalPages: 1, modality: category, priceUnit: null, stay: null, ignored: [] });
  }
  if (path === '/users/owner') return json(profile);
  if (path === '/users/broker') return json({ ...profile, user: { ...account, ...broker } });
  if (path === '/users/individual') return json(individual);
  const identity = req.headers.authorization?.includes('broker') ? 'broker' : 'owner';
  if (path === '/auth/me') return json({ ...account, ...(identity === 'broker' ? broker : owner), email: `${identity}@example.test`, status: 'ACTIVE', role: 'USER', onboardingCompleted: true });
  // O site troca a sessão (cookie) por uma chave curta antes de abrir páginas com login.
  if (path === '/auth/browser-token') return json({ token: shortKey(identity) });
  if (path === '/organizations/me') return json({ role: identity === 'broker' ? 'BROKER' : 'OWNER', organization });
  if (path.includes('favorites') || path.includes('block')) return json([]);
  json({}, 404);
});
await new Promise(resolve => api.listen(4337, resolve));
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', 'apps/web', '-p', '3107'], { windowsHide: true, env: { ...process.env, API_URL: apiBase, NEXT_PUBLIC_API_URL: apiBase }, stdio: ['ignore', 'pipe', 'pipe'] });
let nextLog = '';
next.stdout.on('data', data => { nextLog += data; });
next.stderr.on('data', data => { nextLog += data; });
let edge, ws, onFailure;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function retry(fn, label = String(fn), count = 160) { for (let i = 0; i < count; i++) { try { const r = await fn(); if (r) return r; } catch {} await delay(250); } throw new Error(`Timed out: ${label}`); }
try {
  await retry(async () => (await fetch(`${base}/imobiliaria/owner`)).ok);
  edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=9227', `--user-data-dir=${resolve(artifacts, 'edge-profile')}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const target = await retry(async () => (await (await fetch('http://localhost:9227/json')).json()).find(t => t.type === 'page'));
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await once(ws, 'open');
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', ({ data }) => { const msg = JSON.parse(data); if (msg.id && pending.has(msg.id)) { const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id); msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result); } });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const key = ++id; pending.set(key, { resolve, reject }); ws.send(JSON.stringify({ id: key, method, params })); });
  const evaluate = async expression => { const result = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(`${expression}\n${JSON.stringify(result.exceptionDetails)}`); return result.result.value; };
  const waitFor = expression => retry(() => evaluate(expression), expression, 60);
  const click = (text, scope = 'body') => evaluate(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(`${scope} button`)})].find(b => b.textContent.trim() === ${JSON.stringify(text)}); if (!b) throw new Error('botão ausente: ' + ${JSON.stringify(text)}); b.click(); })()`);
  const press = async key => { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: { Escape: 27, ArrowLeft: 37, ArrowRight: 39 }[key] }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key }); };
  // `body > :not([hidden])`: o React pode deixar no fim do body uma cópia oculta do conteúdo recebido por streaming.
  // A busca do catálogo vai ao servidor: espera o resultado em vez de um tempo fixo.
  const waitTitles = expected => waitFor(`JSON.stringify([...document.querySelectorAll('body > :not([hidden]) #imoveis h3')].map(e => e.textContent)) === ${JSON.stringify(JSON.stringify(expected))}`);
  const visit = async (path, ready) => { await cdp('Page.navigate', { url: `${base}${path}` }); await waitFor(`location.pathname + location.search === ${JSON.stringify(path)} && (${ready})`); await delay(700); };
  const navigate = (path = '/imobiliaria/owner') => visit(path, `document.querySelectorAll('body > :not([hidden]) #imoveis h3').length === 3`);
  const signIn = value => cdp('Network.setCookie', { name: 'zhivago_token', value, url: base });
  const viewport = async (width, height = 900) => { await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 }); await delay(300); };
  const catalogColumns = () => evaluate(`getComputedStyle(document.querySelector('#imoveis h3').closest('[class*="ShowcaseListings"]')).gridTemplateColumns.split(' ').length`);
  const noOverflow = async where => assert.ok(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), `horizontal overflow: ${where}`);
  async function screenshot(name) { const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); await writeFile(resolve(artifacts, `${name}.png`), Buffer.from(data, 'base64')); }
  onFailure = async () => { await screenshot('failure'); await writeFile(resolve(artifacts, 'failure.txt'), await evaluate(`location.href + '\\n' + document.body.innerText`)); };

  // ── Página pública, visitante anônimo ──
  await viewport(1440, 1000);
  await navigate();
  assert.equal(await evaluate(`document.querySelector('h1').textContent`), 'Seu imóvel começa aqui');
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('body > :not([hidden]) nav[aria-label^="Seções da página"] a')].map(a => a.textContent)`), ['Destaques', 'Imóveis', 'Perguntas frequentes', 'Sobre', 'Equipe', 'Encontre meu imóvel', 'Contato']);
  assert.ok(await evaluate(`[...document.querySelectorAll('body > :not([hidden]) nav[aria-label^="Seções da página"] a')].every(a => document.getElementById(a.getAttribute('href').slice(1)))`), 'menu anchor without section');
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('body > :not([hidden]) #destaques h3')].map(e => e.textContent)`), ['Casa de temporada']);
  assert.ok(await evaluate(`document.querySelector('#sobre').textContent.includes('Descrição usada somente no teste') && document.querySelector('#sobre').textContent.includes('Guarujá')`));
  assert.ok(await evaluate(`document.querySelector('#equipe').textContent.includes('Corretor de teste')`));
  assert.ok(await evaluate(`document.querySelector('main').textContent.includes('Pergunta de teste?')`));
  assert.equal(await evaluate(`!!document.querySelector('main a[href="/empresa/vitrine"]')`), false, 'anonymous sees edit link');
  assert.equal(await evaluate(`document.querySelector('link[rel="canonical"]').href`), `${base}/i/imobiliaria-teste`);
  assert.ok(await evaluate(`document.querySelector('#inicio a[href^="https://wa.me/"]').href.includes('5511999990000')`));
  assert.ok(searches.length && searches.every(params => params.get('imobiliaria') === 'org'), 'catalog must be scoped to the organization');
  assert.equal(await catalogColumns(), 3);
  assert.ok(await evaluate(`!!document.querySelector('#imoveis a[href^="/imovel/listing-0"]')`));
  await screenshot('desktop');
  // Contadores: a visualização conta uma vez por aba; o clique no WhatsApp conta sem sair da página.
  await retry(() => events.length > 0, 'view event');
  assert.deepEqual(events, ['visualizacao']);
  await evaluate(`(() => { const a = document.querySelector('#inicio a[href^="https://wa.me/"]'); a.addEventListener('click', e => e.preventDefault(), { once: true }); a.click(); })()`);
  await retry(() => events.includes('whatsapp'), 'whatsapp event');
  await evaluate(`document.querySelector('#imoveis button[aria-label="Salvar nos favoritos"]').click()`);
  await waitFor(`!!document.querySelector('#imoveis button[aria-label="Remover dos favoritos"]')`);

  // ── Galeria de fotos ──
  const gallery = `document.querySelector('dialog[aria-label^="Galeria"]')`;
  const opener = `document.querySelector('#imoveis button[aria-label="Ver todas as fotos"]')`;
  const counter = expected => waitFor(`${gallery}.querySelector('[aria-live]').textContent.trim() === ${JSON.stringify(expected)}`);
  await evaluate(`${opener}.scrollIntoView({ block: 'center', behavior: 'instant' })`);
  const scrollY = await evaluate('window.scrollY');
  await evaluate(`${opener}.click()`);
  await waitFor(`!!${gallery}`);
  assert.ok(await evaluate(`(() => { const r = ${gallery}.getBoundingClientRect(); return r.x === 0 && r.y === 0 && r.width === innerWidth && r.height === innerHeight; })()`), 'gallery must cover the whole window');
  await counter('1 / 3');
  await press('ArrowRight'); await counter('2 / 3');
  await press('ArrowRight'); await counter('3 / 3');
  await waitFor(`${gallery}.querySelector('[role="alert"]')?.textContent.includes('Foto 3 indisponível')`);
  await evaluate(`${gallery}.querySelector('button[aria-label="Mostrar todas em grade"]').click()`);
  await waitFor(`${gallery}.querySelectorAll('button[aria-label^="Abrir foto"]').length === 3`);
  await evaluate(`${gallery}.querySelector('button[aria-label="Abrir foto 1"]').click()`);
  await counter('1 / 3');
  await waitFor(`!!${gallery}.querySelector('button[aria-label="Ampliar foto"][aria-disabled="false"]')`);
  await evaluate(`${gallery}.querySelector('button[aria-label="Ampliar foto"]').click()`);
  await waitFor(`!!${gallery}.querySelector('[data-zoom="true"]')`);
  await press('Escape');
  await waitFor(`!${gallery}`);
  assert.ok(await evaluate(`document.activeElement === ${opener}`), 'focus must return to the card');
  assert.ok(Math.abs(await evaluate('window.scrollY') - scrollY) < 2, 'scroll position lost');

  // ── Filtros e busca ──
  await click('Mais filtros', '#imoveis'); await waitFor(`!!document.activeElement.closest('[aria-label="Filtros avançados"]')`);
  await press('Escape');
  await waitFor(`document.querySelector('[aria-label="Filtros avançados"]') === null`);
  for (const [filter, expected] of [['Comprar', 'Casa de venda'], ['Alugar', 'Apartamento mensal'], ['Temporada', 'Casa de temporada']]) {
    await click(filter, '#imoveis'); await waitTitles([expected]);
  }
  await click('Limpar filtros', '#imoveis'); await waitTitles(listings.map(listing => listing.name));
  await evaluate(`(() => { const input = document.querySelector('#imoveis input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Pinheiros'); input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await waitTitles(['Apartamento mensal']);
  await evaluate(`Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { window.__copied = value; } } });`);
  await click('Compartilhar'); await waitFor(`window.__copied === ${JSON.stringify(`${base}/i/imobiliaria-teste`)}`);

  // ── Endereço curto com campanha e formulário “Encontre meu imóvel” ──
  await navigate('/i/imobiliaria-teste?campanha=panfleto');
  const form = `document.querySelector('#encontre-meu-imovel form')`;
  await evaluate(`(() => { const set = (name, value) => { ${form}.elements[name].value = value; }; set('name', 'Visitante de teste'); set('phone', '11988887777'); set('modality', 'venda'); set('maxPrice', '500.000'); })()`);
  await click('Enviar pedido', '#encontre-meu-imovel'); await delay(300);
  assert.equal(leads.length, 0, 'form must not be sent without consent');
  await evaluate(`${form}.elements.consent.click()`);
  await click('Enviar pedido', '#encontre-meu-imovel');
  await waitFor(`document.querySelector('#encontre-meu-imovel [role="status"]')?.textContent.includes('Recebemos seu pedido')`);
  assert.equal(leads.length, 1);
  const { name, phone, modality, maxPrice, consent, website, campaign } = leads[0];
  assert.deepEqual({ name, phone, modality, maxPrice, consent, website, campaign }, { name: 'Visitante de teste', phone: '11988887777', modality: 'venda', maxPrice: 500000, consent: true, website: '', campaign: 'panfleto' });

  // ── Atalho de edição e larguras ──
  await signIn('owner'); await navigate();
  assert.equal(await evaluate(`!!document.querySelector('main a[href="/empresa/vitrine"]')`), true, 'owner needs the edit link');
  await signIn('broker'); await navigate();
  assert.equal(await evaluate(`!!document.querySelector('main a[href="/empresa/vitrine"]')`), false, 'broker sees edit link');
  for (const [width, columns, shot] of [[800, 2, 'tablet'], [390, 1, 'mobile']]) {
    await viewport(width, 844);
    assert.equal(await catalogColumns(), columns);
    await noOverflow(shot);
    await screenshot(shot);
  }
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('[class*="mobileContact"] a')).position`), 'fixed');

  // ── Anunciante sem imobiliária: perfil com abas ──
  await viewport(1280);
  await visit('/imobiliaria/individual', `document.querySelectorAll('body > :not([hidden]) #showcase-section h3').length === 1`);
  assert.equal(await evaluate(`document.querySelector('h1').textContent`), 'Anunciante individual');
  await click('Sobre'); await waitFor(`document.querySelector('#showcase-section').textContent.includes('Descrição do anunciante individual.')`);
  await click('Equipe'); await waitFor(`document.querySelector('#showcase-section').textContent.includes('Nenhum membro de equipe')`);

  // ── Edição da imobiliária: atalhos, envio de capa/logo e permissão ──
  const fixturePng = resolve(artifacts, 'upload.png');
  await writeFile(fixturePng, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
  async function chooseFile(selector) {
    const { root } = await cdp('DOM.getDocument', { depth: -1 });
    const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector });
    await cdp('DOM.setFileInputFiles', { nodeId, files: [fixturePng] });
  }
  // Broker: sem atalho nas configurações e página de edição explica que não pode.
  await visit('/configuracoes', `document.body.innerText.includes('Configurações da Conta')`);
  assert.equal(await evaluate(`!!document.querySelector('a[href="/configuracoes/imobiliaria"]')`), false, 'broker sees no showcase card');
  await visit('/configuracoes/imobiliaria', `document.querySelector('h1')?.textContent.includes('Configurações da imobiliária')`);
  assert.ok(await evaluate(`document.body.innerText.includes('Só o proprietário ou um administrador')`));
  assert.equal(await evaluate(`!!document.querySelector('form input[type=file]')`), false);
  // Owner: atalho nas configurações leva ao formulário.
  await signIn('owner');
  await visit('/configuracoes', `!!document.querySelector('main a[href="/configuracoes/imobiliaria"]')`);
  await evaluate(`document.querySelector('main a[href="/configuracoes/imobiliaria"]').click()`);
  await waitFor(`!!document.querySelector('#showcase-name')`);
  await delay(500);
  assert.equal(await evaluate(`document.querySelector('#showcase-name').value`), 'Imobiliária de teste');
  assert.equal(await evaluate(`document.querySelector('#showcase-location').value`), 'São Paulo, SP');
  const inputs = `form input[type=file]`;
  await chooseFile(`${inputs}:nth-of-type(2)`); // capa (2º input de arquivo)
  await waitFor(`document.querySelector('img[alt="Prévia da capa"]')?.src.includes('uploaded-cover')`);
  await chooseFile(`${inputs}:nth-of-type(1)`); // logo
  await waitFor(`document.querySelector('img[alt="Prévia do logo"]')?.src.includes('uploaded-logo')`);
  assert.ok(await evaluate(`document.body.innerText.includes('Há alterações não salvas')`));
  assert.equal(showcaseWrites.length, 0, 'upload alone must not save');
  await screenshot('settings-before-save');
  await click('Salvar alterações');
  await waitFor(`document.body.innerText.includes('Imobiliária atualizada')`);
  assert.equal(showcaseWrites.length, 1);
  assert.ok(showcaseWrites[0].auth.endsWith('.curta-owner'), 'browser must use the short-lived key, never the session');
  assert.equal(showcaseWrites[0].body.coverUrl, `${apiBase}/fixture.svg?uploaded-cover`);
  assert.equal(showcaseWrites[0].body.logo, `${apiBase}/fixture.svg?uploaded-logo`);
  assert.equal(showcaseWrites[0].body.publicLocation, 'São Paulo, SP');
  // Remover a capa e salvar manda null.
  await evaluate(`document.querySelector('button[aria-label="Remover capa"]').click()`);
  await waitFor(`!document.querySelector('img[alt="Prévia da capa"]')`);
  await click('Salvar alterações');
  await retry(() => showcaseWrites.length === 2, 'second save');
  assert.equal(showcaseWrites[1].body.coverUrl, null);
  await viewport(390, 844);
  await noOverflow('settings');
  await screenshot('settings-mobile');

  await cdp('Page.navigate', { url: `${base}/imobiliaria/missing` }); await waitFor(`document.body.innerText.includes('Perfil não encontrado')`);
  await cdp('Page.navigate', { url: `${base}/i/inexistente` }); await waitFor(`location.pathname === '/i/inexistente' && document.body.innerText.includes('não encontrad')`);
  console.log('PASS: showcase blocks and anchors, canonical, view/WhatsApp counters, photo gallery, scoped catalog filters and search, short URL sharing, campaign lead form with consent, owner/broker/anonymous edit visibility, desktop/tablet/mobile columns, individual profile tabs, company settings upload/save, 404. Screenshots: .tmp/showcase-browser');
} catch (error) {
  await writeFile(resolve(artifacts, 'next.log'), nextLog);
  await onFailure?.().catch(() => {});
  throw error;
} finally {
  ws?.close(); edge?.kill(); next.kill(); api.close();
}
