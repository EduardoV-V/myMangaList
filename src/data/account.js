// Direitos do titular (LGPD): exportar e excluir os próprios dados.
import {
  EmailAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { deleteMyProfile, fetchMyProfile } from "./profiles";

const iso = (ts) => (ts?.toDate ? ts.toDate().toISOString() : null);

/** Tudo o que o serviço guarda sobre o usuário, em um objeto pronto para virar JSON. */
export async function exportMyData(user) {
  const [profile, library, groups, generals, feedback, publicProfile] = await Promise.all([
    getDoc(doc(db, "users", user.uid)),
    getDocs(collection(db, "users", user.uid, "library")),
    getDocs(collection(db, "users", user.uid, "groups")),
    getDocs(collection(db, "users", user.uid, "generalCollections")),
    getDocs(query(collection(db, "feedback"), where("uid", "==", user.uid))),
    fetchMyProfile(user.uid),
  ]);
  const profileData = profile.exists() ? profile.data() : null;
  return {
    exportedAt: new Date().toISOString(),
    email: user.email,
    profile: profileData && { ...profileData, createdAt: iso(profileData.createdAt) },
    publicProfile,
    library: Object.fromEntries(library.docs.map((d) => [d.id, d.data()])),
    generalCollections: Object.fromEntries(generals.docs.map((d) => { const { createdAt, ...rest } = d.data(); return [d.id, { ...rest, createdAt: iso(createdAt) }]; })),
    groups: Object.fromEntries(groups.docs.map((d) => { const { createdAt, ...rest } = d.data(); return [d.id, { ...rest, createdAt: iso(createdAt) }]; })),
    feedback: feedback.docs.map((d) => {
      const { createdAt, ...rest } = d.data();
      return { id: d.id, ...rest, createdAt: iso(createdAt) };
    }),
  };
}

async function deleteAll(refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const batch = writeBatch(db);
    refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

/**
 * Exclui biblioteca, feedback, perfil e a conta de login. Pede a senha de novo
 * (o Firebase exige login recente para apagar a conta).
 */
export async function deleteMyAccount(user, password) {
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  const [library, groups, generals, feedback] = await Promise.all([
    getDocs(collection(db, "users", user.uid, "library")),
    getDocs(collection(db, "users", user.uid, "groups")),
    getDocs(collection(db, "users", user.uid, "generalCollections")),
    getDocs(query(collection(db, "feedback"), where("uid", "==", user.uid))),
  ]);
  await deleteAll([...library.docs, ...groups.docs, ...generals.docs, ...feedback.docs].map((d) => d.ref));
  await deleteMyProfile(user.uid);
  await deleteDoc(doc(db, "users", user.uid));
  await deleteUser(user);
}
