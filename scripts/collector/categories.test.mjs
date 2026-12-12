import test from "node:test";
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { applyCuration, catalogDir, curationPath, loadCatalog, saveCatalog } from "./curation.mjs";
import { buildSuggestion, suggestionTarget } from "../../src/lib/suggestion.js";
import assert from "node:assert/strict";
import { CATEGORIES, newItemId, categoryOf, getCategory, isCategoryId, isItemCategory } from "../../src/lib/categories.js";
import { progressLabel } from "../../src/lib/prices.js";
import { buildPublicProfile } from "../../src/lib/profile.js";

test("categorias: ids únicos, só mangá e HQ têm coleções, todas têm catálogo", () => {
  const ids = CATEGORIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(CATEGORIES.filter((c) => c.collections).map((c) => c.id), ["manga", "hq"]);
  assert.ok(CATEGORIES.every((c) => c.catalog));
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

test("ids: mangá mantém o slug; outras categorias ganham sufixo único (mesmo título, versões diferentes)", () => {
  assert.equal(newItemId("manga", "Naruto", "naruto"), "naruto");
  const a = newItemId("jogo", "Zelda OoT (Switch)", "zelda-oot-switch");
  const b = newItemId("jogo", "Zelda OoT (Switch)", "zelda-oot-switch");
  assert.match(a, /^jogo-zelda-oot-switch-[0-9a-f]{8}$/);
  assert.notEqual(a, b);
});

test("sugestão de item novo usa o id da biblioteca e carrega a categoria", () => {
  assert.deepEqual(suggestionTarget({ category: "jogo", libraryId: "jogo-x-1234abcd", title: "X" }), { kind: "new", targetId: "jogo-x-1234abcd" });
  assert.deepEqual(suggestionTarget({ category: "jogo", catalogId: "jogo-y-1", title: "Y" }), { kind: "edit", targetId: "jogo-y-1" });
  const s = buildSuggestion({ category: "jogo", libraryId: "jogo-x-1234abcd", title: "X", coverUrl: "https://c/x.jpg", type: "collection", volumes: [{ title: "v" }] }, "");
  assert.equal(s.category, "jogo");
  assert.equal(s.type, "single");
  assert.deepEqual(s.volumes, []);
});

test("curadoria por categoria: arquivos próprios e catálogo que ainda não existe", () => {
  assert.equal(curationPath("manga"), "data/curation.json");
  assert.equal(curationPath("jogo"), "data/curation-jogo.json");
  const dir = `${mkdtempSync(`${tmpdir()}/cat-`)}/public/catalog/jogo`;
  assert.deepEqual(loadCatalog(dir), {});
  const { series } = applyCuration({}, { "jogo-x-1": { replace: true, title: "X", type: "single", coverUrl: "https://c/x.jpg", list: [] } });
  assert.equal(saveCatalog({}, series, dir), 1);
  assert.ok(existsSync(`${dir}/index.json`));
  assert.equal(loadCatalog(dir)["jogo-x-1"].title, "X");
  assert.equal(catalogDir("jogo"), "public/catalog/jogo");
});

test("coleções gerais: ids g1..g5, com volumes, sem catálogo e nome vindo do usuário", async () => {
  const c = await import("../../src/lib/categories.js");
  assert.deepEqual(c.GENERAL_IDS, ["g1", "g2", "g3", "g4", "g5"]);
  assert.equal(c.isCategoryId("g3"), true);
  assert.equal(c.isCategoryId("g6"), false);
  assert.equal(c.isCatalogCategory("g3"), false);
  assert.equal(c.categoryOf({ category: "g2" }), "g2");
  assert.equal(c.isItemCategory({ category: "g2" }), false); // item pode ter volumes
  assert.equal(c.getCategory("g1").label, "Coleção"); // antes de carregar
  c.setGenerals([{ id: "g1", title: "Pôsteres" }]);
  assert.equal(c.getCategory("g1").label, "Pôsteres");
  assert.equal(c.getCategory("g1").catalog, false);
  assert.deepEqual(c.generalCategories().map((g) => g.id), ["g1"]);
  assert.match(c.newItemId("g1", "Chainsaw Man", "chainsaw-man"), /^g1-chainsaw-man-[0-9a-f]{8}$/);
  c.setGenerals([]);
});
