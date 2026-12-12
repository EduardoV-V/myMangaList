import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { fetchCatalogIndex, fetchCatalogSeries } from "../data/catalog";
import { addFromCatalog, fetchCollections } from "../data/collections";
import { getCategory, isCatalogCategory, isItemCategory } from "../lib/categories";
import { normalizeText } from "../lib/text";
import CoverImage from "../components/CoverImage";

const PAGE_SIZE = 60;

export default function Catalog() {
  const { category: categoryId } = useParams();
  if (!isCatalogCategory(categoryId)) return <Navigate to="/" replace />;
  return <CatalogView key={categoryId} categoryId={categoryId} />;
}

function CatalogView({ categoryId }) {
  const category = getCategory(categoryId);
  const item = isItemCategory(categoryId);
  const { user } = useAuth();
  const uid = user.uid;
  const [index, setIndex] = useState(null);
  const [mine, setMine] = useState(new Set());
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [page, setPage] = useState(1);

  // O catálogo só é baixado nesta página.
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchCatalogIndex(categoryId).catch((error) => {
        console.error("[CATÁLOGO ESTÁTICO] Falha:", error);
        throw error;
      }),
      fetchCollections(uid).catch((error) => {
        console.error("[FIRESTORE] Falha ao carregar biblioteca:", error);
        throw error;
      }),
    ])
      .then(([idx, library]) => {
        if (cancelled) return;
        setIndex(idx);
        setMine(new Set(library.map((c) => c.id)));
      })
      .catch((error) => {
        console.error("Erro ao carregar catálogo:", error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [uid, categoryId]);

  const results = useMemo(() => {
    if (!index) return [];
    const q = normalizeText(query);
    return index.filter((s) => !q || normalizeText(s.title).includes(q));
  }, [index, query]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);
  const visible = results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const goTo = (n) => {
    setPage(n);
    window.scrollTo({ top: 0 });
  };

  const add = async (id) => {
    setBusyId(id);
    try {
      await addFromCatalog(uid, await fetchCatalogSeries(id, categoryId), categoryId);
      setMine((prev) => new Set(prev).add(id));
    } catch (error) {
      console.error("Erro ao adicionar:", error);
      alert(error.message || "Não foi possível adicionar.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-blue-400">Catálogo · {category.icon} {category.label}</h1>
          <Link to={`/c/${categoryId}`} className="text-gray-400 hover:text-gray-100 px-4 py-2">← {category.label}</Link>
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          placeholder="Buscar pelo nome"
          className="w-full max-w-md px-4 py-2 mb-6 bg-gray-700 border border-gray-600 rounded-md text-gray-100"
        />

        {failed ? (
          <p className="text-gray-400">Não foi possível carregar o catálogo.</p>
        ) : !index ? (
          <p className="text-gray-400">Carregando...</p>
        ) : results.length === 0 ? (
          <p className="text-gray-400">{index.length === 0 ? "O catálogo desta categoria ainda está vazio: ele cresce com as sugestões dos usuários. Cadastre o seu item manualmente e sugira-o ao catálogo." : "Nenhum título encontrado. Você pode cadastrar manualmente na estante."}</p>
        ) : (
          <>
            <div className="grid grid-cols-2 min-[500px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
              {visible.map((s) => (
                <div key={s.id} className="bg-gray-800 shadow-lg rounded-xl p-3 border border-gray-700 flex flex-col">
                  <CoverImage
                    src={s.coverUrl}
                    alt={s.title}
                    loading="lazy"
                    className="rounded-lg mx-auto object-cover shadow-md"
                    style={{ width: "150px", height: "225px" }}
                  />
                  <h2 className="text-center font-bold mt-3 text-gray-100 grow">{s.title}</h2>
                  <p className="text-center text-xs text-gray-400 mt-1">
                    {item ? "" : s.type === "single" ? "Volume Único" : `${s.volumeCount} volumes`}
                  </p>
                  <button
                    onClick={() => add(s.id)}
                    disabled={mine.has(s.id) || busyId === s.id}
                    className="mt-3 px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold disabled:bg-gray-700 disabled:text-gray-400 disabled:cursor-not-allowed"
                  >
                    {mine.has(s.id) ? "Na sua coleção" : busyId === s.id ? "Adicionando..." : "Adicionar"}
                  </button>
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <nav className="flex items-center justify-center gap-4 mt-6 text-sm text-gray-300">
                <button
                  onClick={() => goTo(current - 1)}
                  disabled={current === 1}
                  className="px-3 py-2 rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Anterior
                </button>
                <span>
                  Página {current} de {totalPages} ({results.length} títulos)
                </span>
                <button
                  onClick={() => goTo(current + 1)}
                  disabled={current === totalPages}
                  className="px-3 py-2 rounded-md bg-gray-700 hover:bg-gray-600 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Próxima
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </div>
  );
}
