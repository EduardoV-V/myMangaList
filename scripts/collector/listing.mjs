import { productFromFaststore } from "./normalize.mjs";

// Páginas de categoria da Panini (Magento): 12 produtos por página, "Produtos 1-12 de 43", ?p=N.

/** { urls: [produtos da página], total: nº de produtos da categoria } */
export function paniniListing(html) {
  const urls = [
    ...new Set([...html.matchAll(/<a href="(https:\/\/panini\.com\.br\/[^"/?#]+)"[^>]*class="product photo product-item-photo"/g)].map((m) => m[1])),
  ];
  const total = Number(html.match(/<p class="toolbar-amount"[\s\S]*?de <span class="toolbar-number">(\d+)<\/span>/)?.[1] ?? 0);
  return { urls, total: total || urls.length };
}

/**
 * Listagem da Companhia das Letras (FastStore): os produtos vêm no JSON da página (__NEXT_DATA__).
 * { total: nº de produtos da categoria, items: produtos desta página } ou null se a página não tem a listagem.
 */
export function companhiaListing(html, origin = "https://www.companhiadasletras.com.br") {
  const raw = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!raw) return null;
  let products;
  try {
    products = JSON.parse(raw).props?.pageProps?.data?.search?.products;
  } catch {
    return null;
  }
  if (!products?.edges) return null;
  return {
    total: Number(products.pageInfo?.totalCount) || 0,
    items: products.edges.map((e) => productFromFaststore(e.node, origin)).filter(Boolean),
  };
}
