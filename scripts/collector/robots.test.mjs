// Confere o leitor de robots.txt com os arquivos reais das lojas (copiados em 06/12/2026).
// Rodar: node --test scripts/collector/
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { crawlDelay, isAllowed, parseRobots } from "./robots.mjs";

const load = (name) => parseRobots(readFileSync(new URL(`./fixtures/${name}.robots.txt`, import.meta.url), "utf8"));
const BOT = "MyMangaListBot";

test("Panini: produto liberado; listagens com filtro e buscas bloqueadas", () => {
  const r = load("panini");
  assert.equal(isAllowed(r, BOT, "/planetes-01-amaat001r"), true);
  assert.equal(isAllowed(r, BOT, "/mangas"), true);
  assert.equal(isAllowed(r, BOT, "/catalogsearch/result/?q=planetes"), false);
  assert.equal(isAllowed(r, BOT, "/mangas?collection=123"), false);
  assert.equal(isAllowed(r, BOT, "/mangas?product_list_order=name"), false);
  assert.equal(isAllowed(r, BOT, "/checkout/cart/"), false);
  assert.equal(crawlDelay(r, BOT), null);
});

test("Companhia das Letras: tudo liberado, exceto checkout, conta e login", () => {
  const r = load("companhiadasletras");
  assert.equal(isAllowed(r, BOT, "/9788545715559-hq-de-briga---vol--01-9841/p"), true);
  assert.equal(isAllowed(r, BOT, "/checkout/"), false);
  assert.equal(isAllowed(r, BOT, "/account/orders"), false);
});

test("NewPOP: busca e API bloqueadas, Crawl-delay de 10 s; Scrapy é barrado pelo nome", () => {
  const r = load("newpop");
  assert.equal(isAllowed(r, BOT, "/mangas"), true);
  assert.equal(isAllowed(r, BOT, "/buscar?q=x"), false);
  assert.equal(isAllowed(r, BOT, "/api/catalog_system/pvt/products"), false);
  assert.equal(isAllowed(r, BOT, "/mangas?fq=C:1"), false);
  assert.equal(crawlDelay(r, BOT), 10);
  assert.equal(isAllowed(r, "Scrapy", "/mangas"), false);
});

test("MPEG: qualquer ?consulta é proibida, menos paginação ?p=", () => {
  const r = load("mpeg");
  assert.equal(isAllowed(r, BOT, "/mangas/chainsaw-man-1.html"), true);
  assert.equal(isAllowed(r, BOT, "/mangas.html?p=2"), true);
  assert.equal(isAllowed(r, BOT, "/mangas.html?limit=all"), false);
  assert.equal(isAllowed(r, BOT, "/mangas.html?dir=asc"), false);
  assert.equal(isAllowed(r, BOT, "/mangas.html?cat=5"), false);
  assert.equal(isAllowed(r, BOT, "/checkout/cart/"), false);
});
