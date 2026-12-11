import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useLibrary } from "../data/useLibrary";
import { CATEGORIES, categoryOf } from "../lib/categories";
import { collectionTotal, formatPrice } from "../lib/prices";
import FeedbackModal from "../components/FeedbackModal";
import UserLinks from "../components/UserLinks";

/** Início: um cartão por categoria. Cada um abre a estante daquela categoria. */
export default function Home() {
  const { user, isAdmin, logout } = useAuth();
  const { collections, status, load } = useLibrary(user.uid);
  const [showFeedback, setShowFeedback] = useState(false);

  const stats = useMemo(() => {
    const by = Object.fromEntries(CATEGORIES.map((c) => [c.id, { count: 0, total: 0 }]));
    for (const c of collections) {
      const s = by[categoryOf(c)];
      s.count++;
      s.total += collectionTotal(c);
    }
    return by;
  }, [collections]);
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
            {CATEGORIES.map((c) => (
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
          </div>
        )}
      </div>

      {showFeedback && <FeedbackModal onClose={() => setShowFeedback(false)} />}
    </div>
  );
}
