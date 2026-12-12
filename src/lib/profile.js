// Regras e montagem do perfil compartilhável (funções puras, sem Firebase).
//
// Dois documentos:
//   userProfiles/{uid}      configurações completas, só o dono lê e grava (inclui vitrines desativadas)
//   profiles/{username}     o que qualquer pessoa com o link vê, montado a partir das configurações e da biblioteca
// Perfil privado publica só nome de usuário, foto e banner.

import { CATEGORIES, categoryOf, isGeneral } from "./categories.js";
import { collectionTotal } from "./prices.js";

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const RESERVED = ["admin", "administrador", "suporte", "support", "mymangalist", "moderador", "root", "sistema", "login", "perfil", "catalogo"];

export const MAX_BIO = 300;
export const MAX_SHOWCASES = 8;
export const MAX_CUSTOM = 4; // vitrines customizáveis
export const CUSTOM_MIN = 3; // itens por vitrine customizável (menos que isso não aparece no perfil público)
export const CUSTOM_MAX = 5;

/** Tipos de coleção que o usuário pode exibir. O ícone é provisório (troque pelo do design). */
export const COLLECTION_TYPES = CATEGORIES.map(({ id, label, icon }) => ({ id, label, icon }));

// Ids da primeira versão do perfil -> categorias atuais.
const LEGACY_TYPES = { comics: "hq", novels: "livro", figures: "figure", cards: "tcg", games: "jogo", music: "cd", movies: "dvd" };

/** Vitrines disponíveis. `max`: quantas coleções cabem; `unique`: só uma de cada. */
export const SHOWCASE_TYPES = {
  favorites: { label: "Coleções favoritas", hint: "De 1 a 5 itens ou coleções em destaque, de qualquer categoria.", max: 5, unique: true, picks: true },
  custom: { label: "Coleção customizada", hint: `Com o nome que você quiser (ex.: Discos raros). De ${CUSTOM_MIN} a ${CUSTOM_MAX} itens; com menos, ela não aparece no perfil.`, max: CUSTOM_MAX, unique: false, picks: true },
  wanted: { label: "Procurando", hint: "O que você está procurando; renomeie como quiser (ex.: Em busca). Aceita itens de várias categorias.", max: 12, unique: true, picks: true },
  completed: { label: "Coleções completas", hint: "Mostra sozinho as coleções com todos os volumes.", max: 12, unique: true, picks: false },
  stats: { label: "Estatísticas", hint: "Números da sua coleção; você escolhe quais mostrar.", unique: true, picks: false },
};

export const STAT_KEYS = { collections: "Coleções", volumes: "Volumes que tenho", completion: "% de volumes completos", invested: "Total investido" };

export const validateUsername = (name) => {
  const n = String(name ?? "");
  if (!USERNAME_RE.test(n)) return "Use de 3 a 20 letras minúsculas, números ou _.";
  if (RESERVED.includes(n)) return "Este nome não está disponível.";
  return null;
};

const text = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
export const cleanUrl = (v) => (/^https?:\/\/\S{3,490}$/i.test(String(v ?? "").trim()) ? String(v).trim() : "");

export const newShowcase = (type) => ({
  id: `${type}-${Math.random().toString(36).slice(2, 8)}`,
  type,
  title: SHOWCASE_TYPES[type].label,
  enabled: true,
  ids: [],
  ...(type === "stats" ? { stats: { collections: true, volumes: true, completion: true, invested: false } } : {}),
});

export const defaultSettings = () => ({
  username: "",
  visibility: "private",
  avatarUrl: "",
  bannerUrl: "",
  bio: "",
  types: [],
  showcases: [],
});

/** Limpa o que veio do formulário ou do banco: tamanhos, tipos válidos, limites. */
export function normalizeSettings(raw = {}) {
  const typeIds = new Set(COLLECTION_TYPES.map((t) => t.id));
  const seen = new Set();
  let customs = 0;
  const showcases = [];
  for (const item of Array.isArray(raw.showcases) ? raw.showcases : []) {
    const s = item?.type === "shelf" ? { ...item, type: "custom" } : item; // "estante avulsa" virou "coleção customizada"
    const def = SHOWCASE_TYPES[s?.type];
    if (!def || showcases.length >= MAX_SHOWCASES) continue;
    if (def.unique && seen.has(s.type)) continue;
    if (s.type === "custom" && ++customs > MAX_CUSTOM) continue;
    seen.add(s.type);
    showcases.push({
      id: text(s.id, 40) || newShowcase(s.type).id,
      type: s.type,
      title: text(s.title, 40) || def.label,
      enabled: s.enabled !== false,
      ids: def.picks ? [...new Set((s.ids ?? []).map((x) => text(x, 120)).filter(Boolean))].slice(0, def.max) : [],
      ...(s.type === "stats" ? { stats: Object.fromEntries(Object.keys(STAT_KEYS).map((k) => [k, s.stats?.[k] === true])) } : {}),
    });
  }
  return {
    username: String(raw.username ?? "").trim().toLowerCase(),
    visibility: raw.visibility === "public" ? "public" : "private",
    avatarUrl: cleanUrl(raw.avatarUrl),
    bannerUrl: cleanUrl(raw.bannerUrl),
    bio: text(raw.bio, MAX_BIO),
    types: [...new Set((raw.types ?? []).map((t) => LEGACY_TYPES[t] ?? t).filter((t) => typeIds.has(t)))],
    showcases,
  };
}

const owned = (c) => (c.volumes ?? []).filter((v) => v.owned === true).length;
const isComplete = (c) => (c.volumes ?? []).length > 0 && owned(c) === c.volumes.length;
const card = (c) => ({
  id: c.id,
  title: text(c.title, 120),
  coverUrl: cleanUrl(c.coverUrl),
  category: categoryOf(c),
  type: c.type === "single" ? "single" : "collection",
  owned: owned(c),
  total: (c.volumes ?? []).length,
});

/** Números da biblioteca (só os que o usuário marcou para exibir). */
export function libraryStats(library, enabled) {
  const volumes = library.reduce((n, c) => n + owned(c), 0);
  const total = library.reduce((n, c) => n + (c.volumes ?? []).length, 0);
  const all = {
    collections: library.length,
    volumes,
    completion: total ? Math.round((volumes / total) * 100) : 0,
    invested: Math.round(library.reduce((sum, c) => sum + collectionTotal(c), 0) * 100) / 100,
  };
  return Object.fromEntries(Object.entries(all).filter(([k]) => enabled?.[k]));
}

/** Uma vitrine pronta para exibir (cópia dos dados; o visitante não lê a biblioteca). */
export function buildShowcase(showcase, library) {
  const mangas = library.filter((c) => categoryOf(c) === "manga"); // estatísticas e "completas" seguem só com mangás
  const byId = new Map(library.map((c) => [c.id, c]));
  const base = { id: showcase.id, type: showcase.type, title: showcase.title };
  if (showcase.type === "stats") return { ...base, stats: libraryStats(mangas, showcase.stats) };
  if (showcase.type === "completed") {
    return { ...base, items: mangas.filter(isComplete).sort((a, b) => a.title.localeCompare(b.title, "pt-BR")).slice(0, SHOWCASE_TYPES.completed.max).map(card) };
  }
  return { ...base, items: showcase.ids.map((id) => byId.get(id)).filter(Boolean).map(card) };
}

/** O documento público. Perfil privado: sem nada além de nome, foto e banner. */
export function buildPublicProfile(settings, allItems, uid) {
  // As coleções NÃO aparecem no perfil por padrão: só o que o usuário escolheu nas vitrines e as insígnias (`types`).
  const library = allItems.filter((c) => !isGeneral(c)); // coleções gerais são só do dono
  const s = normalizeSettings(settings);
  const base = { uid, username: s.username, visibility: s.visibility, avatarUrl: s.avatarUrl, bannerUrl: s.bannerUrl };
  if (s.visibility !== "public") return base;
  return {
    ...base,
    bio: s.bio,
    types: s.types,
    showcases: s.showcases
      .filter((x) => x.enabled)
      .map((x) => buildShowcase(x, library))
      // Vitrine customizável precisa de 3 a 5 itens; favoritos e "procurando" precisam de pelo menos 1.
      .filter((x) => !x.items || x.items.length >= (x.type === "custom" ? CUSTOM_MIN : 1)),
  };
}
