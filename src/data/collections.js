// Único ponto de acesso ao Firestore para as coleções do usuário.
// Caminho: users/{uid}/library/{id}. As regras só deixam o próprio dono acessar.
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromCache,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { DEFAULT_CATEGORY, categoryOf, isItemCategory, newItemId } from "../lib/categories";
import { slugify, toNumber } from "../lib/prices";

const SYNC_INTERVAL_MS = 15 * 60 * 1000;

const libraryRef = (uid) => collection(db, "users", uid, "library");
const itemRef = (uid, id) => doc(db, "users", uid, "library", id);

/** Padroniza um documento lido do banco. */
export function normalizeCollection(id, data) {
  let volumes = Array.isArray(data.volumes) ? data.volumes : [];
  // Volume único sem volumes[0] (cadastro antigo): cria um em memória para poder marcá-lo.
  if (data.type === "single" && volumes.length === 0) {
    volumes = [{ id: 1, title: data.title, coverUrl: data.coverUrl, owned: false, pricePaid: null }];
  }
  return { ...data, id, category: categoryOf(data), coverPrice: toNumber(data.coverPrice), volumes };
}

const syncKey = (uid) => `mml:lastSync:${uid}`;
const readLastSync = (uid) => {
  try {
    return Number(localStorage.getItem(syncKey(uid))) || 0;
  } catch {
    return 0;
  }
};
const writeLastSync = (uid) => {
  try {
    localStorage.setItem(syncKey(uid), String(Date.now()));
  } catch {
    /* sem localStorage: apenas sincroniza de novo na próxima abertura */
  }
};

/**
 * Lê a biblioteca. Usa o cache local e só consulta o servidor se a última
 * sincronização tem mais de 15 minutos ou se `force` for verdadeiro.
 * Recarregar a página várias vezes não gera leituras no servidor.
 */
export async function fetchCollections(uid, { force = false } = {}) {
  if (!force && Date.now() - readLastSync(uid) < SYNC_INTERVAL_MS) {
    try {
      const cached = await getDocsFromCache(libraryRef(uid));
      if (!cached.empty) return cached.docs.map((d) => normalizeCollection(d.id, d.data()));
    } catch {
      /* cache indisponível: segue para o servidor */
    }
  }
  const snap = await getDocs(libraryRef(uid));
  writeLastSync(uid);
  return snap.docs.map((d) => normalizeCollection(d.id, d.data()));
}

export async function fetchCollection(uid, id) {
  try {
    const cached = await getDocFromCache(itemRef(uid, id));
    if (cached.exists()) return normalizeCollection(cached.id, cached.data());
  } catch {
    /* não está no cache */
  }
  const snap = await getDoc(itemRef(uid, id));
  return snap.exists() ? normalizeCollection(snap.id, snap.data()) : null;
}

/** Cria a coleção sem sobrescrever outra de mesmo nome (acrescenta -2, -3...). */
export async function createCollection(uid, data) {
  const slug = slugify(data.title);
  if (!slug) throw new Error("O nome precisa ter ao menos uma letra ou número.");
  const category = data.category ?? DEFAULT_CATEGORY;
  // Mangá: o id é o nome (acrescenta -2, -3 se repetir). Demais categorias: nome + código aleatório (nunca colide).
  let id = newItemId(category, data.title, slug);
  if (category === DEFAULT_CATEGORY) for (let n = 2; (await getDoc(itemRef(uid, id))).exists(); n++) id = `${slug}-${n}`;
  await setDoc(itemRef(uid, id), data);
  return id;
}

/** Copia um título do catálogo para a biblioteca do usuário (nenhum volume marcado). */
export async function addFromCatalog(uid, series, category = DEFAULT_CATEGORY) {
  if ((await getDoc(itemRef(uid, series.id))).exists()) {
    throw new Error("Este título já está na sua coleção.");
  }
  const volumes =
    series.type === "single" && series.volumes.length === 0
      ? [{ id: 1, title: series.title, coverUrl: series.coverUrl, owned: isItemCategory(category), pricePaid: null }]
      : series.volumes.map((v) => ({ id: v.n, title: v.title, coverUrl: v.coverUrl, owned: false, pricePaid: null }));
  await setDoc(itemRef(uid, series.id), {
    title: series.title,
    coverUrl: series.coverUrl,
    type: series.type,
    category,
    coverPrice: series.coverPriceCents == null ? null : series.coverPriceCents / 100,
    volumes,
    catalogId: series.id,
  });
}

export const updateCollection = (uid, id, data) => updateDoc(itemRef(uid, id), data);

export const saveVolumes = (uid, id, volumes) => updateDoc(itemRef(uid, id), { volumes });

export const removeCollection = (uid, id) => deleteDoc(itemRef(uid, id));

/** Grava a posição de cada coleção em um único lote. */
export async function saveOrder(uid, collections) {
  const batch = writeBatch(db);
  collections.forEach((c, index) => batch.update(itemRef(uid, c.id), { customOrder: index }));
  await batch.commit();
}
