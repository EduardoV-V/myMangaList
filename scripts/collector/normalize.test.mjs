import test from "node:test";
import assert from "node:assert/strict";
import { decodeEntities, parseVolumeTitle, productFromJsonLd, productFromLojaIntegrada } from "./normalize.mjs";

test("decodeEntities", () => {
  assert.equal(decodeEntities("Collector&#x27;s &amp; Co&apos;s &quot;x&quot; &#39;y&#39;"), `Collector's & Co's "x" 'y'`);
});

test("parseVolumeTitle", () => {
  assert.deepEqual(parseVolumeTitle("Madoka Magica: Homura&#39;s Revenge - Volume 2"), { series: "Madoka Magica: Homura's Revenge", volume: 2 });
  assert.deepEqual(parseVolumeTitle("Neon Genesis Evangelion Collector&apos;s Edition Vol. 01"), { series: "Neon Genesis Evangelion Collector's Edition", volume: 1 });
  assert.deepEqual(parseVolumeTitle("A Voz do Silêncio #02"), { series: "A Voz do Silêncio", volume: 2 });
  assert.deepEqual(parseVolumeTitle("Look Back"), { series: "Look Back", volume: null });
  assert.deepEqual(parseVolumeTitle("Não Mexa Comigo, Nagatoro 03"), { series: "Não Mexa Comigo, Nagatoro", volume: 3 });
  assert.deepEqual(parseVolumeTitle("Wolverine 2025"), { series: "Wolverine 2025", volume: null });
});

test("produto da Companhia das Letras (JSON-LD real, resumido)", () => {
  const ld = {
    "@type": "Product", name: "Neon Genesis Evangelion Collector&apos;s Edition Vol. 01", gtin: "9786555943412",
    releaseDate: "2025-02-25", image: ["https://ciadasletras.vtexassets.com/arquivos/ids/216538/capa.jpg?v=1"],
    brand: { "@type": "Brand", name: "JBC" }, offers: { price: 84.9, listPriceWithTaxes: 84.9 },
  };
  const html = `<script type="application/ld+json">${JSON.stringify(ld)}</script>`;
  assert.deepEqual(productFromJsonLd(html, "https://x/p"), {
    isbn: "9786555943412", title: "Neon Genesis Evangelion Collector's Edition Vol. 01",
    series: "Neon Genesis Evangelion Collector's Edition", volume: 1, priceCents: 8490,
    coverUrl: "https://ciadasletras.vtexassets.com/arquivos/ids/216538/capa.jpg?v=1",
    releaseDate: "2025-02-25", publisher: "JBC", sourceUrl: "https://x/p",
  });
});

test("produto da NewPOP (Loja Integrada, HTML real resumido)", () => {
  const html = `<meta property="og:url" content="https://www.lojanewpop.com.br/madoka-homura02" />
  <meta property="og:title" content="Madoka Magica: Homura&#39;s Revenge - Volume 2" />
  <meta property="og:image" content="https://cdn.awsli.com.br/800x800/54/54752/produto/172159592/5e97d7feee.jpg" />
  <meta name="twitter:data1" content="9788583622239" />
  <script>var imagem_grande = "https://cdn.awsli.com.br/2500x2500/54/54752/produto/172159592/5e97d7feee.jpg";
  var produto_preco = 26.32;</script>
  <script>var body = { item_category: 'Madoka Magica', full_price: 32.90, promotional_price: 26.32, price: 26.32 };</script>`;
  assert.deepEqual(productFromLojaIntegrada(html, "https://x/p"), {
    isbn: "9788583622239", title: "Madoka Magica: Homura's Revenge - Volume 2",
    series: "Madoka Magica: Homura's Revenge", volume: 2, priceCents: 3290,
    coverUrl: "https://cdn.awsli.com.br/2500x2500/54/54752/produto/172159592/5e97d7feee.jpg",
    releaseDate: null, publisher: "NewPOP", sourceUrl: "https://www.lojanewpop.com.br/madoka-homura02",
    category: "Madoka Magica",
  });
  assert.equal(productFromLojaIntegrada("<html></html>", "x"), null);
});
