import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import CatalogEditor from "../components/CatalogEditor";
import SuggestionsPanel from "../components/SuggestionsPanel";
import { deleteFeedback, fetchFeedback, fetchUsers, setFeedbackRead } from "../data/admin";

const formatDate = (ts) => (ts?.toDate ? ts.toDate().toLocaleString("pt-BR") : "—");

export default function Admin() {
  const [tab, setTab] = useState("feedback");
  const [users, setUsers] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [status, setStatus] = useState("loading");
  const [pendingSuggestions, setPendingSuggestions] = useState(null);

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const [u, f] = await Promise.all([fetchUsers(), fetchFeedback()]);
      setUsers(u);
      setFeedback(f);
      setStatus("ready");
    } catch (error) {
      console.error("Erro ao carregar administração:", error);
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRead = async (item) => {
    await setFeedbackRead(item.id, !item.read);
    setFeedback((prev) => prev.map((f) => (f.id === item.id ? { ...f, read: !f.read } : f)));
  };

  const remove = async (item) => {
    if (!window.confirm("Excluir esta mensagem?")) return;
    await deleteFeedback(item.id);
    setFeedback((prev) => prev.filter((f) => f.id !== item.id));
  };

  const unread = feedback.filter((f) => !f.read).length;
  const tabClass = (name) =>
    `px-4 py-2 rounded-md font-bold ${tab === name ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-300 hover:bg-gray-700"}`;

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-blue-400">Administração</h1>
          <div className="flex gap-4 items-center">
            <button onClick={load} className="text-gray-400 hover:text-gray-100 underline text-sm">Atualizar</button>
            <Link to="/" className="text-gray-400 hover:text-gray-100">Minha coleção</Link>
          </div>
        </div>

        <div className="flex gap-2 mb-6">
          <button className={tabClass("feedback")} onClick={() => setTab("feedback")}>
            Feedback{unread > 0 ? ` (${unread})` : ""}
          </button>
          <button className={tabClass("suggestions")} onClick={() => setTab("suggestions")}>
            Sugestões{pendingSuggestions > 0 ? ` (${pendingSuggestions})` : ""}
          </button>
          <button className={tabClass("catalog")} onClick={() => setTab("catalog")}>
            Catálogo
          </button>
          <button className={tabClass("users")} onClick={() => setTab("users")}>
            Usuários ({users.length})
          </button>
        </div>

        {status === "loading" && <p className="text-gray-400">Carregando...</p>}
        {status === "error" && <p className="text-red-400">Não foi possível carregar. Confira as regras do Firestore.</p>}

        {tab === "suggestions" && <SuggestionsPanel onCount={setPendingSuggestions} />}
        {tab === "catalog" && <CatalogEditor />}

        {status === "ready" && tab === "feedback" && (
          feedback.length === 0 ? (
            <p className="text-gray-400">Nenhuma mensagem.</p>
          ) : (
            <ul className="space-y-3">
              {feedback.map((f) => (
                <li key={f.id} className={`rounded-lg p-4 border ${f.read ? "bg-gray-800 border-gray-700" : "bg-gray-800 border-blue-500"}`}>
                  <p className="text-xs text-gray-400 mb-2">{f.email} · {formatDate(f.createdAt)}</p>
                  <p className="whitespace-pre-wrap">{f.message}</p>
                  <div className="flex gap-4 mt-3 text-sm">
                    <button onClick={() => toggleRead(f)} className="text-gray-400 hover:text-gray-100 underline">
                      {f.read ? "Marcar como não lida" : "Marcar como lida"}
                    </button>
                    <button onClick={() => remove(f)} className="text-red-400 hover:text-red-300 underline">Excluir</button>
                  </div>
                </li>
              ))}
            </ul>
          )
        )}

        {status === "ready" && tab === "users" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-gray-400">
                <tr><th className="py-2 pr-4">E-mail</th><th className="py-2 pr-4">Criado em</th><th className="py-2">Status</th></tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-gray-800">
                    <td className="py-2 pr-4">{u.email}</td>
                    <td className="py-2 pr-4">{formatDate(u.createdAt)}</td>
                    <td className="py-2">{u.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-gray-500 mt-4">
              Só aparecem quem já entrou depois desta versão. Criar e excluir contas continua pelo console do Firebase.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
