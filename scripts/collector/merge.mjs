// Junta produtos coletados ao catálogo, sem nunca apagar nada que já existe.
// Regras: volumes existentes não são tocados; só entram volumes novos; capas são copiadas
// como vieram da loja; o valor de capa passa a ser o do volume mais recente.

import { slugify } from "../../src/lib/prices.js";

const pad = (n) => String(n).padStart(2, "0");
const IGNORED = /^(box|kit)\b/i; // caixas e kits: não são volumes

/**
 * "cHaInSaW_mAn" / "chainsaw man" -> "Chainsaw Man". Títulos já bem escritos (inclusive
 * siglas em maiúsculas, como "GTO" ou "K-ON!") ficam exatamente como estão.
 */
export function cleanTitle(text) {
  const t = String(text ?? "").replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const allLower = t === t.toLowerCase() && t !== t.toUpperCase();
  const garbled = /[a-zà-ÿ][A-ZÀ-Þ]/.test(t) && !/^[A-ZÀ-Þ][a-zà-ÿ]/.test(t);
  if (!allLower && !garbled) return t;
  return t.toLowerCase().replace(/(^|[\s(:-])([a-zà-ÿ])/g, (_, sep, c) => sep + c.toUpperCase());
}

export function buildIndex(seriesById) {
  return Object.values(seriesById)
    .map((s) => ({
      id: s.id,
      title: s.title,
      type: s.type,
      coverUrl: s.coverUrl,
      volumeCount: s.type === "single" ? 1 : s.volumes.length,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
}

/**
 * @param seriesById  { id: série } do catálogo atual (não é alterado)
 * @param products    produtos coletados (ver normalize.mjs)
 * @param aliases     { "slug-da-loja": "id-no-catalogo" }
 */
export function mergeProducts(seriesById, products, aliases = {}) {
  const result = structuredClone(seriesById);
  const report = { newSeries: [], addedVolumes: 0, priceChanges: [], skipped: [], possibleDuplicates: [], touched: new Set() };
  const bySeries = new Map();

  for (const p of products) {
    if (!p?.title || !p.series) continue;
    if (IGNORED.test(p.title)) {
      report.skipped.push(`${p.title} (box/kit)`);
      continue;
    }
    const name = cleanTitle(p.series);
    const slug = slugify(name);
    const id = aliases[slug] ?? slug;
    if (!id) continue;
    if (!bySeries.has(id)) bySeries.set(id, { name, items: [] });
    bySeries.get(id).items.push(p);
  }

  for (const [id, { name, items }] of bySeries) {
    const numbered = new Map();
    for (const p of items) if (p.volume != null && !numbered.has(p.volume)) numbered.set(p.volume, p);
    const unnumbered = items.filter((p) => p.volume == null);

    let series = result[id];
    const isNew = !series;
    if (isNew) {
      if (numbered.size === 0 && unnumbered.length === 1) {
        series = { id, title: name, type: "single", coverUrl: unnumbered[0].coverUrl ?? "", coverPriceCents: null, volumes: [] };
      } else if (numbered.size > 0) {
        const first = numbered.get(Math.min(...numbered.keys()));
        series = { id, title: name, type: "collection", coverUrl: first.coverUrl ?? "", coverPriceCents: null, volumes: [] };
      } else {
        report.skipped.push(`${name} (vários itens sem número de volume)`);
        continue;
      }
      result[id] = series;
      report.newSeries.push(id);
      for (const other of Object.keys(seriesById)) {
        if (id.startsWith(`${other}-`) || other.startsWith(`${id}-`)) report.possibleDuplicates.push([id, other]);
      }
    }
    report.touched.add(id);

    if (series.type === "collection") {
      const have = new Set(series.volumes.map((v) => Number(v.n)));
      for (const [n, p] of [...numbered].sort((a, b) => a[0] - b[0])) {
        if (have.has(n)) continue;
        series.volumes.push({ n, title: `${series.title} #${pad(n)}`, coverUrl: p.coverUrl ?? "" });
        report.addedVolumes++;
      }
      series.volumes.sort((a, b) => Number(a.n) - Number(b.n));
    }

    const priced = [...numbered].filter(([, p]) => p.priceCents).sort((a, b) => b[0] - a[0])[0]?.[1] ?? unnumbered.find((p) => p.priceCents);
    if (priced && series.coverPriceCents !== priced.priceCents) {
      if (!isNew && series.coverPriceCents != null) report.priceChanges.push({ id, from: series.coverPriceCents, to: priced.priceCents });
      series.coverPriceCents = priced.priceCents;
    }
  }
  return { series: result, report };
}
