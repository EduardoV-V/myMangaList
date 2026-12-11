// Categorias da estante. Mangás e HQs têm coleções com volumes; as demais são itens avulsos
// (o item é guardado como "volume único", mas a tela nunca usa esse termo para elas).
export const CATEGORIES = [
  { id: "manga", label: "Mangás", singular: "mangá", icon: "📖", collections: true, catalog: true, volumeLabel: "Vol.", detail: null },
  { id: "hq", label: "HQs", singular: "HQ", icon: "🦸", collections: true, catalog: false, volumeLabel: "#", detail: "Autor / editora" },
  { id: "livro", label: "Livros", singular: "livro", icon: "📚", collections: false, catalog: false, detail: "Autor" },
  { id: "cd", square: true, label: "CDs", singular: "CD", icon: "💿", collections: false, catalog: false, detail: "Artista" },
  { id: "vinil", square: true, label: "Vinis", singular: "vinil", icon: "🎵", collections: false, catalog: false, detail: "Artista" },
  { id: "dvd", label: "DVDs", singular: "DVD", icon: "📀", collections: false, catalog: false, detail: "Diretor / estúdio" },
  { id: "vhs", label: "VHS", singular: "VHS", icon: "📼", collections: false, catalog: false, detail: "Diretor / estúdio" },
  { id: "figure", square: true, label: "Figures", singular: "figure", icon: "🗿", collections: false, catalog: false, detail: "Fabricante" },
  { id: "jogo", label: "Jogos", singular: "jogo", icon: "🎮", collections: false, catalog: false, detail: "Plataforma" },
  { id: "tcg", label: "TCG", singular: "carta/produto TCG", icon: "🃏", collections: false, catalog: false, detail: "Jogo / edição" },
  { id: "miniatura", square: true, label: "Miniaturas", singular: "miniatura", icon: "🚗", collections: false, catalog: false, detail: "Fabricante / escala" },
].map((c) => ({ volumeLabel: "Vol.", ...c }));

export const DEFAULT_CATEGORY = "manga";
export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
export const isCategoryId = (id) => CATEGORIES.some((c) => c.id === id);

/** Categoria de um documento da biblioteca (os antigos não têm o campo: são mangás). */
export const categoryOf = (collection) => (isCategoryId(collection?.category) ? collection.category : DEFAULT_CATEGORY);

/** Itens avulsos: sem "volumes" na tela. */
export const isItemCategory = (idOrCollection) => !getCategory(typeof idOrCollection === "string" ? idOrCollection : categoryOf(idOrCollection)).collections;

export const MAX_DETAIL = 120;
export const MAX_NOTES = 1000;
export const MAX_GROUP_TITLE = 60;
export const MAX_GROUP_ITEMS = 500;
