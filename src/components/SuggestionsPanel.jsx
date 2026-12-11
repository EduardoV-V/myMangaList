import { useEffect, useState } from "react";
import CoverImage from "./CoverImage";
import { approveSuggestion, fetchPendingSuggestions, rejectSuggestion } from "../data/suggestions";
import { fetchCatalogIndex, fetchCatalogSeries } from "../data/catalog";
import { formatNumberForInput, parsePrice } from "../lib/prices";
import { describeOverlay, makeOverlay } from "../lib/suggestion";
import { DEFAULT_CATEGORY, getCategory, isItemCategory } from "../lib/categories";
import { ACTIONS_URL } from "../config-admin";

const INPUT = "w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100 text-sm";

/** Agrupa as sugestões que apontam para a mesma coleção, mantendo a ordem de chegada. */
const groupByTarget = (items) => {
  const groups = new Map();
  for (const s of items) groups.set(s.targetId, [...(groups.get(s.targetId) ?? []), s]);
  return [...groups];
};

function Card({ s, catalogIds, others, onDone }) {
  const categoryId = s.category ?? DEFAULT_CATEGORY;
  const category = getCategory(categoryId);
  const item = isItemCategory(categoryId);
  const [current, setCurrent] = useState(undefined); // undefined: carregando; null: não existe no catálogo
  const [title, setTitle] = useState(s.title);
  const [coverUrl, setCoverUrl] = useState(s.coverUrl);
  const [type, setType] = useState(s.type);
  const [price, setPrice] = useState(formatNumberForInput(s.coverPrice));
  const [volumes, setVolumes] = useState(() => s.volumes.map((v, i) => ({ key: i, ...v })));
  const [busy, setBusy] = useState(false);
  // Em qual série do catálogo aplicar. Você pode trocar (ex.: o usuário digitou "Witch Hat Atelier" e o catálogo
  // tem "atelier-of-witch-hat"): se o id existe no catálogo é uma correção dessa série; se não, uma série nova.
  const [target, setTarget] = useState(s.targetId);
  const mode = catalogIds.has(target) ? "edit" : "new";

  useEffect(() => {
    let cancelled = false;
    if (mode === "new") {
      setCurrent(null);
      return;
    }
    setCurrent(undefined);
    fetchCatalogSeries(target, categoryId)
      .then((series) => !cancelled && setCurrent(series))
      .catch(() => !cancelled && setCurrent(null));
    return () => {
      cancelled = true;
    };
  }, [mode, target, categoryId]);

  const ready = current !== undefined;
  // Edição de série que sumiu do catálogo: sem base para comparar, só dá para rejeitar.
  const orphan = ready && mode === "edit" && current === null;
  // Versão final: o que você editou aqui vale no lugar do que o usuário enviou (volumes repetidos: vale o primeiro).
  const finalVolumes = [...new Map(
    volumes.filter((v) => Number.isInteger(Number(v.n)) && Number(v.n) > 0).map((v) => [Number(v.n), { n: Number(v.n), title: v.title, coverUrl: v.coverUrl }])
  ).values()];
  const edited = { title, coverUrl, type, coverPrice: parsePrice(price), volumes: type === "single" ? [] : finalVolumes };
  const setVolume = (key, field, value) => setVolumes((prev) => prev.map((v) => (v.key === key ? { ...v, [field]: value } : v)));
  const addVolume = () =>
    setVolumes((prev) => [...prev, { key: Math.max(-1, ...prev.map((v) => v.key)) + 1, n: Math.max(0, ...prev.map((v) => Number(v.n) || 0)) + 1, title: "", coverUrl: "" }]);
  // O que o usuário mudou em relação ao catálogo (só numa correção; numa coleção nova tudo é novo).
  const cur = mode === "edit" && current ? current : null;
  const typed = parsePrice(price);
  const changed = {
    title: cur && title.trim() !== cur.title,
    cover: cur && coverUrl.trim() !== cur.coverUrl,
    type: cur && type !== cur.type,
    price: cur && typed != null && Math.round(typed * 100) !== cur.coverPriceCents,
  };
  const field = (on) => (on ? `${INPUT} ring-2 ring-yellow-500` : INPUT);
  const volumeStatus = (v) => {
    if (!cur) return null;
    const old = (cur.volumes ?? []).find((x) => Number(x.n) === Number(v.n));
    if (!old) return "new";
    return v.title.trim() !== old.title || (v.coverUrl.trim() && v.coverUrl.trim() !== old.coverUrl) ? "changed" : null;
  };
  const volumeChanges = cur ? volumes.filter((v) => volumeStatus(v)).length : 0;
  const overlay = ready && !orphan ? makeOverlay(mode === "edit" ? current : null, edited) : null;
  const lines = ready ? describeOverlay(mode === "edit" ? current : null, overlay) : [];

  const run = async (action, removed = [s.id]) => {
    setBusy(true);
    try {
      await action();
      onDone(removed);
    } catch (error) {
      console.error("Erro ao revisar sugestão:", error);
      alert("Não foi possível salvar a decisão.");
      setBusy(false);
    }
  };

  return (
    <li className="bg-gray-800 border border-gray-700 rounded-lg p-4">
      <p className="text-xs mb-3">
        <span className={`px-2 py-1 rounded font-bold ${mode === "edit" ? "bg-yellow-700" : "bg-green-700"}`}>
          {mode === "edit" ? `Correção de «${current?.title ?? s.targetId}»` : item ? `Novo item` : "Nova coleção"}
        </span>
        {categoryId !== DEFAULT_CATEGORY && (
          <span className="ml-2 px-2 py-1 rounded font-bold bg-gray-600">{category.icon} {category.label}</span>
        )}
        <span>
        </span>
      </p>
      <label className="block text-xs text-gray-400 mb-3">
        Aplicar em (id da série no catálogo; um id novo cria uma série nova)
        <input className={`${INPUT} mt-1`} list={`catalog-ids-${categoryId}`} value={target} onChange={(e) => setTarget(e.target.value.trim())} />
      </label>
      <div className="flex gap-4 flex-wrap">
        {mode === "edit" && current && (
          <div className="text-center text-xs text-gray-400">
            Atual
            <CoverImage src={current.coverUrl} alt="capa atual" className="w-28 h-40 object-cover rounded mt-1" />
          </div>
        )}
        <div className="text-center text-xs text-gray-400">
          Sugerida
          <CoverImage src={coverUrl} alt="capa sugerida" className="w-28 h-40 object-cover rounded mt-1" />
        </div>
        <div className="grow min-w-60 space-y-2">
          <input className={field(changed.title)} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Nome" />
          {changed.title && <p className="text-xs text-yellow-400">Alterado. No catálogo: «{cur.title}»</p>}
          <input className={field(changed.cover)} value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} aria-label="Link da capa" />
          {changed.cover && <p className="text-xs text-yellow-400">Capa alterada (compare as imagens ao lado).</p>}
          <div className="flex gap-2">
            <select className={field(changed.type)} value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo" disabled={item}>
              <option value="collection">Coleção (vários volumes)</option>
              <option value="single">Volume único</option>
            </select>
            <input className={field(changed.price)} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Valor de capa (ex: 34,90)" aria-label="Valor de capa" />
          </div>
          {changed.price && <p className="text-xs text-yellow-400">Valor alterado. No catálogo: {cur.coverPriceCents != null ? `R$ ${(cur.coverPriceCents / 100).toFixed(2).replace(".", ",")}` : "sem valor"}</p>}
          {changed.type && <p className="text-xs text-yellow-400">Tipo alterado.</p>}
          {s.note && <p className="text-xs text-gray-300">Nota do usuário: {s.note}</p>}
          {!ready && <p className="text-xs text-gray-400">Comparando com o catálogo...</p>}
          {orphan && <p className="text-xs text-red-400">A série não existe mais no catálogo.</p>}
          {ready && !orphan && (
            <ul className="text-xs text-gray-200 list-disc pl-4">
              {lines.length ? lines.map((l) => <li key={l}>{l}</li>) : <li>Nenhuma diferença em relação ao catálogo.</li>}
            </ul>
          )}
        </div>
      </div>
      {type === "collection" && !item && (
        <details className="mt-3" open={volumeChanges > 0 && volumeChanges <= 12}>
          <summary className="cursor-pointer text-sm text-gray-300">
            Volumes ({finalVolumes.length}): editar antes de aceitar
            {cur && <span className="text-yellow-400"> · {volumeChanges ? `${volumeChanges} com alteração do usuário` : "sem alterações do usuário"}</span>}
          </summary>
          <div className="space-y-2 mt-2">
            {volumes.map((v) => {
              const status = volumeStatus(v);
              const old = status === "changed" ? (cur.volumes ?? []).find((x) => Number(x.n) === Number(v.n)) : null;
              return (
              <div key={v.key} title={old ? `No catálogo: ${old.title}` : undefined} className={`grid grid-cols-[4rem_1fr_1fr_auto] gap-2 items-center rounded-md p-1 ${status === "new" ? "ring-2 ring-green-600 bg-green-950/30" : status === "changed" ? "ring-2 ring-yellow-500 bg-yellow-950/20" : ""}`}>
                <input className={INPUT} type="number" min="1" value={v.n} onChange={(e) => setVolume(v.key, "n", e.target.value)} aria-label="Número do volume" />
                <input className={INPUT} value={v.title} onChange={(e) => setVolume(v.key, "title", e.target.value)} placeholder="Nome" aria-label="Nome do volume" />
                <input className={INPUT} value={v.coverUrl} onChange={(e) => setVolume(v.key, "coverUrl", e.target.value)} placeholder="Link da capa" aria-label="Capa do volume" />
                <button onClick={() => setVolumes((prev) => prev.filter((x) => x.key !== v.key))} className="text-red-400 hover:text-red-300 text-sm" aria-label="Remover volume">
                  Remover
                </button>
                {status && (
                  <p className={`col-span-4 text-xs ${status === "new" ? "text-green-400" : "text-yellow-400"}`}>
                    {status === "new" ? "Volume novo (não existe no catálogo)" : `Alterado. No catálogo: «${old.title}»${v.coverUrl.trim() && v.coverUrl.trim() !== old.coverUrl ? " · capa diferente" : ""}`}
                  </p>
                )}
              </div>
              );
            })}
            <button onClick={addVolume} className="px-3 py-1 rounded-md bg-gray-700 hover:bg-gray-600 text-sm">+ Volume</button>
            <p className="text-xs text-gray-500">Remover aqui só tira o volume desta sugestão; volumes que já estão no catálogo nunca são apagados.</p>
          </div>
        </details>
      )}
      <div className="flex gap-3 mt-3">
        <button
          disabled={busy || !overlay}
          onClick={() => run(() => approveSuggestion(s.id, { targetId: target, mode, overlay, category: categoryId }))}
          className="px-4 py-2 rounded-md bg-green-700 hover:bg-green-600 text-white text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Aceitar
        </button>
        {others.length > 0 && (
          <button
            disabled={busy || !overlay}
            onClick={() =>
              run(async () => {
                await approveSuggestion(s.id, { targetId: target, mode, overlay, category: categoryId });
                await Promise.all(others.map((o) => rejectSuggestion(o.id)));
              }, [s.id, ...others.map((o) => o.id)])
            }
            className="px-4 py-2 rounded-md bg-green-900 hover:bg-green-800 text-white text-sm disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Aceitar e rejeitar as outras {others.length}
          </button>
        )}
        <button
          disabled={busy}
          onClick={() => run(() => rejectSuggestion(s.id))}
          className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600 text-sm disabled:opacity-40"
        >
          Rejeitar
        </button>
      </div>
    </li>
  );
}

export default function SuggestionsPanel({ onCount }) {
  const [items, setItems] = useState(null);
  const [idsByCategory, setIdsByCategory] = useState({}); // categoria -> Set de ids do catálogo
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchPendingSuggestions()
      .then(async (list) => {
        const categories = [...new Set(list.map((s) => s.category ?? DEFAULT_CATEGORY))];
        const indexes = await Promise.all(categories.map((c) => fetchCatalogIndex(c)));
        setIdsByCategory(Object.fromEntries(categories.map((c, i) => [c, new Set(indexes[i].map((e) => e.id))])));
        setItems(list);
        onCount?.(list.length);
      })
      .catch((error) => {
        console.error("Erro ao carregar sugestões:", error);
        setFailed(true);
      });
  }, [onCount]);

  const done = (removed) =>
    setItems((prev) => {
      const next = prev.filter((x) => !removed.includes(x.id));
      onCount?.(next.length);
      return next;
    });

  if (failed) return <p className="text-red-400">Não foi possível carregar as sugestões. Confira as regras do Firestore.</p>;
  if (!items) return <p className="text-gray-400">Carregando...</p>;
  return (
    <div>
      <p className="text-sm text-gray-400 mb-4">
        Aceitar só registra a decisão. O catálogo é atualizado e publicado todo dia de madrugada, ou agora em{" "}
        {ACTIONS_URL ? (
          <a className="text-blue-400 underline" href={ACTIONS_URL} target="_blank" rel="noreferrer">Publicar agora (Run workflow)</a>
        ) : (
          "Actions › Curadoria do catálogo › Run workflow"
        )}
        .
      </p>
      {items.length === 0 ? (
        <p className="text-gray-400">Nenhuma sugestão pendente.</p>
      ) : (
        <div className="space-y-6">
          {Object.entries(idsByCategory).map(([cat, ids]) => (
            <datalist key={cat} id={`catalog-ids-${cat}`}>
              {[...ids].map((id) => (
                <option key={id} value={id} />
              ))}
            </datalist>
          ))}
          {groupByTarget(items).map(([targetId, group]) => (
            <section key={targetId} className={group.length > 1 ? "border-l-4 border-yellow-600 pl-3" : ""}>
              {group.length > 1 && (
                <p className="text-sm text-yellow-400 mb-2">
                  {group.length} usuários sugeriram «{targetId}». Compare e aceite uma; "Aceitar e rejeitar as outras" fecha o grupo.
                </p>
              )}
              <ul className="space-y-4">
                {group.map((s) => (
                  <Card key={s.id} s={s} catalogIds={idsByCategory[s.category ?? DEFAULT_CATEGORY] ?? new Set()} others={group.filter((o) => o.id !== s.id)} onDone={done} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
