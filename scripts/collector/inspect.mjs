// Mostra o que o coletor sabe sobre um nome (para entender volumes que "faltam").
//   node scripts/collector/inspect.mjs kaguya
// Lê data/collected/*.json. Para cada URL com o termo: P = produto coletado, dead = inexistente, pendente.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const term = process.argv[2]?.toLowerCase();
if (!term) {
  console.error("Uso: node scripts/collector/inspect.mjs TERMO");
  process.exit(1);
}
const dir = "data/collected";
for (const file of existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : []) {
  const state = JSON.parse(readFileSync(`${dir}/${file}`, "utf8"));
  const urls = new Set([...Object.keys(state.listed ?? {}), ...Object.keys(state.products ?? {}), ...Object.keys(state.dead ?? {})]);
  const hits = [...urls].filter((u) => u.toLowerCase().includes(term)).sort();
  console.log(`${file}: ${hits.length} URL(s) com "${term}"`);
  for (const u of hits) {
    const status = u in (state.products ?? {}) ? `P  ${state.products[u].title} (${state.products[u].priceCents})` : u in (state.dead ?? {}) ? "dead" : "pendente";
    console.log(`  ${status}  ${u}  [${state.listed?.[u] ?? "-"}]`);
  }
  console.log(`  grupos de série conhecidos: ${Object.keys(state.groups ?? {}).filter((g) => g.includes(term)).join(", ") || "(nenhum)"}`);
}
