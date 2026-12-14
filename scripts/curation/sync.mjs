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
import { applyCuration, catalogDir, curationPath, loadCatalog, mergeOverlay, readCuration, saveCatalog, writeCuration } from "../collector/curation.mjs";
import { CATEGORIES, isCategoryId } from "../../src/lib/categories.js";
import { RESOLVED_RETENTION_DAYS } from "../../src/lib/moderation.js";

const IDS = "curation-ids.json";
const EDIT_IDS = "curation-edit-ids.json"; // edições completas do admin (coleção catalogEdits)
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
  const edits = existsSync(EDIT_IDS) ? JSON.parse(readFileSync(EDIT_IDS, "utf8")) : [];
  for (const id of edits) await db.collection("catalogEdits").doc(id).update({ status: "applied", appliedAt: new Date() });
  console.log(`${edits.length} edição(ões) do admin marcadas como aplicadas.`);
  process.exit(0);
}

// Uma curadoria (data/curation[-categoria].json) por categoria.
const curations = Object.fromEntries(CATEGORIES.map((c) => [c.id, readCuration(curationPath(c.id))]));
const categoryOf = (value) => (isCategoryId(value) ? value : "manga");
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
    mergeOverlay(curations[categoryOf(final.category ?? doc.data().category)], final.targetId, final.overlay);
    ids.push(doc.id);
  }
  // Denúncias resolvidas são guardadas por no máximo 30 dias (o painel admin também apaga as vencidas ao abrir).
  // Só filtra por "status" no Firestore (uma consulta com status + data exigiria um índice composto) e confere a data aqui.
  // É uma limpeza secundária: se falhar, avisa e segue, para nunca travar a curadoria do catálogo.
  try {
    const cutoff = Date.now() - RESOLVED_RETENTION_DAYS * 86400000;
    const resolved = await db.collection("reports").where("status", "==", "resolved").get();
    const old = resolved.docs.filter((d) => (d.data().resolvedAt?.toMillis?.() ?? Infinity) <= cutoff);
    for (const doc of old) await doc.ref.delete();
    console.log(`${old.length} denúncia(s) resolvida(s) com mais de ${RESOLVED_RETENTION_DAYS} dias apagadas.`);
  } catch (error) {
    console.warn(`Aviso: não foi possível limpar denúncias antigas (${error.message}).`);
  }
  // Edições completas do admin: valem no lugar de qualquer curadoria anterior da mesma série.
  const editIds = [];
  for (const doc of (await db.collection("catalogEdits").where("status", "==", "pending").get()).docs) {
    const e = doc.data();
    curations[categoryOf(e.category)][doc.id] = e.removed
      ? { removed: true }
      : { replace: true, title: e.title, type: e.type, coverUrl: e.coverUrl, coverPriceCents: e.coverPriceCents ?? null, list: e.list ?? [] };
    editIds.push(doc.id);
  }
  for (const c of CATEGORIES) if (c.id === "manga" || Object.keys(curations[c.id]).length) writeCuration(curations[c.id], curationPath(c.id));
  writeFileSync(IDS, JSON.stringify(ids));
  writeFileSync(EDIT_IDS, JSON.stringify(editIds));
  console.log(`${ids.length} sugestão(ões) aprovada(s) e ${editIds.length} edição(ões) do admin trazidas para data/curation.json.`);
}

for (const c of CATEGORIES) {
  if (!Object.keys(curations[c.id]).length) continue;
  const before = loadCatalog(catalogDir(c.id));
  const { series, applied, skipped } = applyCuration(before, curations[c.id]);
  const written = saveCatalog(before, series, catalogDir(c.id));
  console.log(`Curadoria (${c.id}): ${applied.length} item(ns) conferidos, ${written} arquivo(s) alterado(s).`);
  for (const s of skipped) console.log(`  ignorada: ${s}`);
}
process.exit(0);
