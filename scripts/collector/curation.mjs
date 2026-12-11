// Edições aprovadas por você (data/curation.json) aplicadas sobre o catálogo.
// É reaplicado depois de toda coleta e de todo rebuild, então as correções nunca se perdem.
//
// Formato de data/curation.json:
//   { "id-da-serie": { "title"?, "type"?, "coverUrl"?, "coverPriceCents"?, "volumes"?: { "12": { "title"?, "coverUrl"? } } } }
// Série que não existe no catálogo é criada (precisa de title, type e coverUrl); a existente só recebe o que está no arquivo.

import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { cleanText, isHttpUrl, MAX_TITLE } from "../../src/lib/suggestion.js";
import { buildIndex, formatIndex, validateCatalog } from "./merge.mjs";

const pad = (n) => String(n).padStart(2, "0");

/** Junta um overlay novo ao arquivo de curadoria (volumes campo a campo). */
export function mergeOverlay(curation, id, overlay) {
  const old = curation[id] ?? {};
  const { volumes: newVolumes = {}, ...fields } = overlay;
  const volumes = { ...(old.volumes ?? {}) };
  for (const [n, change] of Object.entries(newVolumes)) volumes[n] = { ...(volumes[n] ?? {}), ...change };
  curation[id] = { ...old, ...fields, ...(Object.keys(volumes).length ? { volumes } : {}) };
  return curation;
}

/** Ids que a coleta não pode mais mexer: edição completa feita no admin (`replace`) ou série removida (`removed`). */
export const lockedIds = (curation) => new Set(Object.entries(curation ?? {}).filter(([, e]) => e?.replace || e?.removed).map(([id]) => id));

/**
 * Edição completa (admin): a lista `list` é a versão final dos volumes, numerados pela posição (1, 2, 3...).
 * Formato: { replace: true, title, type, coverUrl, coverPriceCents, list: [{ title, coverUrl }] }
 */
function replacement(id, entry) {
  const title = cleanText(entry.title, MAX_TITLE);
  if (!title || !isHttpUrl(entry.coverUrl) || !["single", "collection"].includes(entry.type)) return null;
  const list = entry.type === "single" ? [] : (entry.list ?? []).slice(0, 300);
  return {
    id,
    title,
    type: entry.type,
    coverUrl: entry.coverUrl,
    coverPriceCents: Number.isInteger(entry.coverPriceCents) && entry.coverPriceCents >= 0 ? entry.coverPriceCents : null,
    volumes: list.map((v, i) => ({ n: i + 1, title: cleanText(v.title, 150) || `${title} #${pad(i + 1)}`, coverUrl: isHttpUrl(v.coverUrl) ? v.coverUrl : "" })),
  };
}

/** Aplica a curadoria. Não altera `series`; devolve { series, applied, skipped }. */
export function applyCuration(series, curation) {
  const result = structuredClone(series);
  const applied = [];
  const skipped = [];
  for (const [id, entry] of Object.entries(curation ?? {})) {
    if (entry.removed) {
      delete result[id];
      applied.push(id);
      continue;
    }
    if (entry.replace) {
      const next = replacement(id, entry);
      if (next) {
        result[id] = next;
        applied.push(id);
      } else skipped.push(`${id}: edição completa sem nome, capa ou tipo válidos`);
      continue;
    }
    let s = result[id];
    if (!s) {
      const title = cleanText(entry.title, MAX_TITLE);
      if (!title || !isHttpUrl(entry.coverUrl) || !["single", "collection"].includes(entry.type)) {
        skipped.push(`${id}: série inexistente e sem dados suficientes para criar`);
        continue;
      }
      s = result[id] = { id, title, type: entry.type, coverUrl: entry.coverUrl, coverPriceCents: null, volumes: [] };
    }
    if (entry.title) s.title = cleanText(entry.title, MAX_TITLE) || s.title;
    if (isHttpUrl(entry.coverUrl)) s.coverUrl = entry.coverUrl;
    if (Number.isInteger(entry.coverPriceCents) && entry.coverPriceCents >= 0) s.coverPriceCents = entry.coverPriceCents;
    if (entry.type === "collection" && s.type === "single") {
      s.type = "collection";
      s.volumes = [{ n: 1, title: `${s.title} #01`, coverUrl: s.coverUrl }];
    }
    if (s.type === "collection") {
      for (const [key, change] of Object.entries(entry.volumes ?? {})) {
        const n = Number(key);
        if (!Number.isInteger(n) || n <= 0 || n >= 1000) continue;
        let v = s.volumes.find((x) => Number(x.n) === n);
        if (!v) s.volumes.push((v = { n, title: `${s.title} #${pad(n)}`, coverUrl: "" }));
        if (change.title) v.title = cleanText(change.title, 150) || v.title;
        if (isHttpUrl(change.coverUrl)) v.coverUrl = change.coverUrl;
      }
      s.volumes.sort((a, b) => Number(a.n) - Number(b.n));
      // A capa da coleção acompanha o volume 1, a menos que a curadoria tenha definido outra.
      const first = s.volumes.find((v) => Number(v.n) === 1 && v.coverUrl);
      if (first && entry.coverUrl === undefined) s.coverUrl = first.coverUrl;
    }
    applied.push(id);
  }
  return { series: result, applied, skipped };
}

/** Curadoria e catálogo por categoria: mangá fica onde sempre esteve; as demais têm arquivos próprios. */
export const curationPath = (category = "manga") => (category === "manga" ? "data/curation.json" : `data/curation-${category}.json`);
export const catalogDir = (category = "manga") => `public/catalog/${category}`;

export const readCuration = (path = "data/curation.json") => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {});
export const writeCuration = (curation, path = "data/curation.json") => {
  const sorted = Object.fromEntries(Object.entries(curation).sort(([a], [b]) => a.localeCompare(b)));
  mkdirSync(dirname(path), { recursive: true }); // a pasta data/ pode não existir no repositório
  writeFileSync(path, JSON.stringify(sorted, null, 2) + "\n");
};

export function loadCatalog(dir = "public/catalog/manga") {
  const series = {};
  if (!existsSync(`${dir}/series`)) return series; // categoria que ainda não tem catálogo
  for (const file of readdirSync(`${dir}/series`)) {
    const s = JSON.parse(readFileSync(`${dir}/series/${file}`, "utf8"));
    series[s.id] = s;
  }
  return series;
}

/** Grava só o que mudou e refaz o index.json. */
export function saveCatalog(before, after, dir = "public/catalog/manga") {
  const problems = validateCatalog(after);
  if (problems.length) throw new Error(`Catálogo incoerente, nada foi gravado:\n${problems.join("\n")}`);
  let written = 0;
  mkdirSync(`${dir}/series`, { recursive: true });
  for (const [id, s] of Object.entries(after)) {
    if (JSON.stringify(s) === JSON.stringify(before[id])) continue;
    writeFileSync(`${dir}/series/${id}.json`, JSON.stringify(s));
    written++;
  }
  for (const id of Object.keys(before)) if (!(id in after)) unlinkSync(`${dir}/series/${id}.json`);
  writeFileSync(`${dir}/index.json`, formatIndex(buildIndex(after)));
  return written;
}
