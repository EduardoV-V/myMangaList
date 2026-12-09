import test from "node:test";
import assert from "node:assert/strict";
import { buildPublicProfile, normalizeSettings, newShowcase, validateUsername } from "../../src/lib/profile.js";

const lib = [
  { id: "chainsaw-man", title: "Chainsaw Man", coverUrl: "https://c/csm.jpg", type: "collection", coverPrice: 30, volumes: [{ id: 1, owned: true, pricePaid: 25 }, { id: 2, owned: true }, { id: 3, owned: false }] },
  { id: "tokyo-ghoul", title: "Tokyo Ghoul", coverUrl: "https://c/tg.jpg", type: "collection", coverPrice: 20, volumes: [{ id: 1, owned: true }, { id: 2, owned: true }] },
  { id: "look-back", title: "Look Back", coverUrl: "javascript:alert(1)", type: "single", coverPrice: 43.9, volumes: [{ id: 1, owned: true }] },
];

test("nome de usuário: formato e nomes reservados", () => {
  assert.equal(validateUsername("edu_manga1"), null);
  assert.match(validateUsername("Edu"), /minúsculas/);
  assert.match(validateUsername("ab"), /3 a 20/);
  assert.match(validateUsername("admin"), /disponível/);
});

test("normalizeSettings: limites, tipos válidos, uma vitrine única de cada e no máximo 5 estantes", () => {
  const s = normalizeSettings({
    username: " Edu_X ", visibility: "qualquer", avatarUrl: "javascript:x", bannerUrl: "https://i/b.jpg", bio: "x".repeat(500),
    types: ["manga", "manga", "invalido", "cards"],
    showcases: [
      { id: "a", type: "favorites", title: "", ids: ["1", "2", "3", "4", "5", "6", "7"] },
      { id: "b", type: "favorites", title: "outra" },
      ...Array.from({ length: 7 }, (_, i) => ({ id: `s${i}`, type: "shelf", title: `Estante ${i}`, ids: ["x"] })),
      { type: "desconhecida" },
    ],
  });
  assert.equal(s.username, "edu_x");
  assert.equal(s.visibility, "private");
  assert.equal(s.avatarUrl, "");
  assert.equal(s.bio.length, 300);
  assert.deepEqual(s.types, ["manga", "cards"]);
  assert.equal(s.showcases.filter((x) => x.type === "favorites").length, 1);
  assert.equal(s.showcases[0].title, "Coleções favoritas");
  assert.equal(s.showcases[0].ids.length, 5);
  assert.equal(s.showcases.filter((x) => x.type === "shelf").length, 5);
});

test("perfil privado publica só nome, foto e banner", () => {
  const pub = buildPublicProfile({ username: "edu", visibility: "private", avatarUrl: "https://i/a.jpg", bannerUrl: "", bio: "oi", types: ["manga"], showcases: [newShowcase("stats")] }, lib, "u1");
  assert.deepEqual(pub, { uid: "u1", username: "edu", visibility: "private", avatarUrl: "https://i/a.jpg", bannerUrl: "" });
});

test("perfil público: favoritas, estante, completas e estatísticas; vitrine desativada não sai", () => {
  const fav = { ...newShowcase("favorites"), id: "f", ids: ["tokyo-ghoul", "removida", "chainsaw-man"] };
  const shelf = { ...newShowcase("shelf"), id: "s", title: "Edições de luxo", ids: ["look-back"] };
  const done = { ...newShowcase("completed"), id: "c" };
  const stats = { ...newShowcase("stats"), id: "t" }; // total investido desligado por padrão
  const off = { ...newShowcase("shelf"), id: "o", enabled: false, ids: ["look-back"] };
  const pub = buildPublicProfile({ username: "edu", visibility: "public", types: ["manga"], bio: "oi", showcases: [fav, shelf, done, stats, off] }, lib, "u1");
  assert.equal(pub.showcases.length, 4);
  assert.deepEqual(pub.showcases[0].items.map((c) => [c.id, c.owned, c.total]), [["tokyo-ghoul", 2, 2], ["chainsaw-man", 2, 3]]);
  assert.equal(pub.showcases[1].title, "Edições de luxo");
  assert.equal(pub.showcases[1].items[0].coverUrl, ""); // URL inválida não vai para a página pública
  assert.deepEqual(pub.showcases[2].items.map((c) => c.id), ["look-back", "tokyo-ghoul"]);
  assert.deepEqual(pub.showcases[3].stats, { collections: 3, volumes: 5, completion: 83 });
  const withMoney = buildPublicProfile({ username: "edu", visibility: "public", showcases: [{ ...stats, stats: { invested: true } }] }, lib, "u1");
  assert.deepEqual(withMoney.showcases[0].stats, { invested: 138.9 });
});
