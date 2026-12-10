import test from "node:test";
import assert from "node:assert/strict";
import { buildEdit, formFromSeries, moveItem } from "../../src/lib/catalogEdit.js";
import { applyCuration, lockedIds } from "./curation.mjs";
import { mergeProducts } from "./merge.mjs";

const series = {
  id: "x",
  title: "X",
  type: "collection",
  coverUrl: "https://c/2.jpg",
  coverPriceCents: 3490,
  volumes: [
    { n: 2, title: "X #02", coverUrl: "https://c/2.jpg" },
    { n: 3, title: "X #03", coverUrl: "https://c/3.jpg" },
    { n: 5, title: "Especial", coverUrl: "" },
  ],
};

test("formulário: volumes ordenados e valor de capa em reais", () => {
  const f = formFromSeries(series);
  assert.deepEqual(f.volumes.map((v) => v.title), ["X #02", "X #03", "Especial"]);
  assert.equal(f.price, "34,9");
});

test("buildEdit: numeração pela posição, títulos padrão refeitos, nomes próprios mantidos", () => {
  const f = formFromSeries(series);
  f.volumes = moveItem(f.volumes, 2, 0); // Especial vira o volume 1
  const e = buildEdit(f);
  assert.deepEqual(e.list.map((v) => v.title), ["Especial", "X #02", "X #03"]);
  assert.equal(e.coverPriceCents, 3490);
  const g = formFromSeries(series);
  g.title = "Novo Nome";
  g.volumes.shift(); // some o antigo volume 2: o 3 vira 2
  assert.deepEqual(buildEdit(g).list.map((v) => v.title), ["Novo Nome #01", "Especial"]);
});

test("buildEdit: valida", () => {
  const f = formFromSeries(series);
  assert.throws(() => buildEdit({ ...f, title: " " }), /nome/);
  assert.throws(() => buildEdit({ ...f, volumes: [] }), /pelo menos um volume/);
  assert.throws(() => buildEdit({ ...f, price: "abc" }), /Valor/);
  assert.throws(() => buildEdit({ ...f, coverUrl: "", volumes: [{ key: 0, title: "a", coverUrl: "" }] }), /capa/);
  assert.equal(buildEdit({ ...f, coverUrl: "" }).coverUrl, "https://c/2.jpg"); // capa do volume 1
});

test("curadoria: edição completa renumera, e série removida some; a coleta não mexe nelas", () => {
  const edit = buildEdit({ ...formFromSeries(series), volumes: moveItem(formFromSeries(series).volumes, 1, 0) });
  const curation = { x: { replace: true, ...edit }, y: { removed: true } };
  const before = { x: series, y: { id: "y", title: "Y", type: "single", coverUrl: "https://c/y.jpg", coverPriceCents: null, volumes: [] } };
  const { series: after, applied } = applyCuration(before, curation);
  assert.deepEqual(after.x.volumes.map((v) => [v.n, v.title]), [[1, "X #01"], [2, "X #02"], [3, "Especial"]]);
  assert.equal(after.y, undefined);
  assert.deepEqual(applied.sort(), ["x", "y"]);
  assert.deepEqual([...lockedIds(curation)].sort(), ["x", "y"]);
  // A coleta não recoloca volumes nem a série removida.
  const products = [
    { title: "X Vol. 4", series: "X", volume: 4, coverUrl: "c4", priceCents: 1, sourceUrl: "u1" },
    { title: "Y", series: "Y", volume: null, coverUrl: "cy", priceCents: 1, sourceUrl: "u2" },
  ];
  const merged = mergeProducts(before, products, {}, { locked: lockedIds(curation) });
  assert.equal(merged.series.x.volumes.length, 3);
  assert.equal(merged.report.addedVolumes, 0);
});

test("curadoria: edição completa inválida é ignorada", () => {
  const { series: after, skipped } = applyCuration({ x: series }, { x: { replace: true, title: "", type: "collection", coverUrl: "https://c/a.jpg", list: [] } });
  assert.equal(after.x.title, "X");
  assert.equal(skipped.length, 1);
});
