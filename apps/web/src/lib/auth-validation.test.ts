import assert from "node:assert/strict";
import test from "node:test";
import { isValidEmail, maskTaxDocument } from "./auth-validation";
import { isValidTaxDocument } from "./tax-document";

test("máscara de CPF e CNPJ acompanha a digitação", () => {
  assert.equal(maskTaxDocument("529"), "529");
  assert.equal(maskTaxDocument("5299"), "529.9");
  assert.equal(maskTaxDocument("52998224725"), "529.982.247-25");
  assert.equal(maskTaxDocument("112223330001"), "11.222.333/0001");
  assert.equal(maskTaxDocument("11222333000181"), "11.222.333/0001-81");
  assert.equal(maskTaxDocument("11.222.333/0001-81"), "11.222.333/0001-81");
});

test("máscara aceita CNPJ alfanumérico e não muda a validade", () => {
  assert.equal(maskTaxDocument("12abc34501de35"), "12.ABC.345/01DE-35");
  for (const doc of ["52998224725", "11222333000181", "12ABC34501DE35"]) {
    assert.equal(isValidTaxDocument(maskTaxDocument(doc)), isValidTaxDocument(doc));
    assert.equal(isValidTaxDocument(doc), true);
  }
});

test("e-mail exige usuário e domínio", () => {
  for (const ok of ["a@b.co", " nome@email.com.br "]) assert.equal(isValidEmail(ok), true);
  for (const bad of ["", "nome", "nome@", "nome@email", "a b@c.com"]) assert.equal(isValidEmail(bad), false);
});
