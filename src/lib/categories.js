// Categorias da estante. Mangás e HQs têm coleções com volumes; as demais são itens avulsos
// (o item é guardado como "volume único", mas a tela nunca usa esse termo para elas).
export const CATEGORIES = [
  { id: "manga", label: "Mangás", singular: "mangá", icon: "📖", collections: true, catalog: true, volumeLabel: "Vol." },
  { id: "hq", label: "HQs", singular: "HQ", icon: "🦸", collections: true, catalog: true, volumeLabel: "#" },
  { id: "livro", label: "Livros", singular: "livro", icon: "📚", collections: false, catalog: true },
  { id: "cd", square: true, label: "CDs", singular: "CD", icon: "💿", collections: false, catalog: true },
  { id: "vinil", square: true, label: "Vinis", singular: "vinil", icon: "🎵", collections: false, catalog: true },
  { id: "dvd", label: "DVDs", singular: "DVD", icon: "📀", collections: false, catalog: true },
  { id: "vhs", label: "VHS", singular: "VHS", icon: "📼", collections: false, catalog: true },
  { id: "figure", square: true, label: "Figures", singular: "figure", icon: "🗿", collections: false, catalog: true },
  { id: "jogo", label: "Jogos", singular: "jogo", icon: "🎮", collections: false, catalog: true },
  { id: "tcg", label: "TCG", singular: "carta/produto TCG", icon: "🃏", collections: false, catalog: true },
  { id: "miniatura", square: true, label: "Miniaturas", singular: "miniatura", icon: "🚗", collections: false, catalog: true },
].map((c) => ({ volumeLabel: "Vol.", ...c }));

export const DEFAULT_CATEGORY = "manga";

// Coleções gerais: categorias criadas pelo próprio usuário (até 5, ids fixos g1..g5). Como mangá/HQ, cada item pode ser
// único ou ter volumes, até misturados. Só o dono vê: não têm catálogo, sugestão nem aparecem no perfil público.
export const MAX_GENERAL = 5;
export const MAX_GENERAL_TITLE = 40;
export const GENERAL_IDS = Array.from({ length: MAX_GENERAL }, (_, i) => `g${i + 1}`);
export const isGeneralId = (id) => GENERAL_IDS.includes(id);
export const isGeneral = (idOrCollection) => isGeneralId(typeof idOrCollection === "string" ? idOrCollection : idOrCollection?.category);

let generalTitles = {}; // id -> nome, preenchido pelo GeneralProvider ao carregar as coleções do usuário
export function setGenerals(list) {
  generalTitles = Object.fromEntries(list.map((g) => [g.id, g.title]));
}
const generalCategory = (id) => ({ id, label: generalTitles[id] ?? "Coleção", singular: "item", icon: "🗂️", collections: true, catalog: false, general: true, volumeLabel: "Vol." });
export const generalCategories = () => GENERAL_IDS.filter((id) => id in generalTitles).map(generalCategory);

export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) ?? (isGeneralId(id) ? generalCategory(id) : CATEGORIES[0]);
export const isCategoryId = (id) => CATEGORIES.some((c) => c.id === id) || isGeneralId(id);
/** Categorias com catálogo global (as coleções gerais não têm). */
export const isCatalogCategory = (id) => CATEGORIES.some((c) => c.id === id);

/** Categoria de um documento da biblioteca (os antigos não têm o campo: são mangás). */
export const categoryOf = (collection) => (isCategoryId(collection?.category) ? collection.category : DEFAULT_CATEGORY);

/** Id de um item novo. Mangá: o nome (é o id do catálogo). Demais categorias: nome + código aleatório,
 * para que "Zelda (Switch)" e "Zelda (Nintendo 64)" convivam sem colidir. */
export function newItemId(categoryId, title, slug) {
  if (categoryId === DEFAULT_CATEGORY) return slug;
  const code = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, "0")).join("");
  return `${categoryId}-${slug.slice(0, 60).replace(/-+$/, "")}-${code}`.replace(/--+/g, "-");
}

/** Itens avulsos: sem "volumes" na tela. */
export const isItemCategory = (idOrCollection) => !getCategory(typeof idOrCollection === "string" ? idOrCollection : categoryOf(idOrCollection)).collections;

export const MAX_GROUP_TITLE = 60;
export const MAX_GROUP_ITEMS = 500;
