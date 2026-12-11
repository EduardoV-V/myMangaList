import { useCallback, useEffect, useMemo, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import CoverImage from "./CoverImage";
import { fetchCatalogIndex, fetchCatalogSeries } from "../data/catalog";
import { fetchPendingEdit, fetchPendingEditIds, saveEdit } from "../data/catalogEdits";
import { buildEdit, formFromEdit, formFromSeries } from "../lib/catalogEdit";
import { slugify } from "../lib/prices";
import { CATEGORIES, DEFAULT_CATEGORY, getCategory, isItemCategory, newItemId } from "../lib/categories";
import { ACTIONS_URL } from "../config-admin";

const INPUT = "w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100 text-sm";
const BTN = "px-3 py-1 rounded-md bg-gray-700 hover:bg-gray-600 text-sm disabled:opacity-30";

/** Uma linha de volume: o número é a posição na lista, então não é editável. */
function VolumeRow({ v, index, last, onChange, onMove, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: v.key });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}
      className="grid grid-cols-[auto_2.5rem_3rem_1fr_1fr_auto] gap-2 items-center bg-gray-800 border border-gray-700 rounded-md p-2"
    >
      <button {...attributes} {...listeners} className="cursor-grab touch-none px-2 text-gray-400 hover:text-gray-100" aria-label="Arrastar volume" title="Arraste para reordenar">
        ⠿
      </button>
      <span className="text-center font-bold text-blue-300">{index + 1}</span>
      <CoverImage src={v.coverUrl} alt="" className="w-10 h-14 object-cover rounded" />
      <input className={INPUT} value={v.title} onChange={(e) => onChange("title", e.target.value)} placeholder="Nome do volume" aria-label={`Nome do volume ${index + 1}`} />
      <input className={INPUT} value={v.coverUrl} onChange={(e) => onChange("coverUrl", e.target.value)} placeholder="Link da capa" aria-label={`Capa do volume ${index + 1}`} />
      <div className="flex gap-1">
        <button className={BTN} disabled={index === 0} onClick={() => onMove(-1)} aria-label="Subir">↑</button>
        <button className={BTN} disabled={last} onClick={() => onMove(1)} aria-label="Descer">↓</button>
        <button className={`${BTN} text-red-400`} onClick={onRemove} aria-label="Remover volume">✕</button>
      </div>
    </div>
  );
}

function Editor({ initial, categoryId, pending, isTaken, onSaved, onCancel }) {
  const item = isItemCategory(categoryId);
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setVolume = (key, field, value) => set({ volumes: form.volumes.map((v) => (v.key === key ? { ...v, [field]: value } : v)) });
  const move = (index, delta) => set({ volumes: arrayMove(form.volumes, index, index + delta) });
  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = form.volumes.findIndex((v) => v.key === active.id);
    const to = form.volumes.findIndex((v) => v.key === over.id);
    set({ volumes: arrayMove(form.volumes, from, to) });
  };
  const addVolume = () => set({ volumes: [...form.volumes, { key: Math.max(-1, ...form.volumes.map((v) => v.key)) + 1, title: "", coverUrl: "" }] });

  const save = async (remove = false) => {
    setError("");
    setBusy(true);
    try {
      if (remove) {
        if (!window.confirm(`Remover «${form.title}» do catálogo? A coleta não vai trazê-la de volta.`)) return;
        await saveEdit(form.id, { removed: true, title: form.title }, categoryId);
      } else {
        // Itens de outras categorias ganham um id único (o mesmo título pode existir em versões diferentes, ex.: Switch e N64).
        const id = form.isNew && item ? newItemId(categoryId, form.title, slugify(form.title)) : form.id;
        if (form.isNew && (!id || isTaken(id))) throw new Error("Escolha um id novo e único para a coleção.");
        await saveEdit(id, buildEdit({ ...form, type: item ? "single" : form.type }), categoryId);
        return onSaved("salva", id);
      }
      onSaved("removida", form.id);
    } catch (e) {
      console.error("Erro ao salvar edição:", e);
      setError(e.message || "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {pending && <p className="text-sm text-yellow-400">Há uma edição salva ainda não publicada: é ela que aparece aqui.</p>}
      <div className="flex gap-4 flex-wrap">
        <CoverImage src={form.coverUrl || form.volumes[0]?.coverUrl} alt="capa" className="w-28 h-40 object-cover rounded" />
        <div className="grow min-w-60 space-y-2">
          {form.isNew && !item && (
            <label className="block text-xs text-gray-400">
              Id (endereço no catálogo)
              <input className={`${INPUT} mt-1`} value={form.id} onChange={(e) => set({ id: slugify(e.target.value) })} />
            </label>
          )}
          <input className={INPUT} value={form.title} onChange={(e) => set(form.isNew && !item ? { title: e.target.value, id: slugify(e.target.value) } : { title: e.target.value })} placeholder={item ? "Nome do item (ex.: Zelda Ocarina of Time (Switch))" : "Nome da coleção"} aria-label="Nome" />
          <input className={INPUT} value={form.coverUrl} onChange={(e) => set({ coverUrl: e.target.value })} placeholder="Link da capa (vazio = capa do volume 1)" aria-label="Capa da coleção" />
          <div className="flex gap-2">
            {!item && <select className={INPUT} value={form.type} onChange={(e) => set({ type: e.target.value })} aria-label="Tipo">
              <option value="collection">Coleção (vários volumes)</option>
              <option value="single">Volume único</option>
            </select>}
            <input className={INPUT} value={form.price} onChange={(e) => set({ price: e.target.value })} placeholder="Valor de capa (ex: 34,90)" aria-label="Valor de capa" />
          </div>
        </div>
      </div>

      {form.type === "collection" && !item && (
        <div className="space-y-2">
          <p className="text-sm text-gray-300">
            {form.volumes.length} volume(s). A numeração segue a ordem da lista: arraste (⠿) ou use ↑ ↓. Remover um volume renumera os seguintes.
          </p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={form.volumes.map((v) => v.key)} strategy={verticalListSortingStrategy}>
              {form.volumes.map((v, i) => (
                <VolumeRow
                  key={v.key}
                  v={v}
                  index={i}
                  last={i === form.volumes.length - 1}
                  onChange={(field, value) => setVolume(v.key, field, value)}
                  onMove={(d) => move(i, d)}
                  onRemove={() => set({ volumes: form.volumes.filter((x) => x.key !== v.key) })}
                />
              ))}
            </SortableContext>
          </DndContext>
          <button className={BTN} onClick={addVolume}>+ Volume</button>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-3 flex-wrap">
        <button disabled={busy} onClick={() => save(false)} className="px-4 py-2 rounded-md bg-green-700 hover:bg-green-600 text-white text-sm font-bold disabled:opacity-40">
          Salvar edição
        </button>
        <button disabled={busy} onClick={onCancel} className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600 text-sm">Voltar</button>
        {!form.isNew && (
          <button disabled={busy} onClick={() => save(true)} className="ml-auto px-4 py-2 rounded-md bg-red-900 hover:bg-red-800 text-sm">
            Remover do catálogo
          </button>
        )}
      </div>
    </div>
  );
}

export default function CatalogEditor() {
  const [categoryId, setCategoryId] = useState(DEFAULT_CATEGORY);
  const item = isItemCategory(categoryId);
  const [index, setIndex] = useState(null);
  const [pendingIds, setPendingIds] = useState(new Set());
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null); // { initial, pending }
  const [loadingId, setLoadingId] = useState("");
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setIndex(null);
    setFailed(false);
    Promise.all([fetchCatalogIndex(categoryId), fetchPendingEditIds()])
      .then(([list, ids]) => {
        setIndex(list);
        setPendingIds(new Set(ids));
      })
      .catch((error) => {
        console.error("Erro ao carregar o catálogo:", error);
        setFailed(true);
      });
  }, [categoryId]);
  useEffect(load, [load]);

  const results = useMemo(() => {
    const q = slugify(search);
    return (index ?? []).filter((e) => !q || slugify(e.title).includes(q) || e.id.includes(q)).slice(0, 60);
  }, [index, search]);

  const open = async (id) => {
    setLoadingId(id);
    setMessage("");
    try {
      const series = await fetchCatalogSeries(id, categoryId).catch(() => null);
      const edit = await fetchPendingEdit(id);
      if (edit && !edit.removed) setEditing({ initial: formFromEdit(id, edit, series?.title), pending: true });
      else if (series) setEditing({ initial: formFromSeries(series), pending: Boolean(edit?.removed) });
      else setMessage("Não foi possível abrir esta série.");
    } finally {
      setLoadingId("");
    }
  };

  const startNew = () => {
    setMessage("");
    setEditing({ initial: { id: "", isNew: true, base: "", title: "", type: item ? "single" : "collection", coverUrl: "", price: "", volumes: item ? [] : [{ key: 0, title: "", coverUrl: "" }] }, pending: false });
  };

  const saved = (what, id) => {
    setEditing(null);
    setPendingIds((prev) => new Set(prev).add(id));
    setMessage(`Edição ${what}. Ela entra no catálogo e no site na próxima execução da Curadoria (todo dia às 03:30) ou agora em`);
  };

  if (failed) return <p className="text-red-400">Não foi possível carregar o catálogo ou as edições. Confira as regras do Firestore (catalogEdits).</p>;
  if (!index) return <p className="text-gray-400">Carregando...</p>;

  if (editing) {
    return (
      <div>
        <h2 className="text-xl font-bold mb-4">{editing.initial.isNew ? (item ? "Novo item" : "Nova coleção") : editing.initial.title}</h2>
        <Editor key={editing.initial.id || "new"} categoryId={categoryId} initial={editing.initial} pending={editing.pending} isTaken={(id) => index.some((e) => e.id === id)} onSaved={saved} onCancel={() => setEditing(null)} />
      </div>
    );
  }

  return (
    <div>
      {message && (
        <p className="text-sm text-green-400 mb-4">
          {message}{" "}
          {ACTIONS_URL ? <a className="underline" href={ACTIONS_URL} target="_blank" rel="noreferrer">Publicar agora (Run workflow)</a> : "Actions › Curadoria do catálogo › Run workflow"}.
        </p>
      )}
      <div className="flex gap-2 mb-4">
        <select className={`${INPUT} max-w-48`} value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setSearch(""); }} aria-label="Categoria">
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.label}</option>)}
        </select>
        <input className={INPUT} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Buscar em ${getCategory(categoryId).label}: ${index.length} no catálogo`} aria-label="Buscar coleção" />
        <button className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold whitespace-nowrap" onClick={startNew}>+ Nova</button>
      </div>
      <ul className="space-y-2">
        {results.map((e) => (
          <li key={e.id}>
            <button onClick={() => open(e.id)} disabled={loadingId === e.id} className="w-full flex items-center gap-3 text-left bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-md p-2">
              <CoverImage src={e.coverUrl} alt="" className="w-10 h-14 object-cover rounded" />
              <span className="grow">
                {e.title} <span className="text-xs text-gray-400">{item ? "" : e.type === "single" ? "· volume único" : `· ${e.volumeCount} volume(s)`}</span>
              </span>
              {pendingIds.has(e.id) && <span className="text-xs px-2 py-1 rounded bg-yellow-700">edição pendente</span>}
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="text-gray-400">Nada encontrado.</li>}
      </ul>
    </div>
  );
}
