import { useMemo, useState } from "react";
import { deleteGroup, saveGroup } from "../data/groups";
import { MAX_GROUP_TITLE } from "../lib/categories";
import { normalizeText } from "../lib/text";

const INPUT = "w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100 text-sm";

/** Criar e editar um grupo: nome e quais itens da categoria fazem parte. */
function GroupModal({ uid, category, group, groups, items, onClose, onSaved }) {
  // Em que outro grupo cada item já está (um item só pode estar em um grupo).
  const elsewhere = useMemo(() => {
    const map = new Map();
    for (const g of groups) if (g.id !== group?.id) for (const id of g.itemIds) if (!map.has(id)) map.set(id, g.title);
    return map;
  }, [groups, group]);
  const [title, setTitle] = useState(group?.title ?? "");
  const [selected, setSelected] = useState(new Set(group?.itemIds ?? []));
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const visible = useMemo(() => {
    const q = normalizeText(filter);
    return items.filter((c) => !q || normalizeText(c.title).includes(q)).sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
  }, [items, filter]);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
      onSaved();
    } catch (e) {
      console.error("Erro no grupo:", e);
      setError(e.message || "Não foi possível salvar.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 rounded-xl p-6 w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col border border-gray-700 shadow-2xl">
        <h2 className="text-xl font-bold mb-4">{group ? "Editar grupo" : "Novo grupo"}</h2>
        <input className={INPUT} value={title} maxLength={MAX_GROUP_TITLE} onChange={(e) => setTitle(e.target.value)} placeholder="Nome do grupo (ex.: Exclusivos Sony)" aria-label="Nome do grupo" />
        <input className={`${INPUT} mt-3`} value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar item" aria-label="Buscar item" />
        <p className="text-xs text-gray-400 mt-3 mb-1">{selected.size} item(ns) no grupo. Cada item fica em um único grupo: se escolher um que já está em outro, ele é movido para este.</p>
        <ul className="overflow-y-auto grow space-y-1 border border-gray-700 rounded-md p-2">
          {visible.map((c) => (
            <li key={c.id}>
              <label className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-700 rounded px-1 py-1">
                <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                {c.title}
                {elsewhere.has(c.id) && <span className="text-xs text-yellow-400">· está em «{elsewhere.get(c.id)}»{selected.has(c.id) ? " (será movido)" : ""}</span>}
              </label>
            </li>
          ))}
          {visible.length === 0 && <li className="text-sm text-gray-400">Nenhum item.</li>}
        </ul>
        {error && <p className="text-sm text-red-400 mt-2">{error}</p>}
        <div className="flex gap-3 mt-4">
          <button
            disabled={busy || !title.trim()}
            onClick={() => run(() => saveGroup(uid, { category, group, title, itemIds: [...selected] }, groups))}
            className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold disabled:opacity-40"
          >
            Salvar
          </button>
          <button disabled={busy} onClick={onClose} className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600 text-sm">Cancelar</button>
          {group && (
            <button
              disabled={busy}
              onClick={() => window.confirm(`Excluir o grupo «${group.title}»? Os itens continuam na estante.`) && run(() => deleteGroup(uid, group.id))}
              className="ml-auto px-4 py-2 rounded-md bg-red-900 hover:bg-red-800 text-sm"
            >
              Excluir grupo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Barra de grupos da estante: "Todos", um botão por grupo (com a contagem) e "+ Grupo". */
export default function GroupBar({ uid, category, groups, items, active, onSelect, onChanged }) {
  const [modal, setModal] = useState(null); // null | "new" | grupo
  const ids = useMemo(() => new Set(items.map((c) => c.id)), [items]);
  const chip = (on) => `px-3 py-1 rounded-full text-sm border ${on ? "bg-blue-600 border-blue-500 text-white" : "bg-gray-800 border-gray-600 text-gray-300 hover:bg-gray-700"}`;
  const activeGroup = groups.find((g) => g.id === active);

  return (
    <div className="w-full max-w-7xl mx-auto px-4 mb-2">
      <div className="flex flex-wrap gap-2 items-center justify-center">
        <button className={chip(!active)} onClick={() => onSelect(null)}>Todos ({items.length})</button>
        {groups.map((g) => (
          <button key={g.id} className={chip(active === g.id)} onClick={() => onSelect(g.id)}>
            {g.title} ({g.itemIds.filter((id) => ids.has(id)).length})
          </button>
        ))}
        <button className="px-3 py-1 rounded-full text-sm border border-dashed border-gray-500 text-gray-400 hover:text-gray-100" onClick={() => setModal("new")}>
          + Grupo
        </button>
        {activeGroup && (
          <button className="text-xs text-gray-400 hover:text-gray-100 underline" onClick={() => setModal(activeGroup)}>Editar grupo</button>
        )}
      </div>
      {modal && (
        <GroupModal
          uid={uid}
          category={category}
          group={modal === "new" ? null : modal}
          groups={groups}
          items={items}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}
