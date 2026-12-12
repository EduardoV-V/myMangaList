// Coleções gerais do usuário (categorias próprias, até 5). Caminho: users/{uid}/generalCollections/{g1..g5}.
// As regras só deixam o dono acessar e só aceitam os ids g1 a g5, o que limita a 5.
import { collection, deleteDoc, doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { GENERAL_IDS, MAX_GENERAL_TITLE } from "../lib/categories";

const generalRef = (uid, id) => doc(db, "users", uid, "generalCollections", id);

export function cleanGeneralTitle(title) {
  const t = String(title ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_GENERAL_TITLE);
  if (!t) throw new Error("A coleção precisa de um nome.");
  return t;
}

/** Primeiro id livre (g1..g5) ou null se já há 5. */
export const nextGeneralId = (existing) => GENERAL_IDS.find((id) => !existing.some((g) => g.id === id)) ?? null;

export async function fetchGenerals(uid) {
  const snap = await getDocs(collection(db, "users", uid, "generalCollections"));
  return snap.docs.map((d) => ({ id: d.id, title: d.data().title })).filter((g) => GENERAL_IDS.includes(g.id)).sort((a, b) => a.id.localeCompare(b.id));
}

export async function createGeneral(uid, existing, title) {
  const id = nextGeneralId(existing);
  if (!id) throw new Error("Você já tem 5 coleções gerais.");
  const clean = cleanGeneralTitle(title);
  await setDoc(generalRef(uid, id), { title: clean, createdAt: serverTimestamp() });
  return { id, title: clean };
}

export const renameGeneral = (uid, id, title) => updateDoc(generalRef(uid, id), { title: cleanGeneralTitle(title) });

/** Exclui a coleção geral com todos os itens e grupos dela. */
export async function deleteGeneral(uid, id) {
  const [items, groups] = await Promise.all([
    getDocs(query(collection(db, "users", uid, "library"), where("category", "==", id))),
    getDocs(query(collection(db, "users", uid, "groups"), where("category", "==", id))),
  ]);
  const refs = [...items.docs, ...groups.docs].map((d) => d.ref);
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => batch.delete(r));
    await batch.commit();
  }
  await deleteDoc(generalRef(uid, id));
}
