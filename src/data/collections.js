// Único ponto de acesso ao Firestore para as coleções.
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { slugify, toNumber } from "../lib/prices";

const NAME = "collections";

/** Padroniza um documento lido do banco. */
export function normalizeCollection(id, data) {
  let volumes = Array.isArray(data.volumes) ? data.volumes : [];
  // Volume único sem volumes[0] (cadastro antigo): cria um em memória para poder marcá-lo.
  if (data.type === "single" && volumes.length === 0) {
    volumes = [{ id: 1, title: data.title, coverUrl: data.coverUrl, owned: false, pricePaid: null }];
  }
  return { ...data, id, coverPrice: toNumber(data.coverPrice), volumes };
}

export async function fetchCollections() {
  const snap = await getDocs(collection(db, NAME));
  return snap.docs.map((d) => normalizeCollection(d.id, d.data()));
}

export async function fetchCollection(id) {
  const snap = await getDoc(doc(db, NAME, id));
  return snap.exists() ? normalizeCollection(snap.id, snap.data()) : null;
}

/** Cria a coleção sem sobrescrever outra de mesmo nome (acrescenta -2, -3...). */
export async function createCollection(data) {
  const base = slugify(data.title);
  if (!base) throw new Error("O nome precisa ter ao menos uma letra ou número.");
  let id = base;
  for (let n = 2; (await getDoc(doc(db, NAME, id))).exists(); n++) id = `${base}-${n}`;
  await setDoc(doc(db, NAME, id), data);
  return id;
}

export const updateCollection = (id, data) => updateDoc(doc(db, NAME, id), data);

export const saveVolumes = (id, volumes) => updateDoc(doc(db, NAME, id), { volumes });

export const removeCollection = (id) => deleteDoc(doc(db, NAME, id));

/** Grava a posição de cada coleção em um único lote. */
export async function saveOrder(collections) {
  const batch = writeBatch(db);
  collections.forEach((c, index) => batch.update(doc(db, NAME, c.id), { customOrder: index }));
  await batch.commit();
}
