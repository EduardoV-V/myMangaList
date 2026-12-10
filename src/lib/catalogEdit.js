// Edição completa de uma coleção do catálogo pelo administrador (funções puras, usadas pelo site e pelos scripts).
// Diferente das sugestões (que só acrescentam), aqui a lista de volumes é a versão FINAL: os números são a posição
// na lista (1, 2, 3...), então remover ou reordenar volumes nunca deixa buracos.
import { cleanText, isHttpUrl, MAX_TITLE, MAX_VOLUMES } from "./suggestion.js";

const pad = (n) => String(n).padStart(2, "0");
export const defaultVolumeTitle = (title, n) => `${title} #${pad(n)}`;

/** Série do catálogo -> estado do formulário. `base` guarda o nome original para reconhecer títulos padrão. */
export function formFromSeries(series) {
  return {
    id: series.id,
    isNew: false,
    base: series.title,
    title: series.title,
    type: series.type,
    coverUrl: series.coverUrl ?? "",
    price: series.coverPriceCents != null ? String(series.coverPriceCents / 100).replace(".", ",") : "",
    volumes: [...(series.volumes ?? [])].sort((a, b) => Number(a.n) - Number(b.n)).map((v, i) => ({ key: i, title: v.title ?? "", coverUrl: v.coverUrl ?? "" })),
  };
}

/** Edição guardada (ainda não publicada) -> estado do formulário. */
export function formFromEdit(id, edit, base = edit.title) {
  return {
    id,
    isNew: false,
    base,
    title: edit.title,
    type: edit.type,
    coverUrl: edit.coverUrl ?? "",
    price: edit.coverPriceCents != null ? String(edit.coverPriceCents / 100).replace(".", ",") : "",
    volumes: (edit.list ?? []).map((v, i) => ({ key: i, title: v.title ?? "", coverUrl: v.coverUrl ?? "" })),
  };
}

const parseReais = (text) => {
  const s = String(text ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
};

/**
 * Valida o formulário e devolve o documento da edição: { title, type, coverUrl, coverPriceCents, list }.
 * Títulos de volume no padrão "Nome #NN" (os gerados automaticamente) são refeitos com a nova posição e o nome novo.
 */
export function buildEdit(form) {
  const title = cleanText(form.title, MAX_TITLE);
  if (!title) throw new Error("A coleção precisa de um nome.");
  const type = form.type === "single" ? "single" : "collection";
  const cents = parseReais(form.price);
  if (Number.isNaN(cents)) throw new Error("Valor de capa inválido.");
  const rows = type === "single" ? [] : form.volumes ?? [];
  if (type === "collection" && rows.length === 0) throw new Error("Uma coleção precisa de pelo menos um volume.");
  if (rows.length > MAX_VOLUMES) throw new Error(`No máximo ${MAX_VOLUMES} volumes.`);
  const old = form.base ? new RegExp(`^${form.base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} #\\d+$`) : null;
  const list = rows.map((v, i) => {
    const text = cleanText(v.title, 150);
    const generated = !text || (old && old.test(text)) || new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} #\\d+$`).test(text);
    const url = String(v.coverUrl ?? "").trim();
    if (url && !isHttpUrl(url)) throw new Error(`O link da capa do volume ${i + 1} não é válido.`);
    return { title: generated ? defaultVolumeTitle(title, i + 1) : text, coverUrl: url };
  });
  // A capa da coleção é a do volume 1, a menos que você tenha digitado outra.
  const coverUrl = String(form.coverUrl ?? "").trim() || list[0]?.coverUrl || "";
  if (!isHttpUrl(coverUrl)) throw new Error("A coleção precisa de um link de capa válido (http/https).");
  return { title, type, coverUrl, coverPriceCents: cents, list };
}

/** Remove da lista o volume de índice `from` e o coloca em `to` (a numeração é refeita pela posição). */
export function moveItem(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
