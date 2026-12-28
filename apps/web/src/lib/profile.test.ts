import assert from "node:assert/strict";
import test from "node:test";
import { activeProfile, profileOfPath } from "./profile";

test("o endereço decide o perfil", () => {
  for (const path of ["/empresa", "/empresa/mensagens", "/imobiliaria", "/imobiliaria/leads/1", "/equipe", "/anuncios/novo", "/configuracoes/imobiliaria"]) assert.equal(profileOfPath(path, true), "organization", path);
  for (const path of ["/dashboard", "/minhas-reservas", "/favoritos", "/meus-anuncios/novo", "/imoveis-comprados", "/inbox/1"]) assert.equal(profileOfPath(path, true), "personal", path);
  // Perfil público (/imobiliaria/:id), busca, imóvel e configurações da conta são neutros.
  for (const path of ["/imobiliaria/abc", "/imoveis", "/imovel/1", "/configuracoes", "/empresarial"]) assert.equal(profileOfPath(path, true), null, path);
  assert.equal(profileOfPath("/equipe", false), null);
});

test("página neutra segue a aba, mas nunca sem vínculo", () => {
  assert.equal(activeProfile("/imovel/1", false, "organization", true), "organization");
  assert.equal(activeProfile("/imovel/1", false, "personal", true), "personal");
  assert.equal(activeProfile("/imovel/1", false, "organization", false), "personal");
  assert.equal(activeProfile("/minhas-reservas", false, "organization", true), "personal");
});
