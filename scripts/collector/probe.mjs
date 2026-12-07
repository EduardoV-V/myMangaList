// Inspeciona UMA página ou sitemap de uma loja, respeitando o robots.txt.
// Serve para ajustar o coletor a cada loja. Roda na sua máquina.
//
//   node scripts/collector/probe.mjs https://loja.com/produto-x           (resumo do produto)
//   node scripts/collector/probe.mjs https://loja.com/produto-x --html a.html   (salva o HTML)
//   node scripts/collector/probe.mjs https://loja.com/sitemap.xml --sitemap     (lista URLs)
//   ... --sitemap --out urls.txt   (salva todas as URLs em arquivo)

import { writeFileSync } from "node:fs";
import { PoliteClient } from "./http.mjs";
import { isSitemapIndex, jsonLdProducts, metaTags, sitemapLocs } from "./extract.mjs";

const [url, ...flags] = process.argv.slice(2);
if (!url) {
  console.error("Uso: node scripts/collector/probe.mjs URL [--sitemap] [--html arquivo.html]");
  process.exit(1);
}
const client = new PoliteClient();

try {
  const page = await client.get(url);

  if (flags.includes("--sitemap")) {
    const locs = sitemapLocs(page.text);
    console.log(isSitemapIndex(page.text) ? `Índice de sitemaps: ${locs.length} arquivo(s)` : `Sitemap: ${locs.length} URL(s)`);
    console.log(locs.slice(0, 15).join("\n"));
    const out = flags[flags.indexOf("--out") + 1];
    if (flags.includes("--out") && out) {
      writeFileSync(out, locs.join("\n") + "\n");
      console.log(`Lista completa (${locs.length} URLs) salva em ${out}`);
    }
  } else {
    const products = jsonLdProducts(page.text);
    const meta = metaTags(page.text);
    console.log(JSON.stringify({
      url: page.url,
      title: page.text.match(/<title[^>]*>([^<]*)/i)?.[1]?.trim(),
      meta: Object.fromEntries(Object.entries(meta).filter(([k]) => /^(og:|product:|twitter:)/.test(k))),
      jsonLdProducts: products.length,
      product: products[0] ?? null,
    }, null, 2));
    const i = flags.indexOf("--html");
    if (i >= 0 && flags[i + 1]) {
      writeFileSync(flags[i + 1], page.text);
      console.log(`HTML salvo em ${flags[i + 1]}`);
    }
  }
} catch (error) {
  console.error("Erro:", error.message);
  process.exit(1);
}
