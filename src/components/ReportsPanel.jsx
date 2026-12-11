import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { REPORT_REASONS, banUser, dismissReport, fetchReports, removePublicProfiles } from "../data/moderation";

const formatDate = (ts) => (ts?.toDate ? ts.toDate().toLocaleString("pt-BR") : "—");

/** Denúncias de perfil, agrupadas por perfil denunciado. */
export default function ReportsPanel({ users, onCount, onChanged }) {
  const [reports, setReports] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    fetchReports()
      .then((list) => {
        setReports(list);
        onCount?.(list.length);
      })
      .catch((error) => {
        console.error("Erro ao carregar denúncias:", error);
        setFailed(true);
      });
  }, [onCount]);

  const drop = (predicate) =>
    setReports((prev) => {
      const next = prev.filter((r) => !predicate(r));
      onCount?.(next.length);
      return next;
    });

  const run = async (key, action, done) => {
    setBusy(key);
    try {
      await action();
      done();
    } catch (error) {
      console.error("Erro na moderação:", error);
      alert("Não foi possível concluir. Confira as regras do Firestore.");
    } finally {
      setBusy("");
    }
  };

  if (failed) return <p className="text-red-400">Não foi possível carregar as denúncias.</p>;
  if (!reports) return <p className="text-gray-400">Carregando...</p>;
  if (reports.length === 0) return <p className="text-gray-400">Nenhuma denúncia.</p>;

  const byTarget = Object.entries(reports.reduce((acc, r) => ({ ...acc, [r.targetUid]: [...(acc[r.targetUid] ?? []), r] }), {}));
  return (
    <ul className="space-y-4">
      {byTarget.map(([targetUid, list]) => {
        const target = users.find((u) => u.id === targetUid);
        const username = list[0].username;
        return (
          <li key={targetUid} className="bg-gray-800 border border-gray-700 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap gap-3 items-center">
              <Link to={`/u/${username}`} target="_blank" className="font-bold text-blue-300 underline">@{username}</Link>
              <span className="text-sm text-gray-400">{target?.email ?? "conta não listada"} · {list.length} denúncia(s)</span>
            </div>
            <ul className="text-sm space-y-1">
              {list.map((r) => (
                <li key={r.id} className="text-gray-300">
                  <strong>{REPORT_REASONS[r.reason] ?? r.reason}</strong> · {formatDate(r.createdAt)}
                  {r.note && <span className="text-gray-400"> — {r.note}</span>}
                </li>
              ))}
            </ul>
            <div className="flex gap-4 text-sm flex-wrap">
              <button disabled={!!busy} onClick={() => run(targetUid, () => Promise.all(list.map((r) => dismissReport(r.id))), () => drop((r) => r.targetUid === targetUid))} className="underline text-gray-300">
                Dispensar
              </button>
              <button
                disabled={!!busy}
                onClick={() => window.confirm(`Tirar o perfil @${username} do ar? O usuário pode publicá-lo de novo.`) && run(targetUid, async () => { await removePublicProfiles(targetUid); await Promise.all(list.map((r) => dismissReport(r.id))); }, () => drop((r) => r.targetUid === targetUid))}
                className="underline text-yellow-400"
              >
                Remover perfil
              </button>
              {target && (
                <button
                  disabled={!!busy}
                  onClick={() => {
                    const reason = window.prompt(`Banir ${target.email}? Motivo (opcional):`);
                    if (reason === null) return;
                    run(targetUid, () => banUser(target, reason), () => { drop((r) => r.targetUid === targetUid); onChanged?.(); });
                  }}
                  className="underline text-red-400"
                >
                  Banir usuário
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
