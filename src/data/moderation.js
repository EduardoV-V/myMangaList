// Denúncias de perfil e banimento (admin). Regras em firestore.rules.
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";

export const REPORT_REASONS = { spam: "Spam ou propaganda", ofensivo: "Conteúdo ofensivo", imagem: "Foto ou banner inadequado", outro: "Outro motivo" };

/** Um usuário denuncia o mesmo perfil uma vez só (id fixo): reenviar vira "atualização", que as regras negam. */
export async function reportProfile(reporterUid, profile, reason, note) {
  if (!(reason in REPORT_REASONS)) throw new Error("Escolha um motivo.");
  try {
    await setDoc(doc(db, "reports", `${reporterUid}__${profile.uid}`), {
      reporterUid,
      targetUid: profile.uid,
      username: profile.username,
      reason,
      note: String(note ?? "").trim().slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Erro ao denunciar:", error);
    throw new Error(error.code === "permission-denied" ? "Não foi possível enviar. Se você já denunciou este perfil, a denúncia anterior continua em análise." : "Não foi possível enviar a denúncia.");
  }
}

export async function fetchReports() {
  const snap = await getDocs(query(collection(db, "reports"), orderBy("createdAt", "desc"), limit(200)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export const dismissReport = (id) => deleteDoc(doc(db, "reports", id));

/** Tira o perfil público do ar (o usuário pode publicar de novo; para impedir, banir). */
export async function removePublicProfiles(uid) {
  const snap = await getDocs(query(collection(db, "profiles"), where("uid", "==", uid)));
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}

/** Banir: conta marcada como banida (para de gravar e é desconectada no próximo acesso), e-mail impedido de se cadastrar de novo, perfil público removido e denúncias contra ele encerradas. */
export async function banUser(user, reason = "") {
  await updateDoc(doc(db, "users", user.id), { status: "banned", bannedAt: serverTimestamp(), banReason: String(reason).trim().slice(0, 200) });
  await setDoc(doc(db, "bannedEmails", user.email.toLowerCase()), { uid: user.id, reason: String(reason).trim().slice(0, 200), createdAt: serverTimestamp() });
  await removePublicProfiles(user.id);
  const reports = await getDocs(query(collection(db, "reports"), where("targetUid", "==", user.id)));
  const batch = writeBatch(db);
  reports.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

export async function unbanUser(user) {
  await updateDoc(doc(db, "users", user.id), { status: "active", banReason: "" });
  await deleteDoc(doc(db, "bannedEmails", user.email.toLowerCase()));
}
