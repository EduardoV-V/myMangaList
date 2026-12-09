import test from "node:test";
import assert from "node:assert/strict";
import { applyCuration, mergeOverlay } from "./curation.mjs";
import { validateCatalog } from "./merge.mjs";
import { buildSuggestion, describeOverlay, makeOverlay, suggestionTarget } from "../../src/lib/suggestion.js";

const series = () => ({
  "one-piece": {
    id: "one-piece", title: "One Piece", type: "collection", coverUrl: "https://c/1.jpg", coverPriceCents: 3000,
    volumes: [{ n: 1, title: "One Piece #01", coverUrl: "https://c/1.jpg" }, { n: 2, title: "One Piece #02", coverUrl: "https://c/2.jpg" }],
  },
  "look-back": { id: "look-back", title: "Look Back", type: "single", coverUrl: "https://c/lb.jpg", coverPriceCents: 4390, volumes: [] },
});

test("edição x nova: coleção do catálogo é correção, a criada à mão é nova", () => {
  assert.deepEqual(suggestionTarget({ catalogId: "one-piece", title: "One Piece" }), { kind: "edit", targetId: "one-piece" });
  assert.deepEqual(suggestionTarget({ title: "Minha Série Rara!" }), { kind: "new", targetId: "minha-serie-rara" });
});

test("buildSuggestion não leva volumes possuídos nem valor pago e valida a capa", () => {
  const s = buildSuggestion({ catalogId: "one-piece", title: " One  Piece ", coverUrl: "https://c/1.jpg", type: "collection", coverPrice: 30,
    volumes: [{ id: 1, title: "A", coverUrl: "https://c/1.jpg", owned: true, pricePaid: 25 }, { id: -3, title: "x", coverUrl: "" }] });
  assert.equal(s.title, "One Piece");
  assert.deepEqual(s.volumes, [{ n: 1, title: "A", coverUrl: "https://c/1.jpg" }]);
  assert.equal(JSON.stringify(s).includes("pricePaid"), false);
  assert.throws(() => buildSuggestion({ title: "X", coverUrl: "javascript:alert(1)", type: "single" }), /capa/);
});

test("makeOverlay: correção leva só o que mudou; sem mudança dá null", () => {
  const cur = series()["one-piece"];
  const same = { title: "One Piece", type: "collection", coverUrl: cur.coverUrl, coverPrice: 30, volumes: [{ n: 1, title: "One Piece #01", coverUrl: "https://c/1.jpg" }] };
  assert.equal(makeOverlay(cur, same), null);
  const ov = makeOverlay(cur, { ...same, coverUrl: "https://c/novo.jpg", volumes: [{ n: 2, title: "One Piece #02", coverUrl: "https://c/2b.jpg" }, { n: 3, title: "", coverUrl: "" }] });
  assert.deepEqual(ov, { coverUrl: "https://c/novo.jpg", volumes: { 2: { coverUrl: "https://c/2b.jpg" }, 3: { title: "One Piece #03" } } });
  assert.deepEqual(describeOverlay(cur, ov), ["Capa da coleção alterada", "Volumes novos: 3", "Volumes alterados: 2"]);
});

test("applyCuration: edita, acrescenta volume, cria série nova e não remove nada", () => {
  const base = series();
  const curation = {
    "one-piece": { coverUrl: "https://c/novo.jpg", volumes: { 2: { coverUrl: "https://c/2b.jpg" }, 3: { title: "One Piece #03", coverUrl: "https://c/3.jpg" } } },
    "serie-nova": { title: "Série Nova", type: "collection", coverUrl: "https://c/n1.jpg", coverPriceCents: 3990, volumes: { 1: { title: "Série Nova #01", coverUrl: "https://c/n1.jpg" } } },
    "sumiu": { coverUrl: "https://c/x.jpg" },
  };
  const { series: out, applied, skipped } = applyCuration(base, curation);
  assert.equal(out["one-piece"].coverUrl, "https://c/novo.jpg"); // capa definida pela curadoria vence a regra do volume 1
  assert.deepEqual(out["one-piece"].volumes.map((v) => v.n), [1, 2, 3]);
  assert.equal(out["one-piece"].volumes[1].coverUrl, "https://c/2b.jpg");
  assert.equal(out["serie-nova"].volumes.length, 1);
  assert.equal(base["one-piece"].volumes.length, 2); // entrada não alterada
  assert.deepEqual(applied.sort(), ["one-piece", "serie-nova"]);
  assert.equal(skipped.length, 1);
  assert.deepEqual(validateCatalog(out), []);
});

test("applyCuration: capa do volume 1 corrigida vira a capa da coleção; volume único vira coleção; URL inválida é ignorada", () => {
  const { series: out } = applyCuration(series(), {
    "one-piece": { volumes: { 1: { coverUrl: "https://c/1b.jpg" } } },
    "look-back": { type: "collection", volumes: { 2: { title: "Look Back #02", coverUrl: "javascript:alert(1)" } } },
  });
  assert.equal(out["one-piece"].coverUrl, "https://c/1b.jpg");
  assert.equal(out["look-back"].type, "collection");
  assert.deepEqual(out["look-back"].volumes.map((v) => v.n), [1, 2]);
  assert.equal(out["look-back"].volumes[1].coverUrl, "");
});

test("mergeOverlay junta aprovações sucessivas da mesma série", () => {
  const c = {};
  mergeOverlay(c, "x", { title: "A", volumes: { 1: { title: "t" } } });
  mergeOverlay(c, "x", { coverUrl: "https://c/a.jpg", volumes: { 1: { coverUrl: "https://c/1.jpg" }, 2: { title: "u" } } });
  assert.deepEqual(c.x, { title: "A", coverUrl: "https://c/a.jpg", volumes: { 1: { title: "t", coverUrl: "https://c/1.jpg" }, 2: { title: "u" } } });
});
