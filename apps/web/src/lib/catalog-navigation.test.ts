import assert from "node:assert/strict";
import test from "node:test";
import { catalogReturn, isShowcaseReturn, listingHref } from "./catalog-navigation";

test("the listing carries the search, sort, page and original card through navigation", () => {
  const from = "/imoveis?q=Tim%C3%B3teo&categoria=venda&precoMax=500000&ordem=price_asc&pagina=2#imovel-casa";
  const link = new URL(listingHref("casa", from), "https://example.test");
  assert.equal(catalogReturn(link.searchParams.get("retorno")), from);
  assert.equal(catalogReturn(undefined), "/imoveis");
  assert.equal(catalogReturn("//example.test/outside"), "/imoveis");
  assert.equal(catalogReturn("/empresa"), "/imoveis");
  assert.equal(catalogReturn("/imoveis?openChat=true#recente-123"), "/imoveis#recente-123");
});

test("a vitrine da imobiliária também é um destino de volta, com filtros e âncora", () => {
  const from = "/i/santa-rosa?categoria=aluguel&quartos=2#imovel-abc";
  const link = new URL(listingHref("abc", from), "https://example.test");
  assert.equal(catalogReturn(link.searchParams.get("retorno")), from);
  assert.equal(catalogReturn("/imobiliaria/2506d260-eabc-458e-8e47-efa1192a48e5#destaques"), "/imobiliaria/2506d260-eabc-458e-8e47-efa1192a48e5#destaques");
  assert.equal(catalogReturn("/i/Santa Rosa"), "/imoveis", "endereço fora do formato");
  assert.equal(catalogReturn("/i/santa-rosa/../../empresa"), "/imoveis");
  assert.equal(catalogReturn("/i/santa-rosa?imobiliaria=outra&responsavel=x"), "/i/santa-rosa", "parâmetros estranhos são descartados");
  assert.equal(isShowcaseReturn("/i/santa-rosa"), true);
  assert.equal(isShowcaseReturn("/imoveis?q=x"), false);
});
