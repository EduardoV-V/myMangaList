// Funções puras das sugestões de catálogo (usadas pelo site e pelos scripts de curadoria).
import { DEFAULT_CATEGORY, categoryOf, isItemCategory } from "./categories.js";
import { slugify } from "./prices.js";

export const MAX_TITLE = 120;
export const MAX_VOLUMES = 300;

export const cleanText = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
export const isHttpUrl = (value) => /^https?:\/\/[^\s]+$/i.test(String(value ?? "")) && String(value).length <= 500;
const toCents = (reais) => (typeof reais === "number" && Number.isFinite(reais) && reais >= 0 ? Math.round(reais * 100) : null);

/** Uma coleção que veio do catálogo (tem catalogId) é uma CORREÇÃO; as demais são NOVAS. */
export function suggestionTarget(collection) {
  if (collection.catalogId) return { kind: "edit", targetId: String(collection.catalogId) };
  // Mangá novo: o id é o nome. Demais categorias: o id do próprio item (nome + código), então
  // "Zelda (Switch)" e "Zelda (Nintendo 64)" são sugestões diferentes e o admin pode juntar o que for repetido.
  const own = categoryOf(collection) !== DEFAULT_CATEGORY && collection.libraryId;
  return { kind: "new", targetId: own ? String(collection.libraryId) : slugify(collection.title ?? "") };
}

/** Monta o que será enviado. Não leva dados pessoais da coleção (volumes possuídos, valor pago). */
export function buildSuggestion(collection, note = "") {
  const { kind, targetId } = suggestionTarget(collection);
  const title = cleanText(collection.title, MAX_TITLE);
  if (!title || !targetId) throw new Error("A coleção precisa de um nome.");
  if (!isHttpUrl(collection.coverUrl)) throw new Error("A capa precisa ser um link http(s) válido.");
  const category = categoryOf(collection);
  const type = isItemCategory(category) || collection.type === "single" ? "single" : "collection";
  const volumes =
    type === "single"
      ? []
      : (collection.volumes ?? [])
          .map((v) => ({ n: Number(v.id ?? v.n), title: cleanText(v.title, 150), coverUrl: isHttpUrl(v.coverUrl) ? v.coverUrl : "" }))
          .filter((v) => Number.isInteger(v.n) && v.n > 0 && v.n < 1000)
          .slice(0, MAX_VOLUMES);
  const price = Number(collection.coverPrice);
  return {
    kind,
    targetId,
    category,
    title,
    type,
    coverUrl: collection.coverUrl.trim(),
    coverPrice: collection.coverPrice != null && collection.coverPrice !== "" && Number.isFinite(price) && price >= 0 ? price : null,
    volumes,
    note: cleanText(note, 500),
  };
}

/**
 * O que precisa mudar no catálogo para chegar ao que foi sugerido.
 * `current` é a série atual do catálogo (ou null se não existe). Devolve null quando não há diferença.
 * Série nova: leva tudo. Série existente: só o que mudou (nada é removido).
 */
export function makeOverlay(current, edited) {
  const volumes = {};
  const wanted = edited.volumes ?? [];
  if (!current) {
    for (const v of wanted) volumes[v.n] = { title: cleanText(v.title, 150), coverUrl: isHttpUrl(v.coverUrl) ? v.coverUrl : "" };
    return {
      title: cleanText(edited.title, MAX_TITLE),
      type: edited.type === "single" ? "single" : "collection",
      coverUrl: edited.coverUrl,
      coverPriceCents: toCents(edited.coverPrice),
      volumes,
    };
  }
  const overlay = {};
  const title = cleanText(edited.title, MAX_TITLE);
  if (title && title !== current.title) overlay.title = title;
  if (isHttpUrl(edited.coverUrl) && edited.coverUrl !== current.coverUrl) overlay.coverUrl = edited.coverUrl;
  const cents = toCents(edited.coverPrice);
  if (cents != null && cents !== current.coverPriceCents) overlay.coverPriceCents = cents;
  if (current.type === "single" && edited.type === "collection" && wanted.length > 0) overlay.type = "collection";
  if (current.type === "collection" || overlay.type) {
    const have = new Map((current.volumes ?? []).map((v) => [Number(v.n), v]));
    for (const v of wanted) {
      const old = have.get(v.n);
      const change = {};
      const vt = cleanText(v.title, 150);
      if (vt && vt !== old?.title) change.title = vt;
      if (isHttpUrl(v.coverUrl) && v.coverUrl !== old?.coverUrl) change.coverUrl = v.coverUrl;
      if (!old && !change.title) change.title = `${overlay.title ?? current.title} #${String(v.n).padStart(2, "0")}`;
      if (Object.keys(change).length) volumes[v.n] = change;
    }
  }
  if (Object.keys(volumes).length) overlay.volumes = volumes;
  return Object.keys(overlay).length ? overlay : null;
}

/** Resumo legível das diferenças, para o administrador. */
export function describeOverlay(current, overlay) {
  if (!overlay) return [];
  if (!current) return [`Nova série com ${Object.keys(overlay.volumes ?? {}).length} volume(s)`];
  const lines = [];
  if (overlay.title) lines.push(`Nome: «${current.title}» → «${overlay.title}»`);
  if (overlay.coverUrl) lines.push("Capa da coleção alterada");
  if (overlay.coverPriceCents != null) lines.push(`Valor de capa: ${current.coverPriceCents ?? "—"} → ${overlay.coverPriceCents} (centavos)`);
  if (overlay.type) lines.push("Volume único passa a ser coleção");
  const have = new Set((current.volumes ?? []).map((v) => Number(v.n)));
  const added = Object.keys(overlay.volumes ?? {}).map(Number).filter((n) => !have.has(n));
  const changed = Object.keys(overlay.volumes ?? {}).map(Number).filter((n) => have.has(n));
  if (added.length) lines.push(`Volumes novos: ${added.join(", ")}`);
  if (changed.length) lines.push(`Volumes alterados: ${changed.join(", ")}`);
  return lines;
}
