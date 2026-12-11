// Edição completa de coleções do catálogo (só administrador). Regras em firestore.rules;
// quem aplica no git e publica o site é a Action de curadoria.
import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "../firebase";

/** Edição ainda não publicada desta série (ou null). */
export async function fetchPendingEdit(id) {
  const snap = await getDoc(doc(db, "catalogEdits", id));
  return snap.exists() && snap.data().status === "pending" ? snap.data() : null;
}

/** Ids das séries com edição aguardando publicação. */
export async function fetchPendingEditIds() {
  const snap = await getDocs(query(collection(db, "catalogEdits"), where("status", "==", "pending"), limit(500)));
  return snap.docs.map((d) => d.id);
}

/** `edit`: { title, type, coverUrl, coverPriceCents, list } (ver lib/catalogEdit.js) ou { removed: true }. */
export async function saveEdit(id, edit, category = "manga") {
  const data = edit.removed
    ? { removed: true, category, title: edit.title ?? id, type: "single", coverUrl: "", coverPriceCents: null, list: [] }
    : { removed: false, category, ...edit };
  await setDoc(doc(db, "catalogEdits", id), { ...data, status: "pending", updatedAt: serverTimestamp() });
}
