// Confere o contrato do site (src/lib/contract.json) com o da API publicada (GET /contract).
// Rodar: npm run check:contract -- [url da API]   (padrão: NEXT_PUBLIC_API_URL ou http://localhost:3333)
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const api = (process.argv[2] || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333').replace(/\/$/, '');
const local = JSON.parse(await readFile(new URL('../src/lib/contract.json', import.meta.url), 'utf8'));
const res = await fetch(`${api}/contract`);
assert.equal(res.status, 200, `${api}/contract respondeu ${res.status}`);
const remote = await res.json();

assert.equal(remote.version, local.version, `versão: site ${local.version}, API ${remote.version}`);
assert.equal(res.headers.get('x-zhivago-contract'), String(remote.version));
const pick = ({ operationType, search, label, priceUnit, bookable }) => ({ operationType, search, label, priceUnit, bookable });
assert.deepEqual(remote.modalities.map(pick), local.modalities.map(pick), 'modalidades divergentes');
assert.equal(remote.price.requiresModality, local.price.requiresModality);
for (const key of Object.keys(local.stay)) assert.equal(remote.stay[key], local.stay[key], `stay.${key}`);
for (const key of Object.keys(local.session)) assert.equal(remote.session[key], local.session[key], `session.${key}`);
for (const [shape, fields] of Object.entries(local.uses)) {
  const missing = fields.filter((f) => !remote.shapes[shape]?.includes(f));
  assert.deepEqual(missing, [], `o site usa campos fora do contrato em ${shape}`);
}
console.log(`contrato ok: site e API na versão ${remote.version} (${api})`);
