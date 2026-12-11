import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { REPORT_REASONS, banUser, fetchReports, removePublicProfiles, resolveReport } from "../data/moderation";
import { reportPurgeDate } from "../lib/moderation";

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
        onCount?.(list.filter((r) => r.status === "open").length);
      })
      .catch((error) => {
        console.error("Erro ao carregar denúncias:", error);
        setFailed(true);
      });
  }, [onCount]);

  // Marca como resolvidas (ficam 30 dias só como registro e depois são apagadas).
  const resolve = (targetUid, outcome) =>
    setReports((prev) => {
      const next = prev.map((r) => (r.targetUid === targetUid && r.status === "open" ? { ...r, status: "resolved", outcome, resolvedAtMs: Date.now() } : r));
      onCount?.(next.filter((r) => r.status === "open").length);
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
  const open = reports.filter((r) => r.status === "open");
  const resolved = reports.filter((r) => r.status === "resolved");
  if (reports.length === 0) return <p className="text-gray-400">Nenhuma denúncia.</p>;

  const byTarget = Object.entries(open.reduce((acc, r) => ({ ...acc, [r.targetUid]: [...(acc[r.targetUid] ?? []), r] }), {}));
  return (
    <>
    {byTarget.length === 0 && <p className="text-gray-400 mb-4">Nenhuma denúncia aberta.</p>}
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
              <button disabled={!!busy} onClick={() => run(targetUid, () => Promise.all(list.map((r) => resolveReport(r.id, "dismissed"))), () => resolve(targetUid, "dismissed"))} className="underline text-gray-300">
                Dispensar
              </button>
              <button
                disabled={!!busy}
                onClick={() => window.confirm(`Tirar o perfil @${username} do ar? O usuário pode publicá-lo de novo.`) && run(targetUid, async () => { await removePublicProfiles(targetUid); await Promise.all(list.map((r) => resolveReport(r.id, "profile_removed"))); }, () => resolve(targetUid, "profile_removed"))}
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
                    run(targetUid, () => banUser(target, reason), () => { resolve(targetUid, "banned"); onChanged?.(); });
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
    {resolved.length > 0 && (
      <details className="mt-8 text-sm text-gray-400">
        <summary className="cursor-pointer">Resolvidas ({resolved.length}): apagadas sozinhas 30 dias depois</summary>
        <ul className="mt-2 space-y-1">
          {resolved.map((r) => (
            <li key={r.id}>
              @{r.username} · {REPORT_REASONS[r.reason] ?? r.reason} · {{ dismissed: "dispensada", profile_removed: "perfil removido", banned: "usuário banido" }[r.outcome] ?? "resolvida"}
              {r.resolvedAtMs ? ` · apaga em ${reportPurgeDate(r.resolvedAtMs).toLocaleDateString("pt-BR")}` : ""}
            </li>
          ))}
        </ul>
      </details>
    )}
    </>
  );
}
