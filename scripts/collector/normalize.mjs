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
  let clean = decodeEntities(title).replace(/[´`’‘]/g, "'").replace(/\s+/g, " ").trim();

  // Variantes, pré-venda e extras do mesmo volume ("(Capa Variante)", "(Pré-venda reimpressão)",
  // "(com Itens Exclusivos 1, 2 e 3)", "com marcador de página", "(Edição Histórica)"): não são outro volume.
  let variant = false;
  const strip = (re) => {
    if (!re.test(clean)) return;
    variant = true;
    clean = clean.replace(re, " ").replace(/\s+/g, " ").trim().replace(/\s*[-–:]$/, "");
  };
  const EXTRA = "pr[eé][\\s-]?venda|reimpress[aã]o|capa variante|sobrecapa variante|edi[cç][aã]o (?:especial|hist[oó]rica|limitada|de colecionador)|(?:com|acompanha|inclui)\\b[^)]*|brinde|marcador|postais?|livreto|itens? exclusivos?";
  for (let i = 0; i < 4; i++) {
    const before = clean;
    strip(new RegExp(`\\s*\\(\\s*(?:${EXTRA})[^)]*\\)`, "i")); // entre parênteses, em qualquer posição
    strip(/(?:\s*[-–]\s*|\s+)(?:capa variante(?: postal)?|sobrecapa variante|edi[cç][aã]o especial|com itens exclusivos|com marcador exclusivo)\s*$/i);
    strip(/\s+(?:com|acompanha)\s+(?:marcador|postais?|livreto|brinde|itens? exclusivos?)\b.*$/i); // sem parênteses
    strip(/\s+pr[eé][\s-]?venda(?:\s+reimpress[aã]o)?\s*$/i);
    if (clean === before) break;
  }
  // Volume único: "(Volume Único)", "(Livro em Volume Único)", "(Livro)" no fim: sem número.
  const single = /\s*[-–:]?\s*\((?:livro(?: em)? )?(?:volume )?[uú]nico[^)]*\)|\s*\(livro\)\s*$/i;
  if (single.test(clean)) clean = clean.replace(single, "").trim();

  // "Dragon Ball Vol. 34 - Edição Definitiva (Capa Dura)": a edição faz parte do nome da série.
  let edition = "";
  const def = clean.match(/^(.*?)\s*[-–]\s*(edi[cç][aã]o definitiva)(?:\s*\(capa dura\))?\s*$/i);
  if (def && /\d/.test(def[1])) {
    clean = def[1].trim();
    edition = " Edição Definitiva";
  }
  const ROMAN = { II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
  const done = (series, volume) => {
    let name = series.trim();
    // "Sword Art Online: Unital Ring II Vol. 23": o numeral romano marca a fase da série, não outra coleção.
    const roman = name.match(/^(.*\S)\s+(II|III|IV|V|VI|VII|VIII|IX|X)$/i);
    if (roman && volume != null && volume > ROMAN[roman[2].toUpperCase()]) name = roman[1];
    return { series: name + edition, volume, ...(variant ? { variant } : {}) };
  };
  // "Divina Comédia: Volume 2 (Go Nagai)": o que vem entre parênteses depois do número é só informação extra.
  const after = clean.match(/^(.*?(?:vol(?:ume)?\.?|v\.|#|livro)\s*0*\d+)\s*\([^)\d]*\)\s*$/i);
  if (after) clean = after[1];

  const paren = clean.match(/^(.*?)\s*\((.*?)[\s,:–-]*(?:vol(?:ume)?\.?|v\.|#|livro)\s*0*(\d+)\s*\)\s*$/i);
  if (paren && paren[1]) {
    const inner = paren[2].trim();
    const outer = inner ? paren[1].replace(/\s+\d{1,3}$/, "").trim() : paren[1].trim();
    return done([outer, inner].filter(Boolean).join(" "), Number(paren[3]));
  }
  // "Vol. 3", "Vol. 3 - Subtítulo", "Vol. 3: Subtítulo"
  const m = clean.match(/^(.*?)[\s,:–-]*(?:vol(?:ume)?\.?|v\.|#|livro)\s*0*(\d+)(?:\s*[-–:]\s*.+)?$/i);
  if (m && m[1]) return done(m[1], Number(m[2]));
  // Número solto no fim, com ou sem separador: "Série 03", "Série - 03", "Série -13".
  const bare = clean.match(/^(.*[A-Za-zÀ-ÿ!?.)])[\s,:–-]+0*(\d{1,3})$/);
  if (bare) return done(bare[1], Number(bare[2]));
  // "Dragon Ball Gaiden 01 - Subtítulo": número com zero à esquerda seguido de subtítulo.
  const sub = clean.match(/^(.*[A-Za-zÀ-ÿ!?.)])\s+0(\d)\s+[-–]\s+.+$/);
  if (sub) return done(sub[1], Number(sub[2]));
  return done(clean, null);
}

export const toCents = (value) => {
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

/**
 * Loja FastStore/VTEX (Companhia das Letras): cada item da listagem já traz nome, preço, capa e ISBN.
 * listPrice é o preço de capa (o `price` pode ser promocional).
 */
export function productFromFaststore(node, origin) {
  const title = decodeEntities(node?.isVariantOf?.name ?? node?.name ?? "").replace(/\s+/g, " ").trim();
  if (!title || !node?.slug) return null;
  const spec = (name) => node.specifications?.find((x) => x.name === name)?.value;
  const [day, month, year] = String(spec("Lançamento") ?? "").split("/");
  const offer = node.offers?.offers?.[0];
  const { series, volume, variant } = parseVolumeTitle(title);
  return {
    isbn: /^\d{10,13}$/.test(node.gtin ?? "") ? node.gtin : null,
    title,
    series,
    volume,
    ...(variant ? { variant } : {}),
    priceCents: toCents(offer?.listPrice ?? node.offers?.lowPrice),
    coverUrl: node.image?.[0]?.url?.replace(/\?v=\d+$/, "") ?? null,
    releaseDate: year ? `${year}-${month}-${day}` : null,
    publisher: node.brand?.name ?? "Companhia das Letras",
    sourceUrl: `${origin}/${node.slug}/p`,
  };
}
