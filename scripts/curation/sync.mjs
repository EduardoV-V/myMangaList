// Traz as sugestões APROVADAS no painel de administração para o git e as aplica ao catálogo.
// Roda na Action .github/workflows/curation.yml (e localmente para testar).
//
//   node scripts/curation/sync.mjs                    lê o Firestore, atualiza data/curation.json e o catálogo,
//                                                     e escreve a lista de ids aprovados em curation-ids.json
//   node scripts/curation/sync.mjs --local            só reaplica data/curation.json ao catálogo (sem Firestore)
//   node scripts/curation/sync.mjs --mark             marca como "applied" os ids de curation-ids.json (depois do push)
//
// Credencial: variável FIREBASE_SERVICE_ACCOUNT (JSON da conta de serviço), guardada como segredo do GitHub.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { applyCuration, loadCatalog, mergeOverlay, readCuration, saveCatalog, writeCuration } from "../collector/curation.mjs";

const IDS = "curation-ids.json";
const flag = (name) => process.argv.includes(`--${name}`);

async function firestore() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error("Defina FIREBASE_SERVICE_ACCOUNT (JSON da conta de serviço).");
  const { initializeApp, cert } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  initializeApp({ credential: cert(JSON.parse(raw)) });
  return getFirestore();
}

if (flag("mark")) {
  const ids = existsSync(IDS) ? JSON.parse(readFileSync(IDS, "utf8")) : [];
  const db = await firestore();
  for (const id of ids) await db.collection("suggestions").doc(id).update({ status: "applied", appliedAt: new Date() });
  console.log(`${ids.length} sugestão(ões) marcadas como aplicadas.`);
  process.exit(0);
}

const curation = readCuration();
if (!flag("local")) {
  const db = await firestore();
  const snap = await db.collection("suggestions").where("status", "==", "approved").get();
  const ids = [];
  for (const doc of snap.docs) {
    const { final } = doc.data();
    if (!final?.targetId || !final?.overlay) {
      console.log(`Ignorada ${doc.id}: sem dados finais.`);
      continue;
    }
    mergeOverlay(curation, final.targetId, final.overlay);
    ids.push(doc.id);
  }
  writeCuration(curation);
  writeFileSync(IDS, JSON.stringify(ids));
  console.log(`${ids.length} sugestão(ões) aprovada(s) trazidas para data/curation.json.`);
}

const before = loadCatalog();
const { series, applied, skipped } = applyCuration(before, curation);
const written = saveCatalog(before, series);
console.log(`Curadoria: ${applied.length} série(s) conferidas, ${written} arquivo(s) alterado(s).`);
for (const s of skipped) console.log(`  ignorada: ${s}`);
process.exit(0);
