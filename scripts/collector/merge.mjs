// Junta produtos coletados ao catálogo, sem nunca apagar nada que já existe.
// Regras: volumes existentes não são tocados; só entram volumes novos; a capa da coleção é sempre
// a do volume 1 (copiada como veio da loja); o valor de capa é o do volume mais recente; séries
// novas com nome parecido com uma existente ficam em espera até você decidir (juntar ou separar).

import { slugify } from "../../src/lib/prices.js";

const pad = (n) => String(n).padStart(2, "0");
const IGNORED = /^(box|caixa|cole[cç][aã]o|pacote)\b|\b(kit|combo|box especial|box completo)\b|\bvols?\.?\s*\d+\s*(ao?|e|-)\s*\d+\b/i; // caixas, kits, coleções e pacotes de vários volumes: não são volumes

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

/** Um título por linha: o git junta mudanças de linhas diferentes sem conflito (o arquivo antigo era uma linha só). */
export const formatIndex = (index) => `[\n${index.map((e) => JSON.stringify(e)).join(",\n")}\n]\n`;

/** Falha se o catálogo estiver incoerente: ids repetidos, id diferente do nome do arquivo, volumes repetidos. */
export function validateCatalog(seriesById) {
  const problems = [];
  for (const [key, s] of Object.entries(seriesById)) {
    if (s.id !== key) problems.push(`${key}: id interno diferente (${s.id})`);
    if (!s.title) problems.push(`${key}: sem título`);
    if (s.type === "collection") {
      const numbers = s.volumes.map((v) => Number(v.n));
      if (new Set(numbers).size !== numbers.length) problems.push(`${key}: volumes repetidos`);
    }
  }
  return problems;
}

/**
 * @param seriesById  { id: série } do catálogo atual (não é alterado)
 * @param products    produtos coletados (ver normalize.mjs)
 * @param aliases     { "slug-da-loja": "id-no-catalogo" }
 * @param options.separate  ids de séries novas que você já confirmou serem distintas das parecidas
 */
export function mergeProducts(seriesById, products, aliases = {}, { separate = new Set() } = {}) {
  const result = structuredClone(seriesById);
  const report = { newSeries: [], addedVolumes: 0, priceChanges: [], skipped: [], review: [], coverFixes: [], noVolume1: [], upgraded: [], touched: new Set() };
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
    // Capa variante / edição especial só valem se o volume comum não existir (a capa do volume é a comum).
    for (const p of [...items].sort((a, b) => Number(!!a.variant) - Number(!!b.variant))) {
      if (p.volume != null && !numbered.has(p.volume)) numbered.set(p.volume, p);
    }
    let unnumbered = items.filter((p) => p.volume == null);
    // "Artbook" + "Artbook 02": o item sem número é o volume 1 (só quando o 1 não existe).
    if (numbered.size > 0 && !numbered.has(1) && unnumbered.length === 1) {
      numbered.set(1, unnumbered[0]);
      unnumbered = [];
    }
    // Um único volume 1 e mais nada é um volume único (a Panini chama obras de volume único de "01").
    const onlyVolume1 = numbered.size === 1 && numbered.has(1) && unnumbered.length === 0;

    let series = result[id];
    const isNew = !series;
    if (isNew) {
      // Nome parecido com uma série existente (ex.: "demon-slayer-kimetsu-no-yaiba" x "demon-slayer"):
      // não entra sozinha. Ou vira alias (junta) ou entra em series-separate.json (confirma que é outra).
      const similar = Object.keys(seriesById).filter((other) => id.startsWith(`${other}-`) || other.startsWith(`${id}-`));
      if (similar.length && !separate.has(id)) {
        report.review.push({ id, title: name, similarTo: similar, volumes: numbered.size || unnumbered.length });
        continue;
      }
      if ((numbered.size === 0 && unnumbered.length === 1) || onlyVolume1) {
        const only = onlyVolume1 ? numbered.get(1) : unnumbered[0];
        series = { id, title: name, type: "single", coverUrl: only.coverUrl ?? "", coverPriceCents: null, volumes: [] };
      } else if (numbered.size > 0) {
        series = { id, title: name, type: "collection", coverUrl: "", coverPriceCents: null, volumes: [] };
      } else {
        report.skipped.push(`${name} (vários itens sem número de volume)`);
        continue;
      }
      result[id] = series;
      report.newSeries.push(id);
    }
    report.touched.add(id);

    // Um volume único que ganhou outros volumes na coleta vira coleção (o item antigo passa a ser o volume 1).
    if (series.type === "single" && numbered.size > 0 && !onlyVolume1) {
      series.type = "collection";
      series.volumes = [{ n: 1, title: `${series.title} #01`, coverUrl: series.coverUrl ?? "" }];
      report.upgraded.push(id);
    }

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

  // A capa da coleção é SEMPRE a do volume 1. Se ele ainda não foi coletado, uma série nova usa
  // provisoriamente o menor volume que existe (e aparece no relatório); a capa se corrige sozinha depois.
  for (const series of Object.values(result)) {
    if (series.type !== "collection") continue;
    const first = series.volumes.find((v) => Number(v.n) === 1 && v.coverUrl);
    if (first) {
      if (series.coverUrl !== first.coverUrl) {
        series.coverUrl = first.coverUrl;
        if (series.id in seriesById) report.coverFixes.push(series.id);
        report.touched.add(series.id);
      }
    } else if (report.newSeries.includes(series.id)) {
      const lowest = [...series.volumes].sort((a, b) => Number(a.n) - Number(b.n)).find((v) => v.coverUrl);
      series.coverUrl = lowest?.coverUrl ?? "";
      report.noVolume1.push(series.id);
    }
  }
  return { series: result, report };
}

/** Relatório em Markdown (serve de corpo do Pull Request). */
export function formatReport(report, { products = 0, pending = null } = {}) {
  const lines = [
    `Produtos coletados: ${products}${pending != null ? ` (${pending} ainda pendentes)` : ""}`,
    `Séries novas: ${report.newSeries.length} | volumes novos: ${report.addedVolumes} | capas corrigidas para o volume 1: ${report.coverFixes.length} | valores de capa alterados: ${report.priceChanges.length}`,
  ];
  if (report.review.length) {
    lines.push("", "## Séries em espera: nome parecido com séries que você já tem", "",
      "Nada abaixo foi adicionado. Para cada uma, escolha:",
      "- é a mesma série: acrescente `\"id-novo\": \"id-existente\"` em `scripts/collector/series-aliases.json`;",
      "- é outra série: acrescente o id novo em `scripts/collector/series-separate.json`.", "");
    for (const r of report.review) lines.push(`- \`${r.id}\` (${r.volumes} item/volume) parece com ${r.similarTo.map((s) => `\`${s}\``).join(", ")}`);
  }
  if (report.noVolume1.length) lines.push("", `## Séries novas sem o volume 1 coletado (capa provisória)`, "", report.noVolume1.map((id) => `- \`${id}\``).join("\n"));
  if (report.upgraded.length) lines.push("", `## Volumes únicos que viraram coleção (apareceram outros volumes)`, "", report.upgraded.map((id) => `- \`${id}\``).join("\n"));
  if (report.priceChanges.length) lines.push("", "## Valores de capa alterados (centavos)", "", ...report.priceChanges.slice(0, 40).map((c) => `- \`${c.id}\`: ${c.from} -> ${c.to}`));
  if (report.skipped.length) lines.push("", `Ignorados: ${report.skipped.length} (ex.: ${report.skipped.slice(0, 5).join("; ")})`);
  return lines.join("\n") + "\n";
}
