// Importa a listagem da Companhia das Letras salva pelo navegador (a API recusa o coletor com 429).
//   node scripts/collector/import-companhia.mjs companhia-api.json
// O arquivo é uma lista com as respostas da API de busca (uma por página). Atualiza data/collected/companhia.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { companhiaApiListing } from "./listing.mjs";

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.error("Uso: node scripts/collector/import-companhia.mjs companhia-api.json");
  process.exit(1);
}
const FILE = "data/collected/companhia.json";
const COMPANHIA_LIST =
  "https://www.companhiadasletras.com.br/manga-e-hq/manga?category-1=manga-e-hq&category-2=manga&fuzzy=0&operator=and&facets=category-1%2Ccategory-2%2Cfuzzy%2Coperator&sort=name_asc";

const pages = JSON.parse(readFileSync(file, "utf8"));
if (!Array.isArray(pages)) throw new Error("O arquivo precisa ser uma lista de respostas da API.");
const state = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
for (const key of ["groups", "products", "dead", "listed", "errors", "cursor", "discovered", "totals"]) state[key] ??= {};

let total = 0;
let added = 0;
for (const page of pages) {
  const listing = companhiaApiListing(JSON.stringify(page));
  if (!listing) throw new Error("Uma das respostas não tem a lista de produtos (products).");
  total = Math.max(total, listing.total);
  for (const item of listing.items) {
    if (!(item.sourceUrl in state.products)) added++;
    state.products[item.sourceUrl] = item;
    state.listed[item.sourceUrl] = true;
  }
}
if (!total) throw new Error("As respostas não trazem produtos. Nada foi gravado.");
const got = Object.keys(state.products).length;
if (got < total * 0.9) throw new Error(`Só ${got} de ${total} produtos: o arquivo está incompleto. Nada foi gravado.`);
state.totals[COMPANHIA_LIST] = total;
state.discovered[COMPANHIA_LIST] = new Date().toISOString();
state.cursor = {};
mkdirSync("data/collected", { recursive: true });
writeFileSync(FILE, JSON.stringify(state));
console.log(`Companhia das Letras: ${added} produto(s) novo(s); ${got} no total (${total} na listagem).`);
