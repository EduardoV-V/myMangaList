// Importa o export.json (formato do databaseQuery.mjs) para a biblioteca de um usuário:
// users/{uid}/library/{id}. Roda na sua máquina; a senha NÃO fica em arquivo.
//
//   MML_EMAIL=voce@exemplo.com MML_PASSWORD='...' node scripts/import-to-user.mjs export.json
//   node scripts/import-to-user.mjs export.json --dry-run     (só confere o arquivo)
//
// Se a biblioteca do usuário já tiver documentos, nada é gravado (use --force para sobrescrever).

import { readFileSync } from "node:fs";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { collection, doc, getDocs, getFirestore, writeBatch } from "firebase/firestore";

const [file, ...flags] = process.argv.slice(2);
if (!file) {
  console.error("Uso: node scripts/import-to-user.mjs export.json [--dry-run] [--force]");
  process.exit(1);
}
const dryRun = flags.includes("--dry-run");
const force = flags.includes("--force");

const { docs } = JSON.parse(readFileSync(file, "utf8"));
const entries = Object.entries(docs).map(([id, { id: _ignored, ...data }]) => [id, data]);
const volumes = entries.reduce((n, [, d]) => n + (d.volumes?.length ?? 0), 0);
console.log(`Arquivo: ${entries.length} coleção(ões), ${volumes} volume(s).`);
if (dryRun) process.exit(0);

const { MML_EMAIL, MML_PASSWORD } = process.env;
if (!MML_EMAIL || !MML_PASSWORD) {
  console.error("Defina MML_EMAIL e MML_PASSWORD no ambiente.");
  process.exit(1);
}

const app = initializeApp({
  apiKey: "AIzaSyA4PfUq-mZuhTigs176jp4pqWqA6_98LsY",
  authDomain: "mymangalist-d76ad.firebaseapp.com",
  projectId: "mymangalist-d76ad",
});
const { user } = await signInWithEmailAndPassword(getAuth(app), MML_EMAIL, MML_PASSWORD);
const db = getFirestore(app);
const library = collection(db, "users", user.uid, "library");

if (!force && !(await getDocs(library)).empty) {
  console.error("A biblioteca deste usuário já tem dados. Nada foi gravado (use --force para sobrescrever).");
  process.exit(1);
}

for (let i = 0; i < entries.length; i += 400) {
  const batch = writeBatch(db);
  for (const [id, data] of entries.slice(i, i + 400)) batch.set(doc(library, id), data);
  await batch.commit();
}
console.log(`OK: ${entries.length} coleção(ões) gravadas em users/${user.uid}/library.`);
process.exit(0);
