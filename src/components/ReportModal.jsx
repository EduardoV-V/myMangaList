import { useState } from "react";
import { REPORT_REASONS, reportProfile } from "../data/moderation";

const INPUT = "w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100 text-sm";

/** Denúncia de um perfil público: motivo e, se quiser, um comentário. Só o administrador vê. */
export default function ReportModal({ reporterUid, profile, onClose }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // { ok, text }

  const send = async () => {
    setBusy(true);
    try {
      await reportProfile(reporterUid, profile, reason, note);
      setResult({ ok: true, text: "Denúncia enviada. Obrigado: o administrador vai analisar." });
    } catch (error) {
      setResult({ ok: false, text: error.message });
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 rounded-xl p-6 w-full max-w-md border border-gray-700 shadow-2xl space-y-3">
        <h2 className="text-xl font-bold">Denunciar @{profile.username}</h2>
        {result?.ok ? (
          <p className="text-green-400 text-sm">{result.text}</p>
        ) : (
          <>
            <select className={INPUT} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Motivo">
              <option value="">Escolha o motivo</option>
              {Object.entries(REPORT_REASONS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <textarea className={INPUT} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Quer explicar? (opcional)" aria-label="Comentário" />
            <p className="text-xs text-gray-400">A denúncia é vista só pelo administrador e guarda o seu usuário e a data.</p>
            {result && <p className="text-red-400 text-sm">{result.text}</p>}
          </>
        )}
        <div className="flex gap-3">
          {!result?.ok && (
            <button disabled={busy || !reason} onClick={send} className="px-4 py-2 rounded-md bg-red-700 hover:bg-red-600 text-white text-sm font-bold disabled:opacity-40">Enviar denúncia</button>
          )}
          <button onClick={onClose} className="px-4 py-2 rounded-md bg-gray-700 hover:bg-gray-600 text-sm">{result?.ok ? "Fechar" : "Cancelar"}</button>
        </div>
      </div>
    </div>
  );
}
