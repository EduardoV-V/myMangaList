// Grupos do usuário ("Exclusivos Sony"): reúnem itens de UMA categoria, só para ele.
// Caminho: users/{uid}/groups/{id}. Um item pode estar em vários grupos. As regras só deixam o dono acessar.
import { addDoc, arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { MAX_GROUP_ITEMS, MAX_GROUP_TITLE } from "../lib/categories";

const groupsRef = (uid) => collection(db, "users", uid, "groups");
const groupRef = (uid, id) => doc(db, "users", uid, "groups", id);

export async function fetchGroups(uid) {
  const snap = await getDocs(groupsRef(uid));
  return snap.docs
    .map((d) => ({ id: d.id, itemIds: [], ...d.data() }))
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
}

const cleanTitle = (title) => {
  const t = String(title ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_GROUP_TITLE);
  if (!t) throw new Error("O grupo precisa de um nome.");
  return t;
};

export async function createGroup(uid, category, title, itemIds = []) {
  const ref = await addDoc(groupsRef(uid), {
    title: cleanTitle(title),
    category,
    itemIds: [...new Set(itemIds)].slice(0, MAX_GROUP_ITEMS),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export const updateGroup = (uid, id, { title, itemIds }) =>
  updateDoc(groupRef(uid, id), { title: cleanTitle(title), itemIds: [...new Set(itemIds)].slice(0, MAX_GROUP_ITEMS) });

export const deleteGroup = (uid, id) => deleteDoc(groupRef(uid, id));

/** Marca o item exatamente nos grupos de `selected` (ids), entre os `groups` da categoria. */
export async function setItemGroups(uid, itemId, groups, selected) {
  const batch = writeBatch(db);
  let changes = 0;
  for (const g of groups) {
    const has = g.itemIds.includes(itemId);
    const want = selected.includes(g.id);
    if (has === want) continue;
    batch.update(groupRef(uid, g.id), { itemIds: want ? arrayUnion(itemId) : arrayRemove(itemId) });
    changes++;
  }
  if (changes) await batch.commit();
}

/** Ao excluir um item: tira o id de todos os grupos. */
export async function removeItemFromGroups(uid, itemId) {
  const snap = await getDocs(query(groupsRef(uid), where("itemIds", "array-contains", itemId)));
  if (snap.empty) return;
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { itemIds: arrayRemove(itemId) }));
  await batch.commit();
}
