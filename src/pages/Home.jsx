import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
import { fetchCollections, saveOrder, saveVolumes } from "../data/collections";
import { syncPublicProfile } from "../data/profiles";
import { collectionTotal, formatPrice } from "../lib/prices";
import { CollectionCard, SortableCollectionCard } from "../components/CollectionCard";
import CollectionModal from "../components/CollectionModal";
import FeedbackModal from "../components/FeedbackModal";
import SortSelector from "../components/SortSelector";

const GRID = "grid grid-cols-2 min-[500px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4 w-full max-w-7xl";

export default function Home() {
  const { user, isAdmin, logout } = useAuth();
  const uid = user.uid;
  const [collections, setCollections] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [selectedId, setSelectedId] = useState(null);
  const [sortOrder, setSortOrder] = useState("alphabetical");
  const [orderAsc, setOrderAsc] = useState(true);
  const [isEditingOrder, setIsEditingOrder] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Lê do cache local; só vai ao servidor se a última sincronização for antiga.
  const load = useCallback(
    async (force = false) => {
      setStatus("loading");
      try {
        const list = await fetchCollections(uid, { force });
        setCollections(list);
        setStatus("ready");
        // Mantém a página pública do perfil em dia (no máximo uma vez por hora; só grava se algo mudou).
        syncPublicProfile(uid, list, { force }).catch((error) => console.error("Erro ao atualizar o perfil público:", error));
      } catch (error) {
        console.error("Erro ao carregar coleções:", error);
        setStatus("error");
      }
    },
    [uid]
  );

  useEffect(() => {
    load();
  }, [load]);

  const displayed = useMemo(() => {
    const list = [...collections];
    if (sortOrder === "alphabetical") {
      list.sort((a, b) => a.title.localeCompare(b.title, "pt-BR") * (orderAsc ? 1 : -1));
    } else {
      // Sem posição salva vai para o fim, em ordem alfabética.
      const pos = (c) => c.customOrder ?? Infinity;
      list.sort((a, b) => pos(a) - pos(b) || a.title.localeCompare(b.title, "pt-BR"));
    }
    return list;
  }, [collections, sortOrder, orderAsc]);

  const selected = collections.find((c) => c.id === selectedId) ?? null;
  const totalSpent = collections.reduce((sum, c) => sum + collectionTotal(c), 0);

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = displayed.findIndex((c) => c.id === active.id);
    const to = displayed.findIndex((c) => c.id === over.id);
    const moved = arrayMove(displayed, from, to).map((c, index) => ({ ...c, customOrder: index }));
    setCollections(moved);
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
          <h1 className="text-4xl font-bold text-center mb-2 text-blue-400">MyMangaList</h1>

          <p className="text-center text-lg text-gray-300 mb-4">
            Total investido: R$ {formatPrice(totalSpent)}
          </p>

          <p className="text-center text-xs text-gray-500 mb-4">
            {user.email} ·{" "}
            <button className="hover:text-gray-300 underline" onClick={() => load(true)}>Sincronizar</button> ·{" "}
            <button className="hover:text-gray-300 underline" onClick={() => setShowFeedback(true)}>Avisar um problema</button> ·{" "}
            <Link className="hover:text-gray-300 underline" to="/perfil">Meu perfil</Link> ·{" "}
            <Link className="hover:text-gray-300 underline" to="/conta">Minha conta</Link> ·{" "}
            {isAdmin && (
              <>
                <Link className="hover:text-gray-300 underline" to="/admin">Administração</Link> ·{" "}
              </>
            )}
            <button className="hover:text-gray-300 underline" onClick={logout}>Sair</button>
          </p>

          <div className="flex gap-4 mb-6 justify-center">
            <Link
              to="/add-collection"
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-lg text-lg transition-colors shadow-lg"
            >
              Adicionar Coleção
            </Link>
            <Link
              to="/catalog"
              className="bg-gray-700 hover:bg-gray-600 text-white font-bold px-6 py-3 rounded-lg text-lg transition-colors shadow-lg"
            >
              Buscar no catálogo
            </Link>
          </div>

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

      <div className="w-full px-4 py-8 flex justify-center">
        {status !== "ready" ? (
          <h2 className="text-xl text-gray-400 py-12">
            {status === "loading" ? "Carregando..." : "Não foi possível carregar as coleções."}
          </h2>
        ) : displayed.length === 0 ? (
          <h2 className="text-xl text-gray-400 py-12">Nenhuma coleção encontrada</h2>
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
            {displayed.map((c) => (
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
