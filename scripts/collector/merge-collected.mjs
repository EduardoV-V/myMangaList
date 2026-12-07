// Junta os dados coletados (data/collected/*.json) ao catálogo público, só acrescentando.
//
//   node scripts/collector/merge-collected.mjs                    (simulação: só mostra o relatório)
//   node scripts/collector/merge-collected.mjs --write            (grava public/catalog/manga)
//   node scripts/collector/merge-collected.mjs --write --report relatorio.md
//
// O index.json é sempre refeito a partir dos arquivos de série, então os dois nunca ficam fora de sincronia.
// Séries novas com nome parecido com uma existente ficam em espera (ver relatório).

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildIndex, formatIndex, formatReport, mergeProducts, validateCatalog } from "./merge.mjs";

const DIR = "public/catalog/manga";
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined; // sem a opção: undefined (nunca um argumento qualquer)
};
const write = process.argv.includes("--write");
const maxNew = Number(arg("max-new")) || 500;
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback);

const current = {};
for (const file of readdirSync(`${DIR}/series`)) {
  const series = JSON.parse(readFileSync(`${DIR}/series/${file}`, "utf8"));
  current[series.id] = series;
}
const aliases = readJson("scripts/collector/series-aliases.json", {});
const separate = new Set(readJson("scripts/collector/series-separate.json", []));

let products = [];
let pending = 0;
if (existsSync("data/collected")) {
  for (const file of readdirSync("data/collected").filter((f) => f.endsWith(".json"))) {
    const state = readJson(`data/collected/${file}`, {});
    products.push(...Object.values(state.products ?? {}));
    pending += Object.keys(state.listed ?? {}).filter((u) => !(u in (state.products ?? {})) && !(u in (state.dead ?? {}))).length;
  }
}
products = products.sort((a, b) => a.sourceUrl.localeCompare(b.sourceUrl));

const { series, report } = mergeProducts(current, products, aliases, { separate });
const count = (o) => Object.values(o).reduce((n, s) => n + (s.volumes?.length ?? 0), 0);

// Proteções: o catálogo só cresce, precisa estar coerente, e uma coleta anormal não entra sem confirmação.
if (Object.keys(series).length < Object.keys(current).length || count(series) < count(current)) {
  throw new Error("O resultado tem menos títulos/volumes que o catálogo atual. Nada foi gravado.");
}
const problems = validateCatalog(series);
if (problems.length) throw new Error(`Catálogo incoerente, nada foi gravado:\n${problems.join("\n")}`);
if (report.newSeries.length > maxNew) {
  throw new Error(`${report.newSeries.length} séries novas (limite ${maxNew}). Confira o relatório ou use --max-new N.`);
}

const text = formatReport(report, { products: products.length, pending });
console.log(text);
if (arg("report")) writeFileSync(arg("report"), text);

if (!write) {
  console.log("Simulação. Use --write para gravar.");
} else {
  let written = 0;
  for (const id of report.touched) {
    const next = JSON.stringify(series[id]);
    if (next === JSON.stringify(current[id])) continue;
    writeFileSync(`${DIR}/series/${id}.json`, next);
    written++;
  }
  writeFileSync(`${DIR}/index.json`, formatIndex(buildIndex(series)));
  console.log(`Gravado: ${written} série(s) e index.json (${Object.keys(series).length} títulos).`);
}
