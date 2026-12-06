import { useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { MAX_FEEDBACK_LENGTH, sendFeedback } from "../data/admin";

export default function FeedbackModal({ onClose }) {
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | sent | error

  const submit = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await sendFeedback(user, message);
      setState("sent");
    } catch (error) {
      console.error("Erro ao enviar feedback:", error);
      setState("error");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
      <form onSubmit={submit} className="bg-gray-800 rounded-xl p-6 w-full max-w-md border border-gray-700 shadow-2xl space-y-4">
        <h2 className="text-xl font-bold text-gray-100">Avisar um problema</h2>

        {state === "sent" ? (
          <>
            <p className="text-green-400">Mensagem enviada. Obrigado!</p>
            <button type="button" onClick={onClose} className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-md">
              Fechar
            </button>
          </>
        ) : (
          <>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={MAX_FEEDBACK_LENGTH}
              rows={6}
              required
              placeholder="Descreva o que aconteceu"
              className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100"
            />
            <p className="text-xs text-gray-400">
              {message.length}/{MAX_FEEDBACK_LENGTH}. Seu e-mail é enviado junto para eu poder responder.
            </p>
            {state === "error" && <p className="text-sm text-red-400" role="alert">Não foi possível enviar. Tente novamente.</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-gray-100">
                Cancelar
              </button>
              <button type="submit" disabled={state === "sending" || !message.trim()}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-md disabled:opacity-50 disabled:cursor-not-allowed">
                Enviar
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
