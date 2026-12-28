import assert from "node:assert/strict";
import test from "node:test";
import { importIsHandled, markImportHandled, pendingImport, readBrowserFavorites, writeBrowserFavorites } from "./favorites";

const store = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } });

test("a lista do navegador só é oferecida, nunca somada sozinha", () => {
  assert.deepEqual(pendingImport(["a", "b", "a"], ["b"], false), ["a"]);
  assert.deepEqual(pendingImport(["a"], null, false), []);
  assert.deepEqual(pendingImport(["a"], [], true), []);
});

test("a resposta à oferta vale por conta e não apaga a lista antiga", () => {
  writeBrowserFavorites(["a", "b"]);
  markImportHandled("ana");
  assert.equal(importIsHandled("ana"), true);
  assert.equal(importIsHandled("bruno"), false);
  assert.deepEqual(readBrowserFavorites(), ["a", "b"]);
  store.set("zhivago_favorites", "{quebrado");
  assert.deepEqual(readBrowserFavorites(), []);
});
