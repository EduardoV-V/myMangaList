// Extração genérica: sitemaps e dados estruturados (schema.org Product em JSON-LD).

export const sitemapLocs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s][^<]*?)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, "&"));
export const isSitemapIndex = (xml) => /<sitemapindex/i.test(xml);

/** Todos os objetos JSON-LD da página (inclusive dentro de @graph). */
export function jsonLdObjects(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1].trim());
      for (const item of Array.isArray(data) ? data : [data]) {
        out.push(item, ...(Array.isArray(item?.["@graph"]) ? item["@graph"] : []));
      }
    } catch {
      /* JSON-LD inválido: ignora */
    }
  }
  return out.filter(Boolean);
}

export const jsonLdProducts = (html) =>
  jsonLdObjects(html).filter((o) => [].concat(o["@type"] ?? []).includes("Product"));

export function metaTags(html) {
  const tags = {};
  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["']([^"']+)["'][^>]*content=["']([^"']*)["']/gi)) {
    tags[m[1]] = m[2];
  }
  return tags;
}
