import { isItemCategory } from "./categories.js";
// Funções puras de preço e de texto. Valores em reais (número); a conversão
// para centavos entra junto com o novo modelo de dados.

/** Converte número ou texto ("34,90") em número; retorna null se inválido. */
export const toNumber = (value) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value.trim().replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

/** Preço de um volume: valor pago; se não houver, o valor de capa; senão 0. */
export const volumePrice = (volume, coverPrice) =>
  toNumber(volume.pricePaid) ?? toNumber(coverPrice) ?? 0;

/** Total investido: soma dos volumes marcados como possuídos. */
export const collectionTotal = (collection) =>
  (collection.volumes ?? []).reduce(
    (sum, v) => (v.owned === true ? sum + volumePrice(v, collection.coverPrice) : sum),
    0
  );

export const formatPrice = (value) =>
  Number(value).toFixed(2).replace(".", ",");

/** Texto digitado no formulário ("1.234,50" ou "34,9") para número com 2 casas. */
export const parsePrice = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : null;
  let str = String(value).trim();
  if (!str) return null;
  // "1.234,50": com vírgula, os pontos são separador de milhar.
  str = str.includes(",") ? str.replace(/\./g, "").replace(",", ".") : str;
  const parts = str.split(".");
  if (parts.length > 2) str = parts[0] + "." + parts.slice(1).join("");
  const num = parseFloat(str);
  if (Number.isNaN(num) || num < 0) return null;
  return Math.round(num * 100) / 100;
};

/** Número vindo do banco para o campo de texto do formulário. */
export const formatNumberForInput = (value) => {
  if (value === null || value === undefined || value === "") return "";
  return typeof value === "number" ? value.toString().replace(".", ",") : value;
};

/** "Chainsaw Man" -> "chainsaw-man" (ID do documento). */
export const slugify = (name) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const progressLabel = (collection) => {
  // Itens avulsos (CD, jogo...): nunca "volume único".
  if (isItemCategory(collection)) return collection.volumes.some((v) => v.owned) ? "Na coleção" : "Ainda não tenho";
  return collection.type === "single"
    ? "Volume Único"
    : `${collection.volumes.filter((v) => v.owned).length}/${collection.volumes.length} volumes`;
};
