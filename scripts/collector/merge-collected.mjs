// Junta os dados coletados (data/collected/*.json) ao catálogo público, só acrescentando.
//
//   node scripts/collector/merge-collected.mjs            (simulação: só mostra o relatório)
//   node scripts/collector/merge-collected.mjs --write    (grava public/catalog/manga)
//
// Ordem correta: `npm run catalog` (base do export.json) e depois este comando. O `npm run catalog`
// recria o catálogo do zero, então qualquer coisa coletada precisa ser mesclada de novo depois dele.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildIndex, mergeProducts } from "./merge.mjs";

const DIR = "public/catalog/manga";
const write = process.argv.includes("--write");
const maxNew = Number(process.argv[process.argv.indexOf("--max-new") + 1]) || 500;

const current = {};
for (const file of readdirSync(`${DIR}/series`)) {
  const series = JSON.parse(readFileSync(`${DIR}/series/${file}`, "utf8"));
  current[series.id] = series;
}
const aliases = JSON.parse(readFileSync("scripts/collector/series-aliases.json", "utf8"));
const products = readdirSync("data/collected")
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => Object.values(JSON.parse(readFileSync(`data/collected/${f}`, "utf8")).products ?? {}))
  .sort((a, b) => a.sourceUrl.localeCompare(b.sourceUrl));

const { series, report } = mergeProducts(current, products, aliases);
const count = (o) => Object.values(o).reduce((n, s) => n + (s.volumes?.length ?? 0), 0);

// Proteção: o catálogo só pode crescer, e uma coleta anormal não entra sem confirmação.
if (Object.keys(series).length < Object.keys(current).length || count(series) < count(current)) {
  throw new Error("O resultado tem menos títulos/volumes que o catálogo atual. Nada foi gravado.");
}
if (report.newSeries.length > maxNew) {
  throw new Error(`${report.newSeries.length} séries novas (limite ${maxNew}). Confira o relatório ou use --max-new N.`);
}

console.log(`Produtos coletados: ${products.length}`);
console.log(`Séries novas: ${report.newSeries.length} | volumes novos: ${report.addedVolumes} | valores de capa alterados: ${report.priceChanges.length}`);
if (report.possibleDuplicates.length) {
  console.log("\nPossíveis séries duplicadas (se forem a mesma, adicione em series-aliases.json):");
  for (const [a, b] of report.possibleDuplicates) console.log(`  novo "${a}"  ~  existente "${b}"`);
}
if (report.priceChanges.length) {
  console.log("\nValores de capa alterados (centavos):");
  for (const c of report.priceChanges.slice(0, 30)) console.log(`  ${c.id}: ${c.from} -> ${c.to}`);
}
if (report.skipped.length) console.log(`\nIgnorados: ${report.skipped.length} (ex.: ${report.skipped.slice(0, 5).join("; ")})`);

if (!write) {
  console.log("\nSimulação. Use --write para gravar.");
} else {
  let written = 0;
  for (const id of report.touched) {
    const next = JSON.stringify(series[id]);
    if (next === JSON.stringify(current[id])) continue;
    writeFileSync(`${DIR}/series/${id}.json`, next);
    written++;
  }
  writeFileSync(`${DIR}/index.json`, JSON.stringify(buildIndex(series)));
  console.log(`\nGravado: ${written} série(s) e index.json.`);
}
