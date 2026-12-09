// Agrupa as URLs de um sitemap por série, para classificar cada série com UMA requisição
// (em vez de uma por volume) antes de coletar os volumes.

const SKU_SUFFIX = /-[a-z]{2,6}\d{3}[a-z0-9]{0,3}$/; // ...-achai001r7
const VOLUME_SUFFIX = /-vols?-\d.*$/; // ...-vol-13-31
const NUMBER_SUFFIX = /-\d{1,3}$/; // ...-nagatoro-03

/** "https://x/chainsaw-man-vol-1-achai001r7" -> "chainsaw-man". Subcaminhos (categorias) -> null. */
export function groupKey(url) {
  const parts = new URL(url).pathname.split("/").filter(Boolean);
  if (parts.length !== 1) return null;
  const key = parts[0].toLowerCase().replace(SKU_SUFFIX, "").replace(VOLUME_SUFFIX, "").replace(NUMBER_SUFFIX, "");
  return key || null;
}

/** Map chave -> URLs (ordem do sitemap). */
export function groupUrls(urls) {
  const groups = new Map();
  for (const url of urls) {
    const key = groupKey(url);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(url);
  }
  return groups;
}

/**
 * Séries de verdade têm vários volumes ou um sufixo de volume/código na URL; páginas
 * institucionais e promoções ("black-friday-panini") não. Serve para classificar estas por último.
 */
export function looksLikeSeries(key, urls) {
  const slug = new URL(urls[0]).pathname.split("/").filter(Boolean)[0]?.toLowerCase();
  return urls.length > 1 || slug !== key;
}

// NewPOP: o sitemap traz também brindes (copos, moletom, bolsas, bonés) e endereços antigos ou quebrados.
const NEWPOP_MERCH = /(^|-)(copo|balde|moletom|bolsa|decora|camiseta|caneca|ecobag)(-|$)|^bone-/i;

/** A URL do sitemap da NewPOP parece um livro/mangá da loja (e não brinde ou endereço antigo)? */
export function isNewpopProduct(url) {
  const u = new URL(url);
  if (u.hostname !== "www.lojanewpop.com.br") return false;
  const parts = u.pathname.split("/").filter(Boolean);
  // Há produtos com um código antes da barra ("/en36jsmgj-/nome-do-produto"): vale o último trecho.
  const slug = parts.length === 2 && parts[0].endsWith("-") ? parts[1] : parts.length === 1 ? parts[0] : null;
  if (!slug || /\.html$/i.test(slug) || /^none-*$/i.test(slug)) return false;
  return !NEWPOP_MERCH.test(slug);
}
