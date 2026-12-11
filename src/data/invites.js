// Convites e cadastro. Regras em firestore.rules: a conta só ganha acesso se users/{uid} for criado junto
// com a marcação do convite como usado (gravação única, validada pelas regras).
import { createUserWithEmailAndPassword, deleteUser } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, Timestamp, writeBatch } from "firebase/firestore";
import { auth, db } from "../firebase";
import { signupState } from "../auth/signupState";
import { INVITE_DAYS, INVITE_PROBLEMS, inviteState, newInviteCode } from "../lib/invites";

const toMs = (ts) => (ts?.toMillis ? ts.toMillis() : null);
const normalize = (id, d) => ({ id, ...d, expiresAtMs: toMs(d.expiresAt), state: inviteState({ status: d.status, expiresAt: toMs(d.expiresAt) }) });

export async function fetchInvite(code) {
  const snap = await getDoc(doc(db, "invites", code));
  return snap.exists() ? normalize(snap.id, snap.data()) : null;
}

export async function fetchInvites() {
  const snap = await getDocs(query(collection(db, "invites"), orderBy("createdAt", "desc"), limit(200)));
  return snap.docs.map((d) => normalize(d.id, d.data()));
}

export async function createInvite(adminUid, label = "", days = INVITE_DAYS) {
  const code = newInviteCode();
  await setDoc(doc(db, "invites", code), {
    createdBy: adminUid,
    label: String(label).trim().slice(0, 60),
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromMillis(Date.now() + days * 86400000),
    status: "open",
  });
  return code;
}

export const deleteInvite = (code) => deleteDoc(doc(db, "invites", code));

/** Cria a conta e consome o convite. Se a gravação for recusada (convite usado, e-mail banido...), a conta recém-criada é apagada. */
export async function registerWithInvite(code, email, password, termsVersion) {
  const invite = await fetchInvite(code);
  const state = inviteState(invite && { status: invite.status, expiresAt: invite.expiresAtMs });
  if (state !== "open") throw new Error(INVITE_PROBLEMS[state]);
  signupState.active = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, "users", cred.user.uid), { email: cred.user.email, createdAt: serverTimestamp(), status: "active", inviteCode: code, termsVersion });
      batch.update(doc(db, "invites", code), { status: "used", usedBy: cred.user.uid, usedEmail: cred.user.email, usedAt: serverTimestamp() });
      await batch.commit();
    } catch (error) {
      console.error("Cadastro recusado:", error);
      await deleteUser(cred.user).catch(() => {});
      throw new Error("Não foi possível concluir o cadastro com este convite.");
    }
    return cred.user;
  } finally {
    signupState.active = false;
  }
}
