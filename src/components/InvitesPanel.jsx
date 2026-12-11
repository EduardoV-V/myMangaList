import { useCallback, useEffect, useState } from "react";
import { createInvite, deleteInvite, fetchInvites } from "../data/invites";
import { INVITE_DAYS, inviteLink } from "../lib/invites";

const INPUT = "px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100 text-sm";
const STATE_LABEL = { open: "aberto", used: "usado", expired: "expirado" };
const STATE_COLOR = { open: "bg-green-800", used: "bg-gray-600", expired: "bg-yellow-800" };
const formatDate = (ts) => (ts?.toDate ? ts.toDate().toLocaleDateString("pt-BR") : "—");

/** Convites de cadastro: gerar o link, copiar, ver quem usou e revogar. */
export default function InvitesPanel({ adminUid }) {
  const [invites, setInvites] = useState(null);
  const [label, setLabel] = useState("");
  const [days, setDays] = useState(INVITE_DAYS);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    fetchInvites().then(setInvites).catch((error) => {
      console.error("Erro ao carregar convites:", error);
      setFailed(true);
    });
  }, []);
  useEffect(load, [load]);

  const copy = async (code) => {
    const link = inviteLink(code);
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copiado.");
    } catch {
      setMessage(link);
    }
  };

  const create = async () => {
    setBusy(true);
    setMessage("");
    try {
      const code = await createInvite(adminUid, label, days);
      setLabel("");
      await copy(code);
      load();
    } catch (error) {
      console.error("Erro ao criar convite:", error);
      setMessage("Não foi possível criar o convite.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (invite) => {
    if (!window.confirm(invite.state === "open" ? "Revogar este convite? O link deixa de funcionar." : "Apagar este registro de convite?")) return;
    await deleteInvite(invite.id);
    setInvites((prev) => prev.filter((i) => i.id !== invite.id));
  };

  if (failed) return <p className="text-red-400">Não foi possível carregar os convites. Confira as regras do Firestore.</p>;

  return (
    <section className="mb-8">
      <h2 className="text-lg font-bold mb-3">Convites</h2>
      <div className="flex gap-2 flex-wrap mb-2">
        <input className={`${INPUT} grow min-w-40`} value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} placeholder="Para quem é (só você vê)" aria-label="Identificação do convite" />
        <select className={INPUT} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Validade">
          {[1, 3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} dia{d > 1 ? "s" : ""}</option>)}
        </select>
        <button disabled={busy} onClick={create} className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold disabled:opacity-40">
          Gerar convite
        </button>
      </div>
      {message && <p className="text-sm text-green-400 mb-2 break-all">{message}</p>}
      {!invites ? (
        <p className="text-gray-400 text-sm">Carregando...</p>
      ) : invites.length === 0 ? (
        <p className="text-gray-400 text-sm">Nenhum convite ainda. Cada link vale para um único cadastro.</p>
      ) : (
        <ul className="space-y-2">
          {invites.map((i) => (
            <li key={i.id} className="flex items-center gap-3 flex-wrap bg-gray-800 border border-gray-700 rounded-md p-2 text-sm">
              <span className={`px-2 py-1 rounded text-xs ${STATE_COLOR[i.state]}`}>{STATE_LABEL[i.state]}</span>
              <span className="grow min-w-32">
                {i.label || "sem identificação"}{" "}
                <span className="text-xs text-gray-400">
                  · criado em {formatDate(i.createdAt)}
                  {i.state === "used" ? ` · usado por ${i.usedEmail}` : ` · vale até ${i.expiresAt?.toDate ? i.expiresAt.toDate().toLocaleDateString("pt-BR") : "—"}`}
                </span>
              </span>
              {i.state === "open" && <button onClick={() => copy(i.id)} className="underline text-gray-300">Copiar link</button>}
              <button onClick={() => remove(i)} className="underline text-red-400">{i.state === "open" ? "Revogar" : "Apagar"}</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
