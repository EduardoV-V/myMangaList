// Perfil compartilhável. Regras em firestore.rules.
//   userProfiles/{uid}   configurações completas (só o dono)
//   profiles/{username}  versão pública, derivada das configurações e da biblioteca
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { buildPublicProfile, normalizeSettings, validateUsername } from "../lib/profile";

const settingsRef = (uid) => doc(db, "userProfiles", uid);
const publicRef = (username) => doc(db, "profiles", username);

export async function fetchMyProfile(uid) {
  const snap = await getDoc(settingsRef(uid));
  return snap.exists() ? normalizeSettings(snap.data()) : null;
}

export async function fetchPublicProfile(username) {
  const snap = await getDoc(publicRef(String(username).toLowerCase()));
  return snap.exists() ? snap.data() : null;
}

/** Grava as configurações e a versão pública juntas (se o nome mudou, a página antiga é apagada). */
export async function saveMyProfile(uid, previousUsername, input, library) {
  const settings = normalizeSettings(input);
  const problem = validateUsername(settings.username);
  if (problem) throw new Error(problem);
  const batch = writeBatch(db);
  batch.set(settingsRef(uid), { ...settings, updatedAt: serverTimestamp() });
  batch.set(publicRef(settings.username), { ...buildPublicProfile(settings, library, uid), updatedAt: serverTimestamp() });
  if (previousUsername && previousUsername !== settings.username) batch.delete(publicRef(previousUsername));
  try {
    await batch.commit();
  } catch (error) {
    if (error.code === "permission-denied") throw new Error("Este nome de usuário já está em uso ou não é válido.");
    throw error;
  }
  return settings;
}

const SYNC_MS = 60 * 60 * 1000;
const syncKey = (uid) => `mml:profileSync:${uid}`;

/**
 * Atualiza a página pública com a biblioteca atual. Roda sozinha ao abrir a Home, no máximo uma vez por hora
 * e só grava se algo mudou. Sem perfil público, não faz nada (e não custa leitura depois da primeira checagem).
 */
export async function syncPublicProfile(uid, library, { force = false } = {}) {
  let last = {};
  try {
    last = JSON.parse(localStorage.getItem(syncKey(uid)) ?? "{}");
  } catch {
    /* sem localStorage: sincroniza */
  }
  if (!force && Date.now() - (last.at ?? 0) < SYNC_MS) return false;
  const settings = await fetchMyProfile(uid);
  const remember = (hash) => {
    try {
      localStorage.setItem(syncKey(uid), JSON.stringify({ at: Date.now(), hash }));
    } catch {
      /* ignora */
    }
  };
  if (!settings || settings.visibility !== "public") {
    remember("none");
    return false;
  }
  const next = buildPublicProfile(settings, library, uid);
  const hash = JSON.stringify(next);
  if (hash === last.hash) {
    remember(hash);
    return false;
  }
  await setDoc(publicRef(settings.username), { ...next, updatedAt: serverTimestamp() });
  remember(hash);
  return true;
}

/** Apaga as duas páginas do perfil (exclusão de conta). */
export async function deleteMyProfile(uid) {
  const settings = await fetchMyProfile(uid);
  if (settings?.username) await deleteDoc(publicRef(settings.username));
  await deleteDoc(settingsRef(uid));
}
