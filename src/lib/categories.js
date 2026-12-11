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
export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
export const isCategoryId = (id) => CATEGORIES.some((c) => c.id === id);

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
