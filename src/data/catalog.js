// Catálogo global: arquivos estáticos publicados com o site (nenhuma leitura do Firestore).
// Um catálogo por categoria: catalog/<categoria>/index.json e catalog/<categoria>/series/<id>.json.
import { DEFAULT_CATEGORY } from "../lib/categories";

const BASE = `${import.meta.env.BASE_URL}catalog`;
const indexes = new Map();

async function getJson(url, { emptyOn404 = null } = {}) {
  const res = await fetch(url);
  if (res.status === 404 && emptyOn404 !== null) return emptyOn404;
  if (!res.ok) throw new Error(`Falha ao carregar ${url} (${res.status})`);
  return res.json();
}

/** Índice leve (id, título, capa, nº de volumes). Baixado uma vez por visita. Categoria sem catálogo ainda: lista vazia. */
export function fetchCatalogIndex(category = DEFAULT_CATEGORY) {
  if (!indexes.has(category)) {
    const promise = getJson(`${BASE}/${category}/index.json`, { emptyOn404: category === DEFAULT_CATEGORY ? null : [] }).catch((error) => {
      indexes.delete(category);
      throw error;
    });
    indexes.set(category, promise);
  }
  return indexes.get(category);
}

export const fetchCatalogSeries = (id, category = DEFAULT_CATEGORY) => getJson(`${BASE}/${category}/series/${encodeURIComponent(id)}.json`);
