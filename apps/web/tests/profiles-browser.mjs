// Perfil pessoal × profissional no navegador, com a API de verdade e banco de teste (nunca simulado).
// Precisa: API local, site local (next start) e o arquivo de hotelapp/apps/server/tests/profiles-seed.ts.
// Uso: node tests/profiles-browser.mjs <seed.json> [site] [api]     Capturas em .tmp/profiles-browser
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const seed = JSON.parse(await readFile(process.argv[2], 'utf8'));
const base = process.argv[3] ?? 'http://localhost:3110', api = process.argv[4] ?? 'http://localhost:4440';
if (!/localhost|127\.0\.0\.1/.test(base + api)) throw new Error('Só roda localmente.');
const out = fileURLToPath(new URL('../../../.tmp/profiles-browser', import.meta.url));
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, what, ms = 15000) => { const start = Date.now(); let last; while (Date.now() - start < ms) { try { const r = await fn(); if (r) return r; } catch (e) { last = e; } await delay(100); } throw new Error(`Esperando ${what}${last ? `: ${last.message}` : ''}`); };
const call = async (who, method, path, body) => { const r = await fetch(api + path, { method, headers: { Authorization: `Bearer ${seed.tokens[who]}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };

const port = 9241;
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-extensions', '--disable-gpu', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${resolve(out, 'edge')}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
const { webSocketDebuggerUrl } = await until(async () => (await fetch(`http://127.0.0.1:${port}/json/version`)).json(), 'Edge');
const ws = new WebSocket(webSocketDebuggerUrl); await once(ws, 'open');
let seq = 0; const waiting = new Map();
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); const w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result); } });
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++seq; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params, sessionId })); });

/** Um navegador separado (cookies e armazenamento próprios); `tab` abre abas nele. */
async function browser(who) {
  const { browserContextId } = await send('Target.createBrowserContext');
  const context = { login: (token) => send('Storage.setCookies', { browserContextId, cookies: [{ name: 'zhivago_token', value: token, url: base, httpOnly: true }] }), tab: () => tab(browserContextId) };
  if (who) await context.login(seed.tokens[who]);
  return context;
}
async function tab(browserContextId) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (method, params) => send(method, params, sessionId);
  await cdp('Page.enable');
  const size = (width, height, mobile = false) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
  await size(1440, 900);
  const ev = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'erro na página'); return r.result.value; };
  const page = {
    size, ev,
    go: async (path, text) => { await cdp('Page.navigate', { url: base + path }); await delay(150); await until(() => ev('document.readyState === "complete"'), path); if (text) await page.see(text); },
    text: () => ev('document.body.innerText'),
    path: () => ev('location.pathname'),
    see: (text) => until(async () => (await page.text()).toLowerCase().includes(text.toLowerCase()), `"${text}"`).catch(async (e) => { throw new Error(`${e.message}\n${await ev('location.href')}\n${(await page.text()).slice(0, 1200)}`); }),
    at: (path) => until(async () => (await page.path()) === path, `endereço ${path}`).catch(async (e) => { throw new Error(`${e.message} (está em ${await page.path()})`); }),
    // O React precisa ter assumido o botão (hidratação) antes do clique.
    click: (text, scope = 'document') => until(() => ev(`(() => { const el = [...${scope}.querySelectorAll('button, a, summary')].find((e) => e.getClientRects().length && !e.disabled && [e.innerText.trim(), e.getAttribute('aria-label')].some((t) => t && t.startsWith(${JSON.stringify(text)}))); if (!el || !Object.keys(el).some((k) => k.startsWith('__reactProps'))) return false; el.click(); return true; })()`), `botão "${text}"`),
    fill: (selector, value) => until(() => ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el || !Object.keys(el).some((k) => k.startsWith('__reactProps'))) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`), `campo ${selector}`),
    shot: async (name) => { await delay(450); const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); await writeFile(resolve(out, `${name}.png`), Buffer.from(data, 'base64')); },
  };
  return page;
}
const MENU = 'document.querySelector("header")';
const openMenu = async (page) => { await page.click('Beatriz', MENU).catch(async () => page.click('Menu', MENU)); await page.see('Usar o Zhivago como'); };
const OWN = 'Você está vinculado à imobiliária responsável por este imóvel. Não é possível iniciar uma negociação pessoal neste anúncio.';

const scenarios = {
  'corretora alterna de perfil sem sair da conta': async () => {
    const b = await browser('brokerA'); const p = await b.tab();
    await p.go('/dashboard', 'Olá, Beatriz');
    assert.equal(await p.ev('!!document.querySelector("[data-workspace]")'), false, 'painel pessoal sem o menu do CRM');
    assert.ok(!(await p.text()).includes('Casa da Aurora'), 'painel pessoal sem imóveis da imobiliária');
    await openMenu(p); await p.see('Imobiliária Aurora'); await p.see('Corretor');
    assert.match(await p.ev('document.querySelector("[role=group][aria-label=\\"Perfil em uso\\"] [aria-current]").innerText'), /Meu perfil pessoal/);
    await p.shot('1-pessoal-menu');
    await p.click('Imobiliária Aurora', MENU); await p.at('/empresa'); await p.see('Visão geral');
    await p.shot('2-profissional-visao-geral');
    await p.click('Beatriz Corretora', 'document.querySelector("#company-navigation")').catch(() => p.ev('document.querySelector("#company-navigation details").open = true'));
    await p.see('Meu perfil pessoal'); await p.shot('3-profissional-seletor');
    await p.click('Meu perfil pessoal', 'document.querySelector("#company-navigation")'); await p.at('/dashboard'); await p.see('Olá, Beatriz');
  },
  'mensagens: caixas separadas e texto correto': async () => {
    const b = await browser('brokerA'); const p = await b.tab();
    await p.go('/dashboard?openChat=true', 'Mensagens pessoais'); await p.see('Bruno Proprietário');
    assert.ok(!(await p.text()).includes('Ana Cliente'), 'atendimento não aparece na caixa pessoal');
    await p.see('o contato entra no CRM dela'); await p.shot('4-pessoal-mensagens');
    await p.go('/empresa/mensagens', 'Conversas'); await delay(1200);
    assert.ok(!(await p.text()).includes('Bruno Proprietário'), 'conversa pessoal fora do CRM');
    await p.go(`/empresa/mensagens?c=${seed.conversations.personal}`, 'Esta conversa é do seu perfil pessoal'); await p.shot('5-crm-recusa-conversa-pessoal');
    await p.click('Alternar para perfil pessoal'); await p.at('/dashboard'); await p.see('Bruno Proprietário');
    const c = await browser('brokerA2'); const q = await c.tab();
    await q.go('/empresa/mensagens', 'Ana Cliente'); await q.shot('6-profissional-conversas');
    await q.go(`/inbox/${seed.conversations.service}`, 'Ana Cliente'); await q.at('/empresa/mensagens');
    const o = await browser('ownerA'); const r = await o.tab();
    await r.go('/empresa/mensagens', 'Conversas'); await delay(1000); assert.ok(!(await r.text()).includes('Bruno Proprietário'), 'dona da imobiliária não vê a conversa particular');
  },
  'negociar pelo perfil da imobiliária pede a troca e não envia nada': async () => {
    const b = await browser('brokerA'); const p = await b.tab();
    await p.go('/empresa', 'Visão geral'); await p.go(`/imovel/${seed.listings.ofB}#anunciante`, 'Casa da Boreal');
    const before = (await call('brokerA', 'GET', '/conversations?context=personal')).body.length;
    await p.click('Conversar'); await p.see('Esta ação é do seu perfil pessoal'); await p.shot('7-aviso-acao-pessoal');
    await p.click('Alternar para perfil pessoal'); await p.see('Nada foi enviado'); await p.at(`/imovel/${seed.listings.ofB}`);
    await delay(700); assert.equal((await call('brokerA', 'GET', '/conversations?context=personal')).body.length, before, 'a troca não cria conversa');
    await p.click('Conversar'); await until(async () => (await call('brokerA', 'GET', '/conversations?context=personal')).body.length === before + 1, 'conversa pessoal criada');
    // Pessoal para quem inicia; na anunciante, entra no CRM.
    assert.ok((await call('ownerB', 'GET', '/conversations?context=organization')).body.some((c) => c.property.id === seed.listings.ofB));
    assert.ok(!(await call('ownerA', 'GET', '/conversations?context=organization')).body.some((c) => c.property.id === seed.listings.ofB));
  },
  'reserva: a troca de perfil preserva as datas e não envia sozinha': async () => {
    const b = await browser('brokerA2'); const p = await b.tab();
    await p.go('/empresa', 'Visão geral'); await p.go(`/imovel/${seed.listings.ofB}`, 'Selecione um período válido');
    const bookings = async () => (await call('ownerB', 'GET', '/organizations/bookings')).body.bookings.length;
    const before = await bookings();
    await p.ev('document.querySelector("[title=\\"Próximo mês\\"]").click()');
    for (const day of [10, 12]) await until(() => p.ev(`(() => { const d = [...document.querySelectorAll("[class*=daysGrid] button:not([disabled])")].find((x) => x.innerText.trim() === "${day}"); if (!d) return false; d.click(); return true; })()`), `dia ${day}`);
    await p.see('2 noites'); await p.click('Solicitar reserva'); await p.see('Esta ação é do seu perfil pessoal');
    await p.click('Alternar para perfil pessoal'); await p.see('Nada foi enviado'); await p.see('2 noites'); await p.shot('16-datas-preservadas');
    await delay(600); assert.equal(await bookings(), before, 'a troca não cria reserva');
    await p.click('Solicitar reserva'); await until(async () => (await bookings()) === before + 1, 'reserva enviada pela pessoa');
    await p.go('/minhas-reservas', 'Casa da Boreal'); await p.shot('17-pessoal-reservas');
  },
  'imóvel da própria imobiliária e imóvel próprio são bloqueados na tela': async () => {
    const b = await browser('brokerA'); const p = await b.tab();
    await p.go(`/imovel/${seed.listings.ofA}`, OWN); await p.shot('8-imovel-da-propria-imobiliaria');
    assert.equal(await p.ev('[...document.querySelectorAll("button")].some((b) => /Conversar|Solicitar reserva/.test(b.innerText) && b.getClientRects().length)'), false);
    await p.size(390, 844, true); await p.go(`/imovel/${seed.listings.ofA}`, OWN);
    assert.equal(await p.ev('[...document.querySelectorAll("button")].some((b) => /Escolher datas/.test(b.innerText) && b.getClientRects().length)'), false, 'celular sem Escolher datas');
    assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth')); await p.shot('9-imovel-bloqueado-celular');
    await p.size(1440, 900); await p.go(`/imovel/${seed.listings.ofBroker}`, 'Sítio da Beatriz');
    assert.equal(await p.ev('[...document.querySelectorAll("button")].some((b) => /Conversar|Solicitar reserva/.test(b.innerText) && b.getClientRects().length)'), false);
  },
  'páginas pessoais e titularidade do anúncio': async () => {
    const b = await browser('brokerA'); const p = await b.tab();
    await p.go('/minhas-reservas', 'reservas'); await p.at('/minhas-reservas');
    await p.go('/meus-anuncios', 'Sítio da Beatriz'); assert.ok(!(await p.text()).includes('Casa da Aurora')); await p.shot('10-pessoal-anuncios');
    await p.go('/empresa/imoveis', 'Anúncios sob sua responsabilidade'); assert.ok(!(await p.text()).includes('Sítio da Beatriz'));
    const o = await browser('ownerA'); const w = await o.tab(); await w.go('/empresa/imoveis', 'Casa da Aurora'); assert.ok(!(await w.text()).includes('Sítio da Beatriz'), 'imóvel particular da corretora fora da carteira');
    for (const [path, name, context] of [['/meus-anuncios/novo', 'Beatriz Corretora (perfil pessoal)', 'personal'], ['/anuncios/novo', 'Imobiliária Aurora (imobiliária)', 'organization']]) {
      await p.go(path, 'Etapa 1 de'); assert.equal(await p.ev('document.querySelector("input[name=context]").value'), context);
      await until(() => p.ev('(() => { const s = [...document.querySelectorAll("button[class*=stepperTab]")].at(-1); if (!Object.keys(s).some((k) => k.startsWith("__reactProps"))) return false; s.click(); return true; })()'), 'última etapa');
      await p.see(`Será anunciado em nome de ${name}`); await p.shot(`11-em-nome-de-${context}`);
    }
    await p.go(`/anuncios/${seed.listings.ofBroker}/editar`, 'Editar anúncio'); await p.at(`/meus-anuncios/${seed.listings.ofBroker}/editar`);
    const m = await browser('managerA'); const q = await m.tab(); await q.go('/anuncios/novo', 'Seu papel não permite criar anúncios');
    const a = await browser('ana'); const r = await a.tab();
    await r.go('/anuncios/novo', 'Etapa 1 de'); await r.at('/meus-anuncios/novo');
    await r.go('/empresa', 'não tem vínculo ativo'); await r.at('/dashboard');
    assert.ok(!(await r.text()).includes('Usar o Zhivago como'));
  },
  'duas abas em perfis diferentes e duas contas no mesmo navegador': async () => {
    const b = await browser('brokerA'); const one = await b.tab(), two = await b.tab();
    await one.go('/empresa', 'Visão geral'); await two.go('/dashboard', 'Olá, Beatriz');
    await one.go('/imoveis', 'Voltar ao CRM'); await two.go('/imoveis', 'Favoritos');
    assert.ok(!(await two.text()).includes('Voltar ao CRM'), 'cada aba mantém o próprio perfil');
    // Favoritos: visitante → conta da Ana (importa) → conta do Bruno (nada herdado).
    const shared = await browser(); const p = await shared.tab();
    await p.go(`/imovel/${seed.listings.ofB}`, 'Casa da Boreal'); await p.click('Salvar nos favoritos'); await delay(300);
    await shared.login(seed.tokens.ana);
    await p.go('/favoritos', 'Há 1 imóvel salvo neste navegador'); assert.ok(!(await p.text()).includes('Casa da Boreal')); await p.shot('12-favoritos-importar');
    await p.click('Adicionar à minha conta'); await p.see('1 imóvel adicionado'); await p.see('Casa da Boreal');
    assert.deepEqual((await call('ana', 'GET', '/users/me/favorites')).body.ids, [seed.listings.ofB]);
    await shared.login(seed.tokens.bruno); await p.go('/favoritos', 'Há 1 imóvel salvo neste navegador');
    assert.deepEqual((await call('bruno', 'GET', '/users/me/favorites')).body.ids, []);
    await p.click('Deixar como está'); await p.see('Seus próximos favoritos');
    assert.equal(await p.ev('JSON.parse(localStorage.getItem("zhivago_favorites")).length'), 1, 'lista antiga preservada');
  },
  'login, cadastro e recuperação de senha continuam funcionando': async () => {
    const login = async (who, next, text) => { const b = await browser(); const p = await b.tab(); await p.go(`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`, 'Que bom ter você de volta'); assert.ok((await p.text()).includes('Google')); await p.fill('#email', seed.emails[who]); await p.fill('#password', seed.password); await p.click('Entrar', 'document.querySelector("form")'); await p.see(text); return p; };
    await (await login('ana', '', 'Explorar')).at('/imoveis');
    await (await login('brokerA', '', 'Visão geral')).at('/empresa');
    await (await login('brokerA', '/minhas-reservas', 'reservas')).at('/minhas-reservas');
    // Destinos que redirecionam de novo: quem não tem vínculo anuncia no próprio nome; quem saiu da equipe volta ao painel.
    await (await login('ana', '/anuncios/novo', 'Etapa 1 de')).at('/meus-anuncios/novo');
    await (await login('ana', '/empresa', 'não tem vínculo ativo')).at('/dashboard');
    await (await login('brokerA', '/anuncios/novo', 'Etapa 1 de')).at('/anuncios/novo');
    // Mesmo destino por clique dentro do site.
    const link = await (await browser('ana')).tab(); await link.go('/para-imobiliarias', 'Anunciar'); await link.click('Anunciar'); await link.see('Etapa 1 de'); await link.at('/meus-anuncios/novo');
    const b = await browser(); const p = await b.tab();
    await p.go('/cadastro', 'Crie sua conta');
    for (const [id, value] of [['name', 'Pessoa Nova'], ['email', `nova.${seed.tag}@test.local`], ['password', 'Teste1234'], ['confirmPassword', 'Teste1234']]) await p.fill(`#${id}`, value);
    await p.click('Concordar e criar conta'); await until(async () => (await p.path()) !== '/cadastro', 'sair do cadastro');
    const f = await browser(); const q = await f.tab();
    await q.go('/esqueci-senha', 'senha'); await q.fill('input[type=email]', seed.emails.bruno); await q.click('Enviar', 'document.querySelector("form")');
    await until(async () => /enviamos|verifique|se houver|se existir|se o e-mail/i.test(await q.text()), 'confirmação do pedido de senha');
  },
  // Por último: remove o vínculo do assistente com a aba aberta no CRM.
  'perder o vínculo tira do CRM na hora, com explicação': async () => {
    const b = await browser('assistantA'); const p = await b.tab(), other = await b.tab();
    await p.go('/empresa', 'Visão geral'); await other.go('/empresa/contatos', 'Contatos'); await delay(1500);
    const r = await call('ownerA', 'DELETE', `/organizations/members/${seed.ids.assistantA}`); assert.ok(r.status < 300, JSON.stringify(r));
    for (const page of [p, other]) { await page.at('/dashboard'); await page.see('não tem vínculo ativo'); }
    await p.shot('13-vinculo-encerrado');
    assert.equal((await call('assistantA', 'GET', '/conversations?context=organization')).status, 403);
  },
  'CRM: todas as páginas abrem para cada papel, dentro dos limites': async () => {
    const pages = { '/empresa': 'Visão geral', '/empresa/precisa-de-mim': 'Pendências', '/empresa/mensagens': 'Conversas', '/empresa/contatos': 'Contatos', '/imobiliaria': 'Funil', '/empresa/fichas': 'Fichas', '/empresa/imoveis': 'Imóveis', '/empresa/reservas': 'Reservas', '/equipe': 'Equipe' };
    await Promise.all(['ownerA', 'adminA', 'managerA', 'brokerA2', 'assistantA'].map(async (who) => {
      const b = await browser(who); const p = await b.tab();
      for (const [path, text] of Object.entries(pages)) {
        await p.go(path, text); await p.at(path);
        assert.equal(await p.ev('!!document.querySelector("[data-workspace]")'), true, `${who} ${path}`);
        assert.ok(!/Não conseguimos|Não foi possível|não encontrada/i.test(await p.text()), `${who} ${path}: erro na tela`);
      }
      const canConfigure = ['ownerA', 'adminA'].includes(who);
      assert.equal(await p.ev('!!document.querySelector("#company-navigation a[href=\\"/configuracoes/imobiliaria\\"]")'), canConfigure, `${who}: configurações`);
      assert.equal(await p.ev('!!document.querySelector("#company-navigation a[href=\\"/anuncios/novo\\"]")'), canConfigure || who === 'brokerA2', `${who}: novo anúncio`);
    }));
  },
  'menus no celular': async () => {
    const b = await browser('ownerB'); // outra pessoa: a API limita 300 chamadas por minuto por conta
    const p = await b.tab(); await p.size(390, 844, true);
    await p.go('/dashboard', 'Olá, Otávio'); await p.ev('document.querySelector("header button[aria-expanded]:not([aria-label=Notificações])")?.click()'); await delay(400);
    assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth')); await p.shot('14-pessoal-celular');
    await p.go('/empresa', 'Visão geral'); await p.click('Abrir navegação'); await delay(300);
    await p.ev('document.querySelector("#company-navigation details").open = true'); await p.shot('15-profissional-celular');
    assert.ok(await p.ev('document.documentElement.scrollWidth <= innerWidth'));
  },
};
const LAST = 'perder o vínculo tira do CRM na hora, com explicação';
let failed = 0;
const run = async (name) => { const start = Date.now(); try { await scenarios[name](); console.log(`PASS ${name} (${Date.now() - start} ms)`); } catch (e) { failed++; console.error(`FAIL ${name}\n${e.stack}`); } };
try {
  const names = Object.keys(scenarios).filter((n) => n !== LAST && (!process.env.ONLY || n.includes(process.env.ONLY)));
  for (let i = 0; i < names.length; i += 3) await Promise.all(names.slice(i, i + 3).map(run));
  if (!process.env.ONLY || LAST.includes(process.env.ONLY)) await run(LAST);
} finally { ws.close(); edge.kill(); }
console.log(failed ? `${failed} cenário(s) com falha` : `TUDO OK. Capturas em ${out}`);
process.exitCode = failed ? 1 : 0;
