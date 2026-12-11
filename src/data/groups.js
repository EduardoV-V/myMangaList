// Grupos do usuário ("Exclusivos Sony"): reúnem itens de UMA categoria, só para ele.
// Caminho: users/{uid}/groups/{id}. Um item está em no máximo UM grupo da categoria. As regras só deixam o dono acessar.
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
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

/**
 * Cria (group = null) ou edita um grupo. Itens escolhidos que estavam em outro grupo da categoria
 * são MOVIDOS para este: a mesma gravação tira o id dos outros grupos.
 */
export async function saveGroup(uid, { category, group, title, itemIds }, allGroups) {
  const ids = [...new Set(itemIds)].slice(0, MAX_GROUP_ITEMS);
  const batch = writeBatch(db);
  const ref = group ? groupRef(uid, group.id) : doc(groupsRef(uid));
  if (group) batch.update(ref, { title: cleanTitle(title), itemIds: ids });
  else batch.set(ref, { title: cleanTitle(title), category, itemIds: ids, createdAt: serverTimestamp() });
  for (const other of allGroups) {
    if (other.id === ref.id) continue;
    const clash = other.itemIds.filter((id) => ids.includes(id));
    if (clash.length) batch.update(groupRef(uid, other.id), { itemIds: arrayRemove(...clash) });
  }
  await batch.commit();
  return ref.id;
}

export const deleteGroup = (uid, id) => deleteDoc(groupRef(uid, id));

/** Põe o item só no grupo de `selected` (no máximo um id), tirando-o dos demais grupos da categoria. */
export async function setItemGroups(uid, itemId, groups, selected) {
  const batch = writeBatch(db);
  let changes = 0;
  for (const g of groups) {
    const has = g.itemIds.includes(itemId);
    const want = selected[0] === g.id;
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
