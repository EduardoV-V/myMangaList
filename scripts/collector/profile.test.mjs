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
  assert.deepEqual(s.types, ["manga", "tcg"]); // "cards" (id antigo) virou "tcg"
  assert.equal(s.showcases.filter((x) => x.type === "favorites").length, 1);
  assert.equal(s.showcases[0].title, "Coleções favoritas");
  assert.equal(s.showcases[0].ids.length, 5);
  assert.equal(s.showcases.filter((x) => x.type === "custom").length, 4); // "shelf" antigo vira "custom", no máximo 4
  assert.equal(s.showcases.find((x) => x.type === "custom").ids.length, 1);
});

test("perfil privado publica só nome, foto e banner", () => {
  const pub = buildPublicProfile({ username: "edu", visibility: "private", avatarUrl: "https://i/a.jpg", bannerUrl: "", bio: "oi", types: ["manga"], showcases: [newShowcase("stats")] }, lib, "u1");
  assert.deepEqual(pub, { uid: "u1", username: "edu", visibility: "private", avatarUrl: "https://i/a.jpg", bannerUrl: "" });
});

test("perfil público: favoritas, estante, completas e estatísticas; vitrine desativada não sai", () => {
  const fav = { ...newShowcase("favorites"), id: "f", ids: ["tokyo-ghoul", "removida", "chainsaw-man"] };
  const shelf = { ...newShowcase("custom"), id: "s", title: "Edições de luxo", ids: ["look-back", "tokyo-ghoul", "chainsaw-man"] };
  const done = { ...newShowcase("completed"), id: "c" };
  const stats = { ...newShowcase("stats"), id: "t" }; // total investido desligado por padrão
  const off = { ...newShowcase("custom"), id: "o", enabled: false, ids: ["look-back"] };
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

test("perfil público: sem vitrines só mostra insígnias; custom com menos de 3 itens some; 'procurando' mistura categorias", () => {
  const items = [
    { id: "jogo-zelda-1", title: "Zelda", category: "jogo", type: "single", coverUrl: "https://i/z.jpg", volumes: [{ id: 1, owned: false }] },
    { id: "vinil-x-2", title: "Disco", category: "vinil", type: "single", coverUrl: "https://i/d.jpg", volumes: [{ id: 1, owned: true }] },
    ...lib,
  ];
  const base = { username: "edu", visibility: "public", types: ["jogo", "comics", "xx"] };
  const none = buildPublicProfile({ ...base, showcases: [] }, items, "u1");
  assert.deepEqual(none.types, ["jogo", "hq"]);
  assert.deepEqual(none.showcases, []);
  const custom = { ...newShowcase("custom"), id: "c", ids: ["jogo-zelda-1", "vinil-x-2"] };
  const wanted = { ...newShowcase("wanted"), id: "w", title: "Em busca", ids: ["jogo-zelda-1", "vinil-x-2"] };
  const pub = buildPublicProfile({ ...base, showcases: [custom, wanted] }, items, "u1");
  assert.equal(pub.showcases.length, 1);
  assert.equal(pub.showcases[0].title, "Em busca");
  assert.deepEqual(pub.showcases[0].items.map((c) => c.category), ["jogo", "vinil"]);
});

test("perfil público nunca mostra itens de coleções gerais", () => {
  const items = [{ id: "g1-x-1", title: "Meu pôster", category: "g1", type: "single", coverUrl: "https://i/p.jpg", volumes: [{ id: 1, owned: true }] }, ...lib];
  const fav = { ...newShowcase("favorites"), id: "f", ids: ["g1-x-1", lib[0].id] };
  const pub = buildPublicProfile({ username: "edu", visibility: "public", types: [], showcases: [fav] }, items, "u1");
  assert.deepEqual(pub.showcases[0].items.map((c) => c.id), [lib[0].id]);
});
