// Exporta todos os documentos de uma coleção do Firestore para um arquivo JSON.
// Uso:  node export-firestore.mjs PROJECT_ID API_KEY [colecao] [arquivo-de-saida]
// Exemplo: node export-firestore.mjs meu-projeto AIza... collections export.json
// Requer Node 18 ou mais novo. Sem dependências. Só LÊ dados (nada é alterado).
// PROJECT_ID e API_KEY estão no seu firebase.js (projectId e apiKey).
// Não coloque o arquivo gerado no repositório.

import { writeFileSync } from 'node:fs';

const [projectId, apiKey, collection = 'collections', out = 'export.json'] = process.argv.slice(2);
if (!projectId || !apiKey) {
  console.error('Uso: node export-firestore.mjs PROJECT_ID API_KEY [colecao] [arquivo-de-saida]');
  process.exit(1);
}
const base = process.env.FIRESTORE_BASE || 'https://firestore.googleapis.com';

// Converte o formato tipado do Firestore REST para JSON comum.
function fromValue(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('referenceValue' in v) return v.referenceValue;
  if ('geoPointValue' in v) return v.geoPointValue;
  if ('bytesValue' in v) return v.bytesValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  throw new Error('Tipo de valor desconhecido: ' + JSON.stringify(v));
}
const fromFields = (fields) =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromValue(v)]));

const docs = {};
let pageToken = '';
let pages = 0;
do {
  const url = new URL(`${base}/v1/projects/${projectId}/databases/(default)/documents/${collection}`);
  url.searchParams.set('pageSize', '300');
  url.searchParams.set('key', apiKey);
  if (pageToken) url.searchParams.set('pageToken', pageToken);
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`Erro ${res.status} ao ler "${collection}":`, await res.text());
    process.exit(1);
  }
  const body = await res.json();
  for (const d of body.documents || []) {
    docs[d.name.split('/').pop()] = fromFields(d.fields || {});
  }
  pageToken = body.nextPageToken || '';
  pages++;
} while (pageToken);

const ids = Object.keys(docs);
const volumes = ids.reduce((n, id) => n + (Array.isArray(docs[id].volumes) ? docs[id].volumes.length : 0), 0);
writeFileSync(out, JSON.stringify({ collection, exportedAt: new Date().toISOString(), docs }, null, 2));
console.log(`OK: ${ids.length} documento(s), ${volumes} volume(s), ${pages} página(s) lida(s) -> ${out}`);
