// Coleta mangás das editoras respeitando robots.txt e o intervalo mínimo entre pedidos.
// Retoma de onde parou: o estado de cada loja fica em data/collected/<loja>.json e só pedidos novos são feitos.
//
//   node scripts/collector/collect.mjs [--source panini|newpop|companhia] [--limit 200] [--delay 5000]
//     panini     categoria Planet Manga + sitemap (padrão)
//     newpop     sitemap de produtos da lojanewpop.com.br, um produto por pedido (Crawl-delay de 10 s)
//     companhia  listagem de mangás da Companhia das Letras: ~20 produtos por pedido, sem abrir cada produto
//   node scripts/collector/collect.mjs --category https://panini.com.br/planet-manga/naruto
//   node scripts/collector/collect.mjs --rediscover   (refaz a listagem da categoria antes de 7 dias)
//   node scripts/collector/collect.mjs --no-sitemap   (não completa a categoria com volumes do sitemap)
//   node scripts/collector/collect.mjs --via sitemap [--brands "Planet Manga"]
//
// Padrão (--via category): lista a categoria Planet Manga (12 produtos por página, poucas
// requisições), completa as séries com volumes que só o sitemap conhece e coleta cada produto. Alternativa (--via sitemap): classifica as séries
// do sitemap pela marca; mais lenta, serve para conferir se a categoria está completa.
// Ctrl+C é seguro: o progresso é salvo.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { PoliteClient } from "./http.mjs";
import { isSitemapIndex, sitemapLocs } from "./extract.mjs";
import { companhiaApiListing, companhiaListing, paniniListing } from "./listing.mjs";
import { productFromLojaIntegrada, productFromPanini } from "./normalize.mjs";
import { groupKey, groupUrls, isNewpopProduct, looksLikeSeries } from "./plan.mjs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
};
const limit = Number(arg("limit", Infinity));
const delay = Math.max(5000, Number(arg("delay", 5000))); // nunca abaixo de 5 s
const via = arg("via", "category");
const source = arg("source", "panini");
if (!["panini", "newpop", "companhia"].includes(source)) {
  console.error(`--source inválido: ${source} (use panini, newpop ou companhia)`);
  process.exit(1);
}
const NEWPOP_SITEMAP = "https://www.lojanewpop.com.br/sitemap.xml";
// Ordenar por nome mantém a ordem estável entre as páginas (a ordem por relevância pode embaralhar).
const COMPANHIA_LIST =
  "https://www.companhiadasletras.com.br/manga-e-hq/manga?category-1=manga-e-hq&category-2=manga&fuzzy=0&operator=and&facets=category-1%2Ccategory-2%2Cfuzzy%2Coperator&sort=name_asc";
const categories = arg("category", source === "companhia" ? COMPANHIA_LIST : "https://panini.com.br/planet-manga").split(",");
const brands = arg("brands", "Planet Manga").split(",").map((b) => b.trim().toLowerCase());
const SITEMAPS = ["https://panini.com.br/sitemap.xml", "https://panini.com.br/media/sitemap.xml"];
const FILE = `data/collected/${source}.json`;

const state = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
state.groups ??= {}; // sitemap: série -> marca
state.products ??= {}; // url -> produto
state.dead ??= {}; // URLs que não existem mais (404/410): não pedir de novo
state.listed ??= {}; // categoria: urls de produtos encontrados
state.errors ??= {}; // url: quantas execuções falharam nela (depois de 3, desiste)
state.cursor ??= {}; // categoria: listagem em andamento ({ next, pages })
state.discovered ??= {}; // categoria: quando a listagem terminou

const save = () => {
  mkdirSync("data/collected", { recursive: true });
  writeFileSync(FILE, JSON.stringify(state));
};
process.on("SIGINT", () => {
  save();
  console.log("\nInterrompido; progresso salvo.");
  process.exit(0);
});

const client = new PoliteClient({ minDelayMs: delay });
let requests = 0;
let failures = 0;
const LIMIT = Symbol("limit");

/** Faz um pedido e aplica `parse`. Devolve LIMIT, undefined (erro pontual) ou o resultado (null = página inexistente). */
async function request(url, parse) {
  if (requests >= limit) return LIMIT;
  requests++;
  try {
    const page = await client.get(url);
    failures = 0;
    return parse(page.text);
  } catch (error) {
    if (/^HTTP (404|410):/.test(error.message)) {
      state.dead[url] = true;
      return null;
    }
    console.log(`  falhou (${url.slice(0, 160)}): ${error.message}`);
    if (/Coleta suspensa|Bloqueado pelo robots/.test(error.message) || ++failures >= 10) {
      save();
      throw new Error(`Abortado: ${error.message}`);
    }
    return undefined; // erro pontual: tenta de novo numa próxima execução
  }
}

const fetchProduct = (url) => request(url, (html) => (source === "newpop" ? productFromLojaIntegrada(html, url) : productFromPanini(html, url)));
const maybeSave = () => requests % 20 === 0 && save();

const WEEK = 7 * 24 * 3600 * 1000;

/** Lista a categoria página a página. Retoma de onde parou e só refaz a listagem depois de 7 dias (ou com --rediscover). */
async function discoverCategory(category) {
  const finished = Date.parse(state.discovered[category] ?? "");
  if (finished && Date.now() - finished < WEEK && !process.argv.includes("--rediscover")) {
    console.log(`${category}: listagem de ${state.discovered[category].slice(0, 10)} ainda vale (use --rediscover para refazer)`);
    return;
  }
  let cursor = state.cursor[category];
  if (!cursor) {
    const first = await request(category, paniniListing);
    if (!first || first === LIMIT) return;
    for (const url of first.urls) state.listed[url] = true;
    cursor = state.cursor[category] = { next: 2, pages: Math.ceil(first.total / Math.max(first.urls.length, 1)) };
    console.log(`${category}: ${first.total} produtos em ${cursor.pages} página(s)`);
  }
  while (cursor.next <= cursor.pages) {
    const listing = await request(`${category}?p=${cursor.next}`, paniniListing);
    if (listing === LIMIT || listing === undefined) return; // retoma desta página na próxima execução
    for (const url of listing?.urls ?? []) state.listed[url] = true;
    cursor.next++;
    maybeSave();
  }
  delete state.cursor[category];
  state.discovered[category] = new Date().toISOString();
}

async function fetchPending(urls) {
  for (const url of urls.filter((u) => !(u in state.products) && !(u in state.dead))) {
    const product = await fetchProduct(url);
    if (product === LIMIT) return;
    if (product === undefined) {
      // Erro pontual: tenta de novo na próxima execução, mas desiste depois de 3 para não travar a coleta.
      state.errors[url] = (state.errors[url] ?? 0) + 1;
      if (state.errors[url] >= 3) state.dead[url] = true;
    } else if (product === null) {
      state.dead[url] = true; // a página existe mas não é um produto (ex.: página de série ou de categoria)
    } else if (state.listed[url] === "sitemap" && !brands.includes(String(product.publisher ?? "").toLowerCase())) {
      state.dead[url] = true; // volume do sitemap que não é da marca de mangá
    } else {
      state.products[url] = product;
    }
    maybeSave();
  }
}

/**
 * A categoria esconde volumes sem estoque (ex.: Naruto Gold vol. 13 e 14 existem no sitemap mas
 * não na listagem). Para cada série já conhecida, acrescenta os volumes que o sitemap conhece.
 */
async function complementFromSitemap() {
  const known = new Set(Object.keys(state.listed).map((u) => groupKey(u)).filter(Boolean));
  let added = 0;
  for (const sitemap of SITEMAPS) {
    for (const url of await sitemapUrls(sitemap)) {
      if (new URL(url).hostname !== "panini.com.br" || url in state.listed) continue;
      if (known.has(groupKey(url))) {
        state.listed[url] = "sitemap";
        added++;
      }
    }
  }
  console.log(`Sitemap: ${added} volume(s) de séries conhecidas que a categoria não listava`);
}

async function sitemapUrls(url, only = null) {
  const xml = (await client.get(url)).text;
  if (!isSitemapIndex(xml)) return sitemapLocs(xml);
  const out = [];
  for (const child of sitemapLocs(xml)) if (!only || only.test(child)) out.push(...(await sitemapUrls(child, only)));
  return out;
}

const fresh = (key) => {
  const finished = Date.parse(state.discovered[key] ?? "");
  return finished && Date.now() - finished < WEEK && !process.argv.includes("--rediscover");
};

/** NewPOP: todos os produtos do sitemap, menos brindes e endereços antigos. */
async function discoverNewpop() {
  if (fresh(NEWPOP_SITEMAP)) {
    console.log(`NewPOP: lista de ${state.discovered[NEWPOP_SITEMAP].slice(0, 10)} ainda vale (use --rediscover para refazer)`);
    return;
  }
  const urls = (await sitemapUrls(NEWPOP_SITEMAP, /\/sitemap\/product-/)).filter(isNewpopProduct);
  for (const url of urls) state.listed[url] ??= true;
  state.discovered[NEWPOP_SITEMAP] = new Date().toISOString();
  console.log(`NewPOP: ${urls.length} produto(s) no sitemap`);
}

/** Companhia das Letras: cada página da listagem já traz os produtos; não há pedido por produto. */
// O site pode ignorar ?page= na página da categoria (o filtro roda no navegador). Estratégias, em ordem:
// a página da categoria, a rota de busca /s e a API de busca da VTEX. Cada uma só passa para a próxima se falhar.
function companhiaModes(base) {
  const origin = new URL(base).origin;
  const query = base.split("?")[1];
  const api = (n) => `${origin}/api/io/_v/api/intelligent-search/product_search/category-1/manga-e-hq/category-2/manga?page=${n}&count=50&sort=name%3Aasc&locale=pt-BR`;
  return [
    { name: "página da categoria", first: 0, url: (n) => `${base}&page=${n}`, parse: companhiaListing },
    { name: "rota de busca /s", first: 0, url: (n) => `${origin}/s?q=&${query}&page=${n}`, parse: companhiaListing },
    { name: "API de busca", first: 1, url: api, parse: (text) => companhiaApiListing(text, origin) },
  ];
}

async function discoverCompanhia(base) {
  const total0 = state.totals?.[base];
  // Listagens antigas guardaram só a 1ª página: sem o total registrado, refaz.
  if (fresh(base) && total0 && Object.keys(state.products).length >= total0 * 0.9) {
    console.log(`Companhia das Letras: listagem de ${state.discovered[base].slice(0, 10)} ainda vale (use --rediscover para refazer)`);
    return;
  }
  delete state.discovered[base];
  const modes = companhiaModes(base);
  const add = (items) => {
    let novos = 0;
    for (const item of items) {
      if (!(item.sourceUrl in state.products)) novos++;
      state.products[item.sourceUrl] = item;
      state.listed[item.sourceUrl] = true;
    }
    return novos;
  };
  const cursor = (state.cursor[base] ??= { mode: 0, next: 0, pages: null, total: 0 });
  const advance = (why) => {
    console.log(`  ${modes[cursor.mode].name}: ${why}`);
    if (++cursor.mode >= modes.length) {
      save();
      throw new Error("Nenhuma estratégia de paginação funcionou (veja as linhas acima). Me envie esse log.");
    }
    cursor.next = modes[cursor.mode].first;
    cursor.pages = null;
    console.log(`  tentando: ${modes[cursor.mode].name}`);
  };
  for (;;) {
    const m = modes[cursor.mode];
    if (cursor.pages != null && cursor.next >= m.first + cursor.pages) break;
    const parse = (text) => {
      const r = m.parse(text);
      if (!r) {
        const keys = (() => {
          try {
            return Object.keys(JSON.parse(text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? "{}").props?.pageProps ?? {}).join(",");
          } catch {
            return "?";
          }
        })();
        console.log(`  resposta inesperada (${text.length} bytes; pageProps: ${keys || "-"}): ${text.slice(0, 200).replace(/\s+/g, " ")}`);
      }
      return r;
    };
    const page = await request(m.url(cursor.next), parse);
    if (page === LIMIT) return; // retoma desta página na próxima execução
    if (page === undefined) {
      // Erro de rede/HTTP (ex.: 429 bloqueando a API): não é "terminei". Falha em voz alta para não passar por completa.
      save();
      throw new Error(`Listagem da Companhia interrompida na página ${cursor.next} (${modes[cursor.mode].name}): veja a linha "falhou" acima. Foram listados ${Object.keys(state.products).length} de ${cursor.total || "?"} produtos.`);
    }
    if (page === null || page.items.length === 0) {
      advance(`página ${cursor.next} sem listagem`);
      continue;
    }
    const novos = add(page.items);
    if (novos === 0 && cursor.next > m.first) {
      advance(`página ${cursor.next} repetiu produtos já vistos (a paginação é ignorada)`);
      continue;
    }
    if (cursor.pages == null) {
      cursor.pages = Math.ceil(page.total / page.items.length);
      cursor.total = page.total;
      console.log(`Companhia das Letras: ${page.total} produtos em ${cursor.pages} página(s) [${m.name}]`);
    }
    cursor.next++;
    maybeSave();
  }
  const got = Object.keys(state.products).length;
  console.log(`Companhia das Letras: ${got} produto(s) coletados de ${cursor.total} na listagem.`);
  state.totals ??= {};
  state.totals[base] = cursor.total;
  delete state.cursor[base];
  state.discovered[base] = new Date().toISOString();
}

async function viaSitemap() {
  const all = [];
  for (const sitemap of SITEMAPS) all.push(...(await sitemapUrls(sitemap))); // em sequência: o cliente espera entre pedidos
  // O sitemap lista outros domínios (ex.: central de ajuda); só coletamos o da loja.
  const groups = groupUrls([...new Set(all)].filter((u) => new URL(u).hostname === "panini.com.br"));
  const isManga = (key) => brands.includes(String(state.groups[key] ?? "").toLowerCase());
  // Séries de verdade primeiro; páginas institucionais e promoções por último.
  const toClassify = [...groups.keys()]
    .filter((k) => !(k in state.groups))
    .sort((a, b) => Number(looksLikeSeries(b, groups.get(b))) - Number(looksLikeSeries(a, groups.get(a))));
  console.log(`${groups.size} séries no sitemap; a classificar: ${toClassify.length}`);
  for (const key of toClassify) {
    const product = await fetchProduct(groups.get(key)[0]);
    if (product === LIMIT) break;
    if (product === undefined) continue;
    state.groups[key] = product?.publisher ?? null;
    if (product && isManga(key)) state.products[product.sourceUrl] = product;
    maybeSave();
  }
  await fetchPending([...groups].filter(([k]) => isManga(k)).flatMap(([, list]) => list));
}

if (source === "newpop") {
  try {
    await discoverNewpop();
  } catch (error) {
    save();
    throw error;
  }
  await fetchPending(Object.keys(state.listed));
} else if (source === "companhia") {
  for (const category of categories) await discoverCompanhia(category);
} else if (via === "sitemap") await viaSitemap();
else {
  for (const category of categories) await discoverCategory(category);
  if (!process.argv.includes("--no-sitemap")) await complementFromSitemap();
  await fetchPending(Object.keys(state.listed));
}
save();

const pendingUrls = Object.keys(state.listed).filter((u) => !(u in state.products) && !(u in state.dead));
// Listagem em andamento (ex.: Companhia): o que ainda não foi listado também conta como pendente.
const unlisted = Object.values(state.cursor).reduce((n, c) => n + Math.max(0, (c.total ?? 0) - Object.keys(state.products).length), 0);
if (unlisted > 0) console.log(`::warning::Listagem INCOMPLETA (${source}): faltam ~${unlisted} produto(s). Veja as linhas "falhou" acima.`);
const pending = pendingUrls.length + unlisted;
if (pending > 0 && pending <= 10) console.log("Pendentes:", pendingUrls.join(" "));
if (pending > 0) console.log(`::warning::Coleta PARCIAL (${source}): ${pending} produto(s) ainda pendentes. Rode de novo para completar.`);
console.log(`Feito: ${requests} pedido(s). Produtos coletados: ${Object.keys(state.products).length}.`);
if (source !== "companhia" && via !== "sitemap") console.log(`Listados na categoria: ${Object.keys(state.listed).length}; pendentes: ${pending} (~${Math.ceil((pending * delay) / 60000)} min).`);
