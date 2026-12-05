import assert from "node:assert/strict";
import test from "node:test";
import { advertiserName, isAgencyListing, searchText } from "./advertiser";

test("imobiliária: organização vinculada ou conta do tipo imobiliária sem organização", () => {
  assert.equal(isAgencyListing({ organizationId: "org-1", organization: { name: "Imob" } }), true);
  assert.equal(isAgencyListing({ organizationId: null, owner: { accountType: "AGENCY", companyName: "Casa & Cia", name: "Ana" } }), true);
  assert.equal(isAgencyListing({ organizationId: null, owner: { accountType: "INDIVIDUAL", name: "Ana" } }), false);
  assert.equal(advertiserName({ organizationId: null, owner: { accountType: "AGENCY", companyName: "Casa & Cia", name: "Ana" } }), "Casa & Cia");
  assert.equal(advertiserName({ organizationId: null, owner: { accountType: "INDIVIDUAL", name: "Ana" } }), "Direto com o proprietário");
});

test("busca ignora acentos e maiúsculas", () => {
  assert.equal(searchText("  São Paulo "), "sao paulo");
  assert.ok(searchText("Timóteo — Centro").includes(searchText("timoteo")));
  assert.equal(searchText(null), "");
});
