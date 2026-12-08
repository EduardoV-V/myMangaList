// Backup (e, se pedido, limpeza) da biblioteca de um usuário: users/{uid}/library.
// Roda na sua máquina; a senha NÃO fica em arquivo.
//
//   MML_EMAIL=voce@exemplo.com MML_PASSWORD='...' node scripts/library-backup.mjs            (só faz o backup)
//   MML_EMAIL=... MML_PASSWORD=... node scripts/library-backup.mjs --clear                   (backup + apaga a biblioteca)
//
// O backup vai para backups/biblioteca-AAAA-MM-DD.json (pasta ignorada pelo git), no mesmo formato do
// export.json, então scripts/import-to-user.mjs restaura. A limpeza só acontece depois do backup gravado e relido.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { collection, getDocs, getFirestore, writeBatch } from "firebase/firestore";

const clear = process.argv.includes("--clear");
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
const snapshot = await getDocs(collection(db, "users", user.uid, "library"));

const docs = {};
for (const d of snapshot.docs) docs[d.id] = { id: d.id, ...d.data() };
const volumes = Object.values(docs).reduce((n, d) => n + (d.volumes?.length ?? 0), 0);
console.log(`Biblioteca: ${snapshot.size} coleção(ões), ${volumes} volume(s).`);
if (snapshot.empty) process.exit(0);

mkdirSync("backups", { recursive: true });
const file = `backups/biblioteca-${new Date().toISOString().slice(0, 10)}.json`;
writeFileSync(file, JSON.stringify({ exportedAt: new Date().toISOString(), docs }, null, 2));
const check = JSON.parse(readFileSync(file, "utf8"));
if (Object.keys(check.docs).length !== snapshot.size) {
  console.error("O backup gravado não confere com a biblioteca. Nada foi apagado.");
  process.exit(1);
}
console.log(`Backup gravado e conferido: ${file}`);

if (!clear) {
  console.log("Nada foi apagado (use --clear para apagar).");
  process.exit(0);
}
for (let i = 0; i < snapshot.docs.length; i += 400) {
  const batch = writeBatch(db);
  for (const d of snapshot.docs.slice(i, i + 400)) batch.delete(d.ref);
  await batch.commit();
}
console.log(`Apagadas ${snapshot.size} coleção(ões) de users/${user.uid}/library.`);
process.exit(0);
