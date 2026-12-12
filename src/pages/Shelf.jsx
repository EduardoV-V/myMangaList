import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { useAuth } from "../auth/AuthContext";
import { saveOrder, saveVolumes } from "../data/collections";
import { fetchGroups } from "../data/groups";
import { useLibrary } from "../data/useLibrary";
import { categoryOf, isCategoryId, isGeneralId, getCategory } from "../lib/categories";
import { useGeneral } from "../data/useGeneral";
import { normalizeText } from "../lib/text";
import { collectionTotal, formatPrice } from "../lib/prices";
import { CollectionCard, SortableCollectionCard } from "../components/CollectionCard";
import CollectionModal from "../components/CollectionModal";
import FeedbackModal from "../components/FeedbackModal";
import GroupBar from "../components/GroupBar";
import SortSelector from "../components/SortSelector";
import UserLinks from "../components/UserLinks";

const GRID = "grid grid-cols-2 min-[500px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4 w-full max-w-7xl";

/** Estante de uma categoria: os itens do usuário, com grupos, ordenação e edição da ordem. */
export default function Shelf() {
  const { category: categoryId } = useParams();
  const { generals, loaded } = useGeneral();
  if (!isCategoryId(categoryId)) return <Navigate to="/" replace />;
  if (isGeneralId(categoryId)) {
    if (!loaded) return null; // ainda carregando as coleções gerais
    if (!generals.some((g) => g.id === categoryId)) return <Navigate to="/" replace />;
  }
  return <ShelfView key={categoryId} categoryId={categoryId} />;
}

function ShelfView({ categoryId }) {
  const category = getCategory(categoryId);
  const { user, isAdmin, logout } = useAuth();
  const uid = user.uid;
  const { collections, setCollections, status, load } = useLibrary(uid);
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [sortOrder, setSortOrder] = useState("alphabetical");
  const [orderAsc, setOrderAsc] = useState(true);
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [search, setSearch] = useState("");
  const { rename, remove } = useGeneral();
  const navigate = useNavigate();
  const general = isGeneralId(categoryId);

  const renameThis = async () => {
    const title = window.prompt("Novo nome da coleção:", category.label);
    if (!title?.trim()) return;
    try {
      await rename(categoryId, title);
    } catch (error) {
      alert(error.message || "Não foi possível renomear.");
    }
  };

  const removeThis = async () => {
    if (!window.confirm(`Excluir a coleção «${category.label}» com todos os itens e grupos dela? Isso não pode ser desfeito.`)) return;
    try {
      await remove(categoryId);
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Erro ao excluir coleção:", error);
      alert("Não foi possível excluir. Tente novamente.");
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const loadGroups = useCallback(async () => {
    try {
      const all = await fetchGroups(uid);
      const mine = all.filter((g) => g.category === categoryId);
      setGroups(mine);
      setActiveGroup((current) => (mine.some((g) => g.id === current) ? current : null));
    } catch (error) {
      console.error("Erro ao carregar grupos:", error);
    }
  }, [uid, categoryId]);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  const items = useMemo(() => collections.filter((c) => categoryOf(c) === categoryId), [collections, categoryId]);

  const displayed = useMemo(() => {
    const group = groups.find((g) => g.id === activeGroup);
    const list = group ? items.filter((c) => group.itemIds.includes(c.id)) : [...items];
    if (sortOrder === "alphabetical") {
      list.sort((a, b) => a.title.localeCompare(b.title, "pt-BR") * (orderAsc ? 1 : -1));
    } else {
      // Sem posição salva vai para o fim, em ordem alfabética.
      const pos = (c) => c.customOrder ?? Infinity;
      list.sort((a, b) => pos(a) - pos(b) || a.title.localeCompare(b.title, "pt-BR"));
    }
    return list;
  }, [items, groups, activeGroup, sortOrder, orderAsc]);

  // A busca só filtra a exibição; ao editar a ordem a lista completa volta, para não reordenar por engano.
  const searching = normalizeText(search).length > 0 && !isEditingOrder;
  const visible = useMemo(() => {
    const q = normalizeText(search);
    return searching ? displayed.filter((c) => normalizeText(c.title).includes(q)) : displayed;
  }, [displayed, search, searching]);

  const selected = collections.find((c) => c.id === selectedId) ?? null;
  const totalSpent = items.reduce((sum, c) => sum + collectionTotal(c), 0);

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = displayed.findIndex((c) => c.id === active.id);
    const to = displayed.findIndex((c) => c.id === over.id);
    const moved = arrayMove(displayed, from, to).map((c, index) => ({ ...c, customOrder: index }));
    const byId = new Map(moved.map((c) => [c.id, c]));
    setCollections((prev) => prev.map((c) => byId.get(c.id) ?? c));
  };

  const toggleOwned = async (colId, volId) => {
    const target = collections.find((c) => c.id === colId);
    const volumes = target.volumes.map((v) => (v.id === volId ? { ...v, owned: !v.owned } : v));
    try {
      await saveVolumes(uid, colId, volumes);
      setCollections((prev) => prev.map((c) => (c.id === colId ? { ...c, volumes } : c)));
    } catch (error) {
      console.error("Erro ao salvar volume:", error);
      alert("Não foi possível salvar. Tente novamente.");
    }
  };

  const saveCustomOrder = async () => {
    try {
      await saveOrder(uid, displayed);
    } catch (error) {
      console.error("Erro ao salvar ordem personalizada:", error);
      alert("Não foi possível salvar a ordem.");
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full">
      <div className="w-full flex flex-col items-center px-4">
        <div className="max-w-7xl w-full">
          <p className="text-sm mb-2"><Link to="/" className="text-gray-400 hover:text-gray-100">← Início</Link></p>
          <h1 className="text-4xl font-bold text-center mb-2 text-blue-400">{category.icon} {category.label}</h1>
          {general && (
            <p className="text-center text-sm mb-2 space-x-4">
              <button onClick={renameThis} className="underline text-gray-400 hover:text-gray-100">Renomear coleção</button>
              <button onClick={removeThis} className="underline text-red-400">Excluir coleção</button>
            </p>
          )}
          <p className="text-center text-lg text-gray-300 mb-4">Total investido: R$ {formatPrice(totalSpent)}</p>
          <UserLinks user={user} isAdmin={isAdmin} onSync={() => { load(true); loadGroups(); }} onFeedback={() => setShowFeedback(true)} onLogout={logout} />

          <div className="flex gap-4 mb-6 justify-center flex-wrap">
            <Link
              to={`/add-collection?cat=${categoryId}`}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-lg text-lg transition-colors shadow-lg"
            >
              {category.collections ? "Adicionar Coleção" : `Adicionar ${category.singular}`}
            </Link>
            {category.catalog && (
              <Link
                to={`/catalog/${categoryId}`}
                className="bg-gray-700 hover:bg-gray-600 text-white font-bold px-6 py-3 rounded-lg text-lg transition-colors shadow-lg"
              >
                Buscar no catálogo
              </Link>
            )}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Buscar em ${category.label}`}
            aria-label="Buscar na estante"
            className="w-full max-w-md mx-auto block px-4 py-2 mb-4 bg-gray-700 border border-gray-600 rounded-md text-gray-100"
          />

          <SortSelector
            sortOrder={sortOrder}
            setSortOrder={setSortOrder}
            isEditingOrder={isEditingOrder}
            setIsEditingOrder={setIsEditingOrder}
            onSaveOrder={saveCustomOrder}
            orderAsc={orderAsc}
            setOrderAsc={setOrderAsc}
          />
        </div>
      </div>

      {status === "ready" && (
        <div className="mt-4">
          <GroupBar uid={uid} category={categoryId} groups={groups} items={items} active={activeGroup} onSelect={setActiveGroup} onChanged={loadGroups} />
        </div>
      )}

      <div className="w-full px-4 py-8 flex justify-center">
        {status !== "ready" ? (
          <h2 className="text-xl text-gray-400 py-12">
            {status === "loading" ? "Carregando..." : "Não foi possível carregar as coleções."}
          </h2>
        ) : visible.length === 0 ? (
          <h2 className="text-xl text-gray-400 py-12">
            {searching ? "Nada encontrado para esta busca." : activeGroup ? "Este grupo ainda não tem itens." : category.collections ? "Nenhuma coleção encontrada" : "Nenhum item encontrado"}
          </h2>
        ) : sortOrder === "custom" && isEditingOrder ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={displayed.map((c) => c.id)} strategy={rectSortingStrategy}>
              <div className={GRID}>
                {displayed.map((c) => (
                  <SortableCollectionCard key={c.id} collection={c} />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <div className={GRID}>
            {visible.map((c) => (
              <CollectionCard key={c.id} collection={c} onOpen={(col) => setSelectedId(col.id)} />
            ))}
          </div>
        )}
      </div>

      {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}

      {selected && (
        <CollectionModal
          collection={selected}
          onClose={() => setSelectedId(null)}
          onToggleOwned={toggleOwned}
        />
      )}
    </div>
  );
}
