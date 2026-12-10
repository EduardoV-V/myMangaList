// Junta os dados coletados (data/collected/*.json) ao catálogo público, só acrescentando.
//
//   node scripts/collector/merge-collected.mjs                    (simulação: só mostra o relatório)
//   node scripts/collector/merge-collected.mjs --write            (grava public/catalog/manga)
//   node scripts/collector/merge-collected.mjs --write --report relatorio.md
//   node scripts/collector/merge-collected.mjs --rebuild --write  (refaz o catálogo do zero só com os dados coletados)
//
// O index.json é sempre refeito a partir dos arquivos de série, então os dois nunca ficam fora de sincronia.
// Séries novas com nome parecido com uma existente ficam em espera (ver relatório).

import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { applyCuration, lockedIds, readCuration } from "./curation.mjs";
import { parseVolumeTitle } from "./normalize.mjs";
import { buildIndex, formatIndex, formatReport, mergeProducts, validateCatalog } from "./merge.mjs";

const DIR = "public/catalog/manga";
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined; // sem a opção: undefined (nunca um argumento qualquer)
};
const write = process.argv.includes("--write");
const rebuild = process.argv.includes("--rebuild");
const maxNew = Number(arg("max-new")) || 500;
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback);

const current = {};
for (const file of rebuild ? [] : readdirSync(`${DIR}/series`)) {
  const series = JSON.parse(readFileSync(`${DIR}/series/${file}`, "utf8"));
  current[series.id] = series;
}
const aliases = readJson("scripts/collector/series-aliases.json", {});
const oldFiles = existsSync(`${DIR}/series`) ? readdirSync(`${DIR}/series`) : [];
const separate = new Set(readJson("scripts/collector/series-separate.json", []));
const titles = readJson("scripts/collector/series-titles.json", {}); // id -> título da coleção (quando agrupa nomes diferentes)
const excluded = readJson("scripts/collector/series-excluded.json", {}); // id -> "remove" | "quadrinhos"
for (const id of Object.keys(excluded)) delete current[id]; // já fora do catálogo: não conta como perda
const curation = readCuration();
const locked = lockedIds(curation); // edição completa / removida no admin: a coleta não mexe e o tamanho pode mudar

let products = [];
let pending = 0;
if (existsSync("data/collected")) {
  for (const file of readdirSync("data/collected").filter((f) => f.endsWith(".json"))) {
    const state = readJson(`data/collected/${file}`, {});
    products.push(...Object.values(state.products ?? {}));
    pending += Object.keys(state.listed ?? {}).filter((u) => !(u in (state.products ?? {})) && !(u in (state.dead ?? {}))).length;
    // Listagem que parou no meio (cursor): o que falta listar também é pendente.
    for (const c of Object.values(state.cursor ?? {})) pending += Math.max(0, (c.total ?? 0) - Object.keys(state.products ?? {}).length);
  }
}
// O nome e o número do volume são sempre refeitos a partir do título (melhorias no parser valem sem recoletar).
products = products.map((p) => ({ ...p, ...parseVolumeTitle(p.title) }));
if (rebuild && products.length === 0) throw new Error("--rebuild precisa dos dados coletados em data/collected/*.json.");
products = products.sort((a, b) => a.sourceUrl.localeCompare(b.sourceUrl));

const merged = mergeProducts(current, products, aliases, { separate, titles, excluded, locked });
const { report } = merged;
// As edições que você aprovou (data/curation.json) valem sempre, por cima da coleta.
const curated = applyCuration(merged.series, curation);
const series = curated.series;
for (const id of curated.applied) report.touched.add(id);
const count = (o) => Object.values(o).reduce((n, s) => n + (s.volumes?.length ?? 0), 0);

// Proteções: o catálogo só cresce, precisa estar coerente, e uma coleta anormal não entra sem confirmação.
const unlocked = (o) => Object.fromEntries(Object.entries(o).filter(([id]) => !locked.has(id)));
if (!rebuild && (Object.keys(unlocked(series)).length < Object.keys(unlocked(current)).length || count(unlocked(series)) < count(unlocked(current)))) {
  throw new Error("O resultado tem menos títulos/volumes que o catálogo atual. Nada foi gravado.");
}
const problems = validateCatalog(series);
if (problems.length) throw new Error(`Catálogo incoerente, nada foi gravado:\n${problems.join("\n")}`);
if (!rebuild && report.newSeries.length > maxNew) {
  throw new Error(`${report.newSeries.length} séries novas (limite ${maxNew}). Confira o relatório ou use --max-new N.`);
}

let text = formatReport(report, { products: products.length, pending });
if (rebuild) {
  // Na reconstrução tudo é série nova, então nomes parecidos não ficam em espera: só são listados para você conferir.
  const ids = Object.keys(series).sort();
  const pairs = ids.flatMap((a) => ids.filter((b) => b.startsWith(`${a}-`)).map((b) => `${a}  ~  ${b}`));
  text += `\n\n## Nomes parecidos (possíveis duplicatas: junte em series-aliases.json se for a mesma obra)\n${pairs.length ? pairs.join("\n") : "(nenhum)"}`;
}
console.log(text);
if (arg("report")) writeFileSync(arg("report"), text);

if (!write) {
  console.log("Simulação. Use --write para gravar.");
} else {
  let written = 0;
  for (const id of report.touched) {
    if (!series[id]) {
      // Série removida no admin: some do catálogo.
      if (existsSync(`${DIR}/series/${id}.json`)) {
        unlinkSync(`${DIR}/series/${id}.json`);
        written++;
      }
      continue;
    }
    const next = JSON.stringify(series[id]);
    if (next === JSON.stringify(current[id])) continue;
    writeFileSync(`${DIR}/series/${id}.json`, next);
    written++;
  }
  if (rebuild) {
    for (const file of oldFiles) if (!(file.replace(/\.json$/, "") in series)) unlinkSync(`${DIR}/series/${file}`);
  }
  // Séries excluídas do catálogo de mangás (ex.: já publicadas antes de entrarem em series-excluded.json).
  for (const id of Object.keys(excluded)) if (existsSync(`${DIR}/series/${id}.json`)) unlinkSync(`${DIR}/series/${id}.json`);
  // "quadrinhos": a série pronta fica guardada (fora do site) para o catálogo de quadrinhos.
  if (Object.keys(report.quadrinhos).length) {
    mkdirSync("data", { recursive: true });
    const saved = readJson("data/quadrinhos.json", {});
    writeFileSync("data/quadrinhos.json", JSON.stringify({ ...saved, ...report.quadrinhos }, null, 1));
  }
  writeFileSync(`${DIR}/index.json`, formatIndex(buildIndex(series)));
  console.log(`Gravado: ${written} série(s) e index.json (${Object.keys(series).length} títulos).`);
}
