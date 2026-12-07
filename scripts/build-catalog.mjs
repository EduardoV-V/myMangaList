// Gera o catálogo público (public/catalog/manga/) a partir do export.json.
// Só entram dados do título (nome, capa, volumes, valor de capa). Dados pessoais
// (owned, pricePaid, customOrder) NUNCA são copiados: a lista de campos é fixa.
//
//   node scripts/build-catalog.mjs [export.json]

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { formatIndex } from "./collector/merge.mjs";

const input = process.argv[2] ?? "export.json";
const outDir = "public/catalog/manga";
const { docs } = JSON.parse(readFileSync(input, "utf8"));

const toCents = (value) => {
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
};

rmSync(outDir, { recursive: true, force: true });
mkdirSync(`${outDir}/series`, { recursive: true });

const index = [];
for (const [id, d] of Object.entries(docs)) {
  const series = {
    id,
    title: String(d.title ?? "").trim(),
    type: d.type === "single" ? "single" : "collection",
    coverUrl: d.coverUrl ?? "",
    coverPriceCents: toCents(d.coverPrice),
    volumes: (d.volumes ?? [])
      .map((v) => ({ n: v.id, title: v.title ?? "", coverUrl: v.coverUrl ?? "" }))
      .sort((a, b) => a.n - b.n),
  };
  writeFileSync(`${outDir}/series/${id}.json`, JSON.stringify(series));
  index.push({
    id,
    title: series.title,
    type: series.type,
    coverUrl: series.coverUrl,
    volumeCount: series.type === "single" ? 1 : series.volumes.length,
  });
}
index.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
writeFileSync(`${outDir}/index.json`, formatIndex(index));
console.log(`Catálogo: ${index.length} título(s) em ${outDir}`);
