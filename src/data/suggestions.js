// Sugestões de catálogo. Regras em firestore.rules; quem aplica no git é a Action de curadoria.
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { db } from "../firebase";
import { buildSuggestion } from "../lib/suggestion";

/** Envia (ou substitui) a sugestão do usuário para este título. `collection` é o documento da biblioteca. */
export async function sendSuggestion(user, library, note) {
  const s = buildSuggestion(library, note);
  try {
    await setDoc(doc(db, "suggestions", `${user.uid}__${s.targetId}`), {
      ...s,
      uid: user.uid,
      status: "pending",
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // As regras bloqueiam o reenvio enquanto a sugestão anterior está aceita e ainda não foi publicada.
    if (error.code === "permission-denied") {
      throw new Error("Sua sugestão anterior para este título já foi aceita e aguarda a publicação. Envie outra depois da próxima atualização do catálogo.");
    }
    throw error;
  }
  return s;
}

export async function fetchPendingSuggestions() {
  const snap = await getDocs(query(collection(db, "suggestions"), where("status", "==", "pending"), limit(100)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0));
}

export const approveSuggestion = (id, final) =>
  updateDoc(doc(db, "suggestions", id), { status: "approved", final, reviewedAt: serverTimestamp() });

export const rejectSuggestion = (id) => updateDoc(doc(db, "suggestions", id), { status: "rejected", reviewedAt: serverTimestamp() });
