import assert from 'node:assert/strict';
import test from 'node:test';
import { formatBrPhone, listingWhatsApp, waNumber } from './listing-whatsapp';

const url = 'https://zhivago.example/imovel/abc';
const text = (href: string) => decodeURIComponent(new URL(href).searchParams.get('text') ?? '');

test('anúncio de imobiliária usa o WhatsApp comercial da vitrine, com título e link', () => {
  const r = listingWhatsApp({ name: 'Casa no Caladinho', owner: null, organization: { name: 'Casas Nobres', whatsapp: '(31) 98888-7777' } }, url);
  assert.ok(r);
  assert.ok(r.href.startsWith('https://wa.me/5531988887777?'));
  assert.equal(text(r.href), `Olá, Casas Nobres! Tenho interesse no imóvel "Casa no Caladinho": ${url}`);
  assert.equal(r.display, '(31) 98888-7777');
});

test('imobiliária sem WhatsApp cadastrado: sem botão (não cai no telefone de outra pessoa)', () => {
  assert.equal(listingWhatsApp({ name: 'X', owner: { name: 'Fulano', phone: '31999990000' }, organization: { name: 'Imob', whatsapp: null } }, url), null);
});

test('pessoa física continua indo para o telefone do anunciante', () => {
  const r = listingWhatsApp({ name: 'Apto', owner: { name: 'Maria', phone: '31 3333-4444' }, organization: null }, null);
  assert.ok(r);
  assert.ok(r.href.startsWith('https://wa.me/553133334444?'));
  assert.equal(text(r.href), 'Olá, Maria! Tenho interesse no imóvel "Apto".');
});

test('número: acrescenta 55 só a números nacionais e recusa curtos', () => {
  assert.equal(waNumber('31988887777'), '5531988887777');
  assert.equal(waNumber('+55 31 98888-7777'), '5531988887777');
  assert.equal(waNumber('98888-7777'), null);
  assert.equal(formatBrPhone('553133334444'), '(31) 3333-4444');
});
