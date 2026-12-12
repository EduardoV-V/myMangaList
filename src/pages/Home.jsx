import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLibrary } from "../data/useLibrary";
import { CATEGORIES, MAX_GENERAL, MAX_GENERAL_TITLE, categoryOf, generalCategories } from "../lib/categories";
import { useGeneral } from "../data/useGeneral";
import { collectionTotal, formatPrice } from "../lib/prices";
import FeedbackModal from "../components/FeedbackModal";
import UserLinks from "../components/UserLinks";

/** Início: um cartão por categoria. Cada um abre a estante daquela categoria. */
export default function Home() {
  const { user, isAdmin, logout } = useAuth();
  const { collections, status, load } = useLibrary(user.uid);
  const [showFeedback, setShowFeedback] = useState(false);
  const { generals, create } = useGeneral();
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [createError, setCreateError] = useState("");
  const generalList = generalCategories(); // lê o nome de cada coleção geral (já carregadas)

  const stats = useMemo(() => {
    const by = Object.fromEntries([...CATEGORIES, ...generals].map((c) => [c.id, { count: 0, total: 0 }]));
    for (const c of collections) {
      const s = by[categoryOf(c)];
      if (!s) continue; // item de coleção geral que não existe mais
      s.count++;
      s.total += collectionTotal(c);
    }
    return by;
  }, [collections, generals]);
  const totalSpent = Object.values(stats).reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full">
      <div className="w-full flex flex-col items-center px-4">
        <div className="max-w-5xl w-full">
          <h1 className="text-4xl font-bold text-center mb-2 text-blue-400">MyMangaList</h1>
          <p className="text-center text-lg text-gray-300 mb-4">Total investido: R$ {formatPrice(totalSpent)}</p>
          <UserLinks user={user} isAdmin={isAdmin} onSync={() => load(true)} onFeedback={() => setShowFeedback(true)} onLogout={logout} />
        </div>
      </div>

      <div className="w-full px-4 py-6 flex justify-center">
        {status !== "ready" ? (
          <h2 className="text-xl text-gray-400 py-12">{status === "loading" ? "Carregando..." : "Não foi possível carregar as coleções."}</h2>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 w-full max-w-5xl">
            {[...CATEGORIES, ...generalList].map((c) => (
              <Link
                key={c.id}
                to={`/c/${c.id}`}
                className="bg-gray-800 border border-gray-700 rounded-xl p-5 text-center shadow-lg hover:scale-105 hover:border-blue-500 transition-all duration-300"
              >
                <div className="text-5xl mb-3" aria-hidden="true">{c.icon}</div>
                <h2 className="text-lg font-bold text-gray-100">{c.label}</h2>
                <p className="text-xs text-gray-400 mt-1">{stats[c.id].count === 1 ? "1 item" : `${stats[c.id].count} itens`}</p>
                {stats[c.id].total > 0 && <p className="text-xs text-gray-500 mt-1">R$ {formatPrice(stats[c.id].total)}</p>}
              </Link>
            ))}
            {generals.length < MAX_GENERAL && (
              <button
                onClick={() => setCreating(true)}
                className="border-2 border-dashed border-gray-600 rounded-xl p-5 text-center text-gray-400 hover:text-gray-100 hover:border-blue-500 transition-colors"
              >
                <div className="text-5xl mb-3" aria-hidden="true">＋</div>
                <h2 className="text-lg font-bold">Nova coleção</h2>
                <p className="text-xs mt-1">{generals.length}/{MAX_GENERAL} coleções gerais</p>
              </button>
            )}
          </div>
        )}
      </div>

      {creating && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await create(newTitle);
                setCreating(false);
                setNewTitle("");
                setCreateError("");
              } catch (error) {
                setCreateError(error.message || "Não foi possível criar.");
              }
            }}
            className="bg-gray-800 rounded-xl p-6 w-full max-w-sm border border-gray-700 shadow-2xl space-y-3"
          >
            <h2 className="text-xl font-bold">Nova coleção</h2>
            <p className="text-sm text-gray-400">Uma coleção só sua, com o nome que quiser (ex.: Pôsteres). Os itens podem ser únicos ou ter volumes. Ela não aparece no perfil público.</p>
            <input autoFocus value={newTitle} maxLength={MAX_GENERAL_TITLE} onChange={(e) => setNewTitle(e.target.value)} placeholder="Nome da coleção" aria-label="Nome da coleção" className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100" />
            {createError && <p className="text-sm text-red-400" role="alert">{createError}</p>}
            <div className="flex gap-3">
              <button type="submit" disabled={!newTitle.trim()} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-white font-bold disabled:opacity-40">Criar</button>
              <button type="button" onClick={() => { setCreating(false); setCreateError(""); }} className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600">Cancelar</button>
            </div>
          </form>
        </div>
      )}

      {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}
    </div>
  );
}
