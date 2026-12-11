import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORIES, categoryOf, getCategory, isCategoryId, isItemCategory } from "../../src/lib/categories.js";
import { progressLabel } from "../../src/lib/prices.js";
import { buildPublicProfile } from "../../src/lib/profile.js";

test("categorias: ids únicos, só mangá e HQ têm coleções, só mangá tem catálogo", () => {
  const ids = CATEGORIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(CATEGORIES.filter((c) => c.collections).map((c) => c.id), ["manga", "hq"]);
  assert.deepEqual(CATEGORIES.filter((c) => c.catalog).map((c) => c.id), ["manga"]);
  for (const id of ["livro", "cd", "vinil", "dvd", "vhs", "figure", "jogo", "tcg", "miniatura", "hq"]) assert.ok(isCategoryId(id), id);
});

test("documentos antigos (sem categoria) são mangás", () => {
  assert.equal(categoryOf({ title: "X" }), "manga");
  assert.equal(categoryOf({ category: "jogo" }), "jogo");
  assert.equal(categoryOf({ category: "inexistente" }), "manga");
  assert.equal(getCategory("nada").id, "manga");
});

test("item avulso nunca é 'Volume Único'", () => {
  const game = { category: "jogo", type: "single", volumes: [{ id: 1, owned: true }] };
  assert.ok(isItemCategory(game));
  assert.equal(progressLabel(game), "Na coleção");
  assert.equal(progressLabel({ ...game, volumes: [{ id: 1, owned: false }] }), "Ainda não tenho");
  assert.equal(progressLabel({ type: "single", volumes: [{ id: 1 }] }), "Volume Único"); // mangá continua igual
  assert.equal(progressLabel({ category: "hq", type: "collection", volumes: [{ owned: true }, {}] }), "1/2 volumes");
});

test("perfil público só mostra mangás", () => {
  const library = [
    { id: "a", title: "A", category: "manga", type: "single", coverUrl: "https://x/a.jpg", volumes: [{ id: 1, owned: true }] },
    { id: "jogo-b", title: "B", category: "jogo", type: "single", coverUrl: "https://x/b.jpg", volumes: [{ id: 1, owned: true }] },
  ];
  const settings = { username: "teste", visibility: "public", showcases: [{ id: "s", type: "stats", title: "", enabled: true, stats: { collections: true } }] };
  const profile = buildPublicProfile(settings, library, "uid1");
  assert.equal(profile.showcases[0].stats.collections, 1);
});
