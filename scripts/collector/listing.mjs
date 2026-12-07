// Páginas de categoria da Panini (Magento): 12 produtos por página, "Produtos 1-12 de 43", ?p=N.

/** { urls: [produtos da página], total: nº de produtos da categoria } */
export function paniniListing(html) {
  const urls = [
    ...new Set([...html.matchAll(/<a href="(https:\/\/panini\.com\.br\/[^"/?#]+)"[^>]*class="product photo product-item-photo"/g)].map((m) => m[1])),
  ];
  const total = Number(html.match(/<p class="toolbar-amount"[\s\S]*?de <span class="toolbar-number">(\d+)<\/span>/)?.[1] ?? 0);
  return { urls, total: total || urls.length };
}
