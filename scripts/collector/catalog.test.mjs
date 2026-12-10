import test from "node:test";
import assert from "node:assert/strict";
import { groupKey, groupUrls, isNewpopProduct, looksLikeSeries } from "./plan.mjs";
import { companhiaListing } from "./listing.mjs";
import { buildIndex, cleanTitle, formatIndex, mergeProducts, validateCatalog } from "./merge.mjs";
import { parseVolumeTitle } from "./normalize.mjs";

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
  // nome parecido com série existente: fica em espera, não entra sozinho
  assert.equal(series["dragon-ball-super"], undefined);
  assert.deepEqual(report.review, [{ id: "dragon-ball-super", title: "Dragon Ball Super", similarTo: ["dragon-ball"], volumes: 1 }]);
  assert.equal(report.addedVolumes, 4); // chainsaw 1 + evangelion 1 + radiant 2
  // capa da coleção = volume 1 (também nas séries que já existiam)
  assert.equal(series["chainsaw-man"].coverUrl, "own1");
  assert.equal(series.evangelion.coverUrl, "https://c/Neon Genesis Evangelion Collector's Edition1.jpg");
  assert.deepEqual(report.coverFixes.sort(), ["chainsaw-man", "evangelion"]);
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

test("série parecida confirmada em series-separate entra normalmente", () => {
  const current = { "dragon-ball": { id: "dragon-ball", title: "Dragon Ball", type: "collection", coverUrl: "d", coverPriceCents: null, volumes: [] } };
  const { series, report } = mergeProducts(current, [prod("Dragon Ball Super", 2, 3000)], {}, { separate: new Set(["dragon-ball-super"]) });
  assert.equal(series["dragon-ball-super"].volumes.length, 1);
  assert.deepEqual(report.review, []);
});

test("sem o volume 1: capa provisória do menor volume e aviso; ao chegar o volume 1 a capa corrige", () => {
  const first = mergeProducts({}, [prod("Blue Lock", 25, 4590), prod("Blue Lock", 26, 4590)]);
  assert.equal(first.series["blue-lock"].coverUrl, "https://c/Blue Lock25.jpg");
  assert.deepEqual(first.report.noVolume1, ["blue-lock"]);
  const second = mergeProducts(first.series, [prod("Blue Lock", 1, 3990)]);
  assert.equal(second.series["blue-lock"].coverUrl, "https://c/Blue Lock1.jpg");
  assert.deepEqual(second.report.coverFixes, ["blue-lock"]);
});

test("JoJo: volume entre parênteses entra na parte certa, não vira série avulsa", () => {
  const titles = [
    "Jojo´s Bizarre Adventure 44 (Parte 6: Stone Ocean Vol. 05)",
    "Jojo´s Bizarre Adventure 46 (Parte 6: Stone Ocean Vol. 07)",
  ];
  assert.deepEqual(parseVolumeTitle(titles[1]), { series: "Jojo's Bizarre Adventure Parte 6: Stone Ocean", volume: 7 });
  const current = {
    "jojo-s-bizarre-adventure-parte-6": {
      id: "jojo-s-bizarre-adventure-parte-6", title: "Jojo's Bizarre Adventure Parte 6", type: "collection", coverUrl: "c", coverPriceCents: 4490,
      volumes: [1, 2, 3, 4, 6].map((n) => ({ n, title: `x #${n}`, coverUrl: `v${n}` })),
    },
  };
  const products = titles.map((title) => ({ title, ...parseVolumeTitle(title), priceCents: 4490, coverUrl: "new", sourceUrl: title }));
  const { series, report } = mergeProducts(current, products, { "jojo-s-bizarre-adventure-parte-6-stone-ocean": "jojo-s-bizarre-adventure-parte-6" });
  assert.deepEqual(series["jojo-s-bizarre-adventure-parte-6"].volumes.map((v) => v.n), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(Object.keys(series).length, 1);
  assert.equal(series["jojo-s-bizarre-adventure-parte-6"].coverUrl, "v1");
  // sem o alias, ficariam em espera (e não criariam séries avulsas)
  const without = mergeProducts(current, products);
  assert.equal(Object.keys(without.series).length, 1);
  assert.equal(without.report.review.length, 1);
});

test("validateCatalog e formatIndex", () => {
  assert.deepEqual(validateCatalog({ a: { id: "a", title: "A", type: "collection", volumes: [{ n: 1 }, { n: "1" }] } }), ["a: volumes repetidos"]);
  assert.deepEqual(validateCatalog({ a: { id: "b", title: "A", type: "single", volumes: [] } }), ["a: id interno diferente (b)"]);
  const text = formatIndex([{ id: "a" }, { id: "b" }]);
  assert.equal(text, '[\n{"id":"a"},\n{"id":"b"}\n]\n');
  assert.deepEqual(JSON.parse(text), [{ id: "a" }, { id: "b" }]);
});

test("parseVolumeTitle: separador, subtítulo e variantes", () => {
  const p = parseVolumeTitle;
  assert.deepEqual(p("Aoharaido: A Primavera De Nossas Vidas - 1"), { series: "Aoharaido: A Primavera De Nossas Vidas", volume: 1 });
  assert.deepEqual(p("Aoharaido:  A Primavera De Nossas Vidas -13"), { series: "Aoharaido: A Primavera De Nossas Vidas", volume: 13 });
  assert.deepEqual(p("Yotsuba&! - 03"), { series: "Yotsuba&!", volume: 3 });
  assert.deepEqual(p("Minecraft - Viagem Ao Fim Do Mundo - 12"), { series: "Minecraft - Viagem Ao Fim Do Mundo", volume: 12 });
  assert.deepEqual(p("Mushoku Tensei: Uma Segunda Chance Vol. 3 - Aventureiro"), { series: "Mushoku Tensei: Uma Segunda Chance", volume: 3 });
  assert.deepEqual(p("Dragon Ball Vol. 34 - Edição Definitiva (Capa Dura)"), { series: "Dragon Ball Edição Definitiva", volume: 34 });
  assert.deepEqual(p("Dragon Ball Gaiden 01 - Aquela Vez Que Reencarnei Como Yamcha"), { series: "Dragon Ball Gaiden", volume: 1 });
  assert.deepEqual(p("Horimiya Vol. 17 - Edição Especial"), { series: "Horimiya", volume: 17, variant: true });
  assert.deepEqual(p("Ichi, O Bruxo 01 (Capa Variante)"), { series: "Ichi, O Bruxo", volume: 1, variant: true });
  assert.equal(p("Adeus, Eri").volume, null);
  assert.equal(p("X 18.5").volume, null);
});

test("merge: volumes com ' - NN' viram uma coleção; a variante não substitui o volume comum; kits são ignorados", () => {
  const prod = (title, url) => ({ title, sourceUrl: url, coverUrl: `c-${url}`, priceCents: 1000, ...parseVolumeTitle(title) });
  const { series, report } = mergeProducts({}, [
    prod("Aoharaido: A Primavera De Nossas Vidas - 1", "a1"),
    prod("Aoharaido: A Primavera De Nossas Vidas - 2", "a2"),
    prod("Horimiya Vol. 17 - Edição Especial", "h17e"),
    prod("Horimiya Vol. 17", "h17"),
    prod("Horimiya Vol. 1", "h1"),
    prod("Acompanhe aqui! - KIT ONE PIECE - edição 13 a 17", "k"),
  ], {});
  assert.equal(Object.keys(series).length, 2);
  assert.equal(series["aoharaido-a-primavera-de-nossas-vidas"].volumes.length, 2);
  assert.equal(series.horimiya.volumes.find((v) => v.n === 17).coverUrl, "c-h17");
  assert.equal(report.skipped.length, 1);
});

test("merge: só o volume 01 é volume único; ganha outros volumes e vira coleção; sem número + 02 vira volume 1", () => {
  const prod = (title, url) => ({ title, sourceUrl: url, coverUrl: `c-${url}`, priceCents: 1000, ...parseVolumeTitle(title) });
  const first = mergeProducts({}, [prod("Look Back 01", "l1"), prod("Demon Slayer Artbook: Animê", "d0"), prod("Demon Slayer Artbook: Animê 02", "d2")], {});
  assert.equal(first.series["look-back"].type, "single");
  assert.equal(first.series["look-back"].coverUrl, "c-l1");
  const art = first.series["demon-slayer-artbook-anime"];
  assert.deepEqual(art.volumes.map((v) => v.n), [1, 2]);
  assert.equal(art.coverUrl, "c-d0");
  const next = mergeProducts(first.series, [prod("Look Back 01", "l1"), prod("Look Back 02", "l2")], {});
  assert.equal(next.series["look-back"].type, "collection");
  assert.deepEqual(next.series["look-back"].volumes.map((v) => v.n), [1, 2]);
  assert.equal(next.series["look-back"].volumes[0].coverUrl, "c-l1");
  assert.deepEqual(next.report.upgraded, ["look-back"]);
  assert.deepEqual(validateCatalog(next.series), []);
});

test("parseVolumeTitle: 'Livro N' (light novels) e variantes da NewPOP", () => {
  const p = parseVolumeTitle;
  assert.deepEqual(p("Re:Zero - Livro 14"), { series: "Re:Zero", volume: 14 });
  assert.deepEqual(p("Mo Dao Zu Shi: O Fundador da Cultivação Demoníaca - Livro 4 - Com Itens Exclusivos"), { series: "Mo Dao Zu Shi: O Fundador da Cultivação Demoníaca", volume: 4, variant: true });
  assert.deepEqual(p("O Cara Que Estou a Fim Não é um Cara - Volume 1 (Sobrecapa Variante)"), { series: "O Cara Que Estou a Fim Não é um Cara", volume: 1, variant: true });
  assert.deepEqual(p("Navillera - Volume 2 - Full Color"), { series: "Navillera", volume: 2 });
  assert.deepEqual(p("Scott Pilgrim contra o mundo, vol.2"), { series: "Scott Pilgrim contra o mundo", volume: 2 });
});

test("NewPOP: só livros e mangás entram; brindes, endereços antigos e quebrados não", () => {
  const ok = (slug) => isNewpopProduct(`https://www.lojanewpop.com.br/${slug}`);
  assert.equal(ok("gto-volume-19"), true);
  assert.equal(ok("en36jsmgj-/o-cara-que-estou-a-fim-nao-e-um-cara-volume-3"), true);
  for (const bad of ["copo-oficial-newpop", "9hztrsb01-copo-oficial-a-voz-do-silencio-koe-no-katachi", "moletom-newpop", "bone-preto", "bolsa-boys-love-rosa", "decora-popchan-estrelas", "None----", "produto/no6-ed-01.html"]) {
    assert.equal(ok(bad), false, bad);
  }
  assert.equal(isNewpopProduct("https://outra.com/gto-volume-19"), false);
});

test("Companhia das Letras: a listagem (JSON da página) vira produtos com preço de capa e capa limpa", () => {
  const node = {
    name: "Neon Genesis Evangelion: Collector's Edition - Vol. 01", slug: "9786555943412-neon-genesis-evangelion-collector-s-edition-vol--01-9353", gtin: "9786555943412",
    brand: { name: "Quadrinhos na Cia" }, image: [{ url: "https://ciadasletras.vtexassets.com/arquivos/ids/1/capa.jpg?v=639192109393900000" }],
    isVariantOf: { name: "Neon Genesis Evangelion: Collector&#39;s Edition - Vol. 01" },
    offers: { lowPrice: 79.9, offers: [{ listPrice: 99.9, price: 79.9 }] },
    specifications: [{ name: "Lançamento", value: "21/11/2005" }],
  };
  const data = { props: { pageProps: { data: { search: { products: { pageInfo: { totalCount: 41 }, edges: [{ node }, { node: { name: "", slug: "" } }] } } } } } };
  const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script></html>`;
  const { total, items } = companhiaListing(html);
  assert.equal(total, 41);
  assert.deepEqual(items, [{
    isbn: "9786555943412", title: "Neon Genesis Evangelion: Collector's Edition - Vol. 01", series: "Neon Genesis Evangelion: Collector's Edition", volume: 1,
    priceCents: 9990, coverUrl: "https://ciadasletras.vtexassets.com/arquivos/ids/1/capa.jpg", releaseDate: "2005-11-21", publisher: "Quadrinhos na Cia",
    sourceUrl: "https://www.companhiadasletras.com.br/9786555943412-neon-genesis-evangelion-collector-s-edition-vol--01-9353/p",
  }]);
  assert.equal(companhiaListing("<html></html>"), null);
});

test("merge: alias por prefixo, itens sem número viram volumes e exclusões", () => {
  const prod = (title, series, extra = {}) => ({ title, series, volume: null, priceCents: 5000, coverUrl: `c-${title}`, sourceUrl: `u-${title}`, ...extra });
  const products = [
    prod("Série Doukyusei - Home", "Série Doukyusei - Home", { releaseDate: "2020-02-01" }),
    prod("Série Doukyusei - Blanc - Part. 1", "Série Doukyusei - Blanc - Part. 1", { releaseDate: "2020-01-01" }),
    prod("Série Doukyusei - Blanc - Part. 1", "Série Doukyusei - Blanc - Part. 1", { variant: true }),
    prod("Eventos X - Ana", "Eventos X - Ana"),
    prod("Eventos X - Bia", "Eventos X - Bia"),
    prod("Warcraft", "Warcraft"),
  ];
  const aliases = { "serie-doukyusei-*": "serie-doukyusei", "eventos-x-*": "eventos-x" };
  const { series, report } = mergeProducts({}, products, aliases, {
    titles: { "serie-doukyusei": "Série Doukyusei" },
    excluded: { warcraft: "remove", "eventos-x": "quadrinhos" },
  });
  const d = series["serie-doukyusei"];
  assert.equal(d.title, "Série Doukyusei");
  assert.equal(d.type, "collection");
  assert.deepEqual(d.volumes.map((v) => [v.n, v.title]), [[1, "Série Doukyusei - Blanc - Part. 1"], [2, "Série Doukyusei - Home"]]);
  assert.equal(d.coverUrl, "c-Série Doukyusei - Blanc - Part. 1");
  assert.ok(!series.warcraft && !series["eventos-x"]);
  assert.equal(report.quadrinhos["eventos-x"].volumes.length, 2);
  assert.deepEqual(report.excluded.sort(), ["eventos-x", "warcraft"]);
});
