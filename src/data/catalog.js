// Catálogo global: arquivos estáticos publicados com o site (nenhuma leitura do Firestore).
const BASE = `${import.meta.env.BASE_URL}catalog/manga`;

let indexPromise = null;

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Falha ao carregar ${url} (${res.status})`);
  return res.json();
}

/** Índice leve (id, título, capa, nº de volumes). Baixado uma vez por visita. */
export function fetchCatalogIndex() {
  indexPromise ??= getJson(`${BASE}/index.json`).catch((error) => {
    indexPromise = null;
    throw error;
  });
  return indexPromise;
}

export const fetchCatalogSeries = (id) => getJson(`${BASE}/series/${encodeURIComponent(id)}.json`);
