// Perfis de usuário e feedback. Regras em firestore.rules.
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";

export const MAX_FEEDBACK_LENGTH = 1000;

/**
 * Situação da conta: { exists, status }. Contas criadas pelo cadastro por convite já têm o documento; só o admin
 * pode criar o próprio sem convite. Qualquer outra conta sem documento não tem acesso.
 */
export async function ensureProfile(user, isAdmin = false) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return { exists: true, status: snap.data().status ?? "active" };
  if (!isAdmin) return { exists: false, status: null };
  await setDoc(ref, { email: user.email, createdAt: serverTimestamp(), status: "active" });
  return { exists: true, status: "active" };
}

export async function sendFeedback(user, message) {
  const text = message.trim();
  if (!text || text.length > MAX_FEEDBACK_LENGTH) throw new Error("Mensagem inválida.");
  await addDoc(collection(db, "feedback"), {
    uid: user.uid,
    email: user.email,
    message: text,
    createdAt: serverTimestamp(),
    read: false,
  });
}

const toRows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

export async function fetchUsers() {
  return toRows(await getDocs(query(collection(db, "users"), orderBy("createdAt", "desc"), limit(200))));
}

export async function fetchFeedback() {
  return toRows(await getDocs(query(collection(db, "feedback"), orderBy("createdAt", "desc"), limit(100))));
}

export const setFeedbackRead = (id, read) => updateDoc(doc(db, "feedback", id), { read });
export const deleteFeedback = (id) => deleteDoc(doc(db, "feedback", id));
