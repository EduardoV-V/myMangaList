import test from "node:test";
import assert from "node:assert/strict";
import { groupKey, groupUrls, looksLikeSeries } from "./plan.mjs";
import { buildIndex, cleanTitle, mergeProducts } from "./merge.mjs";

test("groupKey agrupa volumes da mesma série", () => {
  const k = (path) => groupKey(`https://panini.com.br/${path}`);
  assert.equal(k("chainsaw-man-vol-1-achai001r7"), "chainsaw-man");
  assert.equal(k("chainsaw-man-vol-24"), "chainsaw-man");
  assert.equal(k("avante-vingadores-2022-vol-13-31"), "avante-vingadores-2022");
  assert.equal(k("nao-mexa-comigo-nagatoro-03"), "nao-mexa-comigo-nagatoro");
  assert.equal(k("tex-el-muerto"), "tex-el-muerto");
  assert.equal(k("one-piece-vol-45-amaop045r"), "one-piece");
  assert.equal(groupKey("https://panini.com.br/planet-manga/naruto"), null);
  assert.equal(groupKey("https://panini.com.br/"), null);
  const g = groupUrls(["https://panini.com.br/chainsaw-man-vol-1-achai001r7", "https://panini.com.br/chainsaw-man-vol-24", "https://panini.com.br/marvel/outros"]);
  assert.deepEqual([...g.keys()], ["chainsaw-man"]);
  assert.equal(g.get("chainsaw-man").length, 2);
});

test("cleanTitle corrige caixa quebrada e preserva títulos corretos", () => {
  assert.equal(cleanTitle("cHaInSaW_mAn"), "Chainsaw Man");
  assert.equal(cleanTitle("chainsaw man"), "Chainsaw Man");
  assert.equal(cleanTitle("GTO"), "GTO");
  assert.equal(cleanTitle("K-ON!"), "K-ON!");
  assert.equal(cleanTitle("JoJo's Bizarre Adventure"), "JoJo's Bizarre Adventure");
  assert.equal(cleanTitle("Blue Lock"), "Blue Lock");
});

const prod = (series, volume, priceCents, extra = {}) => ({
  title: `${series} Vol. ${volume}`, series, volume, priceCents, coverUrl: `https://c/${series}${volume}.jpg`, sourceUrl: `https://s/${series}-${volume}`, ...extra,
});

test("mergeProducts: só acrescenta, atualiza preço, respeita alias e ignora box/kit", () => {
  const current = {
    "chainsaw-man": {
      id: "chainsaw-man", title: "Chainsaw Man", type: "collection", coverUrl: "x", coverPriceCents: 4590,
      volumes: [{ n: "1", title: "Chainsaw Man #01", coverUrl: "own1" }, { n: 2, title: "Chainsaw Man #02", coverUrl: "own2" }],
    },
    evangelion: { id: "evangelion", title: "Evangelion", type: "collection", coverUrl: "e", coverPriceCents: 8000, volumes: [] },
    "dragon-ball": { id: "dragon-ball", title: "Dragon Ball", type: "collection", coverUrl: "d", coverPriceCents: null, volumes: [] },
  };
  const products = [
    prod("Chainsaw Man", 1, 4690), prod("Chainsaw Man", 2, 4690), prod("Chainsaw Man", 3, 4690),
    prod("Neon Genesis Evangelion Collector's Edition", 1, 8490),
    prod("Dragon Ball Super", 1, 3000),
    prod("Radiant", 2, 3500), prod("Radiant", 1, 3290),
    { title: "Box Chainsaw Man Vols. 1 ao 11", series: "Box Chainsaw Man Vols. 1 ao 11", volume: null, priceCents: 90000 },
    { title: "Adeus, Eri", series: "Adeus, Eri", volume: null, priceCents: 5990, coverUrl: "https://c/eri.jpg" },
  ];
  const { series, report } = mergeProducts(current, products, { "neon-genesis-evangelion-collector-s-edition": "evangelion" });

  // existentes intactos (inclusive capa própria dos volumes 1 e 2), só o vol. 3 entra
  assert.deepEqual(series["chainsaw-man"].volumes.map((v) => [v.n, v.coverUrl]), [["1", "own1"], [2, "own2"], [3, "https://c/Chainsaw Man3.jpg"]]);
  assert.equal(series["chainsaw-man"].volumes[2].title, "Chainsaw Man #03");
  assert.equal(series["chainsaw-man"].coverPriceCents, 4690);
  assert.deepEqual(report.priceChanges, [{ id: "chainsaw-man", from: 4590, to: 4690 }, { id: "evangelion", from: 8000, to: 8490 }]);
  assert.equal(series.evangelion.volumes[0].n, 1); // alias evitou "neon-genesis-..." duplicado
  assert.equal(series["neon-genesis-evangelion-collector-s-edition"], undefined);
  assert.equal(series.radiant.type, "collection");
  assert.equal(series.radiant.coverUrl, "https://c/Radiant1.jpg"); // capa da série = volume 1
  assert.equal(series.radiant.coverPriceCents, 3500); // preço do volume mais recente
  assert.equal(series["adeus-eri"].type, "single");
  assert.equal(series["box-chainsaw-man-vols-1-ao-11"], undefined);
  assert.deepEqual(report.possibleDuplicates, [["dragon-ball-super", "dragon-ball"]]);
  assert.equal(report.addedVolumes, 5); // chainsaw 1 + evangelion 1 + dragon-ball-super 1 + radiant 2
});

test("mergeProducts é idempotente e buildIndex ordena", () => {
  const products = [prod("Blue Lock", 1, 3000), prod("A Série", 1, 2000)];
  const first = mergeProducts({}, products).series;
  const second = mergeProducts(first, products);
  assert.deepEqual(second.series, first);
  assert.equal(second.report.addedVolumes, 0);
  assert.deepEqual(buildIndex(first).map((s) => s.id), ["a-serie", "blue-lock"]);
});

test("looksLikeSeries separa séries de páginas institucionais", () => {
  const u = (path) => [`https://panini.com.br/${path}`];
  assert.equal(looksLikeSeries("chainsaw-man", u("chainsaw-man-vol-1-achai001r7")), true);
  assert.equal(looksLikeSeries("nagatoro", u("nagatoro-03")), true);
  assert.equal(looksLikeSeries("black-friday-panini", u("black-friday-panini")), false);
  assert.equal(looksLikeSeries("x", [...u("x-vol-1"), ...u("x-vol-2")]), true);
});

test("paniniListing lê produtos e total da página de categoria", async () => {
  const { paniniListing } = await import("./listing.mjs");
  const html = `<p class="toolbar-amount" id="toolbar-amount"> Produtos <span class="toolbar-number">1</span>-<span class="toolbar-number">12</span> de <span class="toolbar-number">43</span> </p>
    <a href="https://panini.com.br/naruto-gold-vol-2-amaxr002r9" class="product photo product-item-photo" tabindex="-1">
    <a href="https://panini.com.br/naruto-gold-vol-2-amaxr002r9" class="product-item-link">x</a>
    <a href="https://panini.com.br/naruto-gold-vol-20-amaxr020r5" class="product photo product-item-photo" tabindex="-1">`;
  assert.deepEqual(paniniListing(html), {
    urls: ["https://panini.com.br/naruto-gold-vol-2-amaxr002r9", "https://panini.com.br/naruto-gold-vol-20-amaxr020r5"],
    total: 43,
  });
  assert.deepEqual(paniniListing("<html></html>"), { urls: [], total: 0 });
});
