// Transforma o texto das lojas em campos limpos do catálogo.
import { jsonLdProducts } from "./extract.mjs";

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** "Collector&#x27;s" / "&apos;" / "&amp;" -> texto normal. */
export const decodeEntities = (text) =>
  String(text ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);

/**
 * "Madoka Magica: Homura's Revenge - Volume 2" -> { series, volume: 2 }
 * "Neon Genesis Evangelion Collector's Edition Vol. 01" -> { series, volume: 1 }
 * Sem número de volume (volume único): volume = null.
 */
export function parseVolumeTitle(title) {
  // Aspas tipográficas viram apóstrofo ("Jojo´s" -> "Jojo's"); o sentido do texto não muda.
  const clean = decodeEntities(title).replace(/[´`’‘]/g, "'").replace(/\s+/g, " ").trim();

  // "Jojo's Bizarre Adventure 46 (Parte 6: Stone Ocean Vol. 07)": o 46 é a posição na lista
  // da editora; o volume da série (7) e o nome da parte vêm entre parênteses.
  const paren = clean.match(/^(.*?)\s*\((.*?)[\s,:–-]*(?:vol(?:ume)?\.?|v\.|#)\s*0*(\d+)\s*\)\s*$/i);
  if (paren && paren[1]) {
    const inner = paren[2].trim();
    const outer = inner ? paren[1].replace(/\s+\d{1,3}$/, "").trim() : paren[1].trim();
    return { series: [outer, inner].filter(Boolean).join(" "), volume: Number(paren[3]) };
  }

  const m = clean.match(/^(.*?)[\s,:–-]*(?:vol(?:ume)?\.?|v\.|#)\s*0*(\d+)\s*$/i);
  if (m && m[1]) return { series: m[1].trim(), volume: Number(m[2]) };
  // "Nao Mexa Comigo, Nagatoro 03": número solto no fim (1 a 3 dígitos), depois de uma letra.
  const bare = clean.match(/^(.*[A-Za-zÀ-ÿ!?.)])\s+0*(\d{1,3})$/);
  return bare ? { series: bare[1].trim(), volume: Number(bare[2]) } : { series: clean, volume: null };
}

const toCents = (value) => {
  const n = typeof value === "string" ? Number(value.replace(",", ".")) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
};

/** Produto a partir do JSON-LD schema.org (VTEX; provavelmente também Magento). */
export function productFromJsonLd(html, sourceUrl) {
  const p = jsonLdProducts(html)[0];
  if (!p) return null;
  const offer = [].concat(p.offers ?? [])[0] ?? {};
  const { series, volume } = parseVolumeTitle(p.name);
  return {
    isbn: String(p.gtin ?? p.gtin13 ?? p.isbn ?? "") || null,
    title: decodeEntities(p.name),
    series,
    volume,
    priceCents: toCents(offer.listPriceWithTaxes ?? offer.price),
    coverUrl: [].concat(p.image ?? [])[0] ?? null,
    releaseDate: p.releaseDate ?? null,
    publisher: decodeEntities(p.brand?.name ?? "") || null,
    sourceUrl,
  };
}

const meta = (html, name) => {
  const tag = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, "i"))?.[0];
  return tag?.match(/content=(["'])([\s\S]*?)\1/i)?.[2] ?? null;
};

/**
 * Loja Integrada (NewPOP): sem JSON-LD. Dados vêm de meta tags e do script de
 * evento da página: full_price = preço de capa, promotional_price = desconto da loja.
 * Usamos sempre o preço de capa (full_price), nunca o promocional.
 */
export function productFromLojaIntegrada(html, sourceUrl) {
  const rawTitle = meta(html, "og:title");
  if (!rawTitle) return null;
  const full = html.match(/full_price:\s*([\d.]+)/)?.[1] ?? html.match(/var produto_preco\s*=\s*([\d.]+)/)?.[1];
  const isbn = (meta(html, "twitter:data1") ?? "").replace(/\D/g, "");
  const category = html.match(/item_category:\s*'([^']*)'/)?.[1];
  const { series, volume } = parseVolumeTitle(rawTitle);
  const image = html.match(/var imagem_grande\s*=\s*"([^"]+)"/)?.[1] ?? meta(html, "og:image");
  return {
    isbn: /^\d{10,13}$/.test(isbn) ? isbn : null,
    title: decodeEntities(rawTitle),
    series,
    volume,
    priceCents: toCents(full),
    coverUrl: image ?? null,
    releaseDate: null,
    publisher: "NewPOP",
    sourceUrl: meta(html, "og:url") ?? sourceUrl,
    ...(category ? { category: decodeEntities(category) } : {}),
  };
}

/**
 * Panini (Magento): JSON-LD Product + preço de tabela no bloco "pricing".
 * Usa regularPrice (preço de capa); se a loja pôr um preço promocional, ele é ignorado.
 */
export function productFromPanini(html, sourceUrl) {
  const product = productFromJsonLd(html, sourceUrl);
  if (!product) return null;
  const regular = html.match(/"regularPrice":\s*([\d.]+)/)?.[1];
  const code = html.match(/collection_code=([A-Za-z0-9]+)/)?.[1];
  return {
    ...product,
    priceCents: toCents(regular) ?? product.priceCents,
    ...(code ? { seriesCode: code } : {}),
  };
}

/**
 * Páginas de produto da Panini linkam o "Próximo volume" e o "Volume mais recente".
 * Seguir "próximo" a partir do vol. 1 percorre a série inteira sem listagens (que o robots.txt bloqueia).
 */
export function paniniVolumeLinks(html) {
  const pick = (label) =>
    html.match(new RegExp(`<span>${label}</span>\\s*<div class="volume-inner"><a href="([^"]+)"`))?.[1] ?? null;
  return { next: pick("Próximo volume"), latest: pick("Volume mais recente") };
}
