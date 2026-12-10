import test from "node:test";
import assert from "node:assert/strict";
import { companhiaApiListing } from "./listing.mjs";

test("Companhia: listagem pela API de busca da VTEX", () => {
  const json = JSON.stringify({
    recordsFiltered: 1617,
    products: [
      {
        productName: "Fire Punch Vol. 08",
        linkText: "9786559828494-fire-punch-vol--08",
        brand: "JBC",
        items: [{ ean: "9786559828494", images: [{ imageUrl: "https://x/capa.jpg?v=123" }], sellers: [{ commertialOffer: { ListPrice: 49.9, Price: 44.9 } }] }],
      },
      { productName: "", linkText: "sem-nome" },
    ],
  });
  const r = companhiaApiListing(json);
  assert.equal(r.total, 1617);
  assert.equal(r.items.length, 1);
  assert.deepEqual(r.items[0], {
    isbn: "9786559828494", title: "Fire Punch Vol. 08", series: "Fire Punch", volume: 8, priceCents: 4990,
    coverUrl: "https://x/capa.jpg", releaseDate: null, publisher: "JBC",
    sourceUrl: "https://www.companhiadasletras.com.br/9786559828494-fire-punch-vol--08/p",
  });
  assert.equal(companhiaApiListing("<html>"), null);
  assert.equal(companhiaApiListing("{}"), null);
});
