import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { fetchInvite, registerWithInvite } from "../data/invites";
import { TERMS_VERSION } from "../lib/terms";
import { INVITE_PROBLEMS, MIN_PASSWORD, inviteState, validPassword } from "../lib/invites";

const INPUT = "w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100";

const errorMessage = (error) =>
  ({
    "auth/email-already-in-use": "Este e-mail já tem cadastro. Entre pela página de login.",
    "auth/invalid-email": "E-mail inválido.",
    "auth/weak-password": `Use uma senha com pelo menos ${MIN_PASSWORD} caracteres.`,
    "auth/network-request-failed": "Sem conexão. Verifique a internet.",
  })[error.code] ?? error.message ?? "Não foi possível criar a conta.";

/** Cadastro por convite: /#/cadastro/CÓDIGO. Sem convite aberto não há cadastro. */
export default function Signup() {
  const { code } = useParams();
  const { user, loading } = useAuth();
  const [problem, setProblem] = useState(null); // null: verificando; "": convite ok; texto: motivo
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchInvite(code)
      .then((invite) => {
        const state = inviteState(invite && { status: invite.status, expiresAt: invite.expiresAtMs });
        if (!cancelled) setProblem(state === "open" ? "" : INVITE_PROBLEMS[state]);
      })
      .catch(() => !cancelled && setProblem("Não foi possível verificar o convite. Tente de novo."));
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (!loading && user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!accepted) return setError("Para criar a conta, aceite os termos de uso.");
    if (!validPassword(password)) return setError(`A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`);
    setBusy(true);
    try {
      await registerWithInvite(code, email.trim(), password, TERMS_VERSION); // só chega aqui com os termos aceitos
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-md space-y-4">
        <h1 className="text-3xl font-bold text-center text-blue-400">Criar conta</h1>
        {problem === null && <p className="text-gray-400 text-center">Verificando convite...</p>}
        {problem && (
          <>
            <p className="text-red-400 text-center" role="alert">{problem}</p>
            <Link to="/login" className="block text-center text-sm text-gray-400 hover:text-gray-100 underline">Ir para o login</Link>
          </>
        )}
        {problem === "" && (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="email">E-mail</label>
              <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="password">Senha (mínimo {MIN_PASSWORD} caracteres)</label>
              <input id="password" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD} value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT} />
            </div>
            <label className="flex items-start gap-2 text-sm text-gray-300">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1" />
              <span>Li e aceito os <Link to="/termos" target="_blank" className="underline">termos de uso</Link> e a <Link to="/privacidade" target="_blank" className="underline">política de privacidade</Link>.</span>
            </label>
            {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
            <button type="submit" disabled={busy || !accepted} className="w-full px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-md disabled:opacity-50 disabled:cursor-not-allowed">
              {busy ? "Criando..." : "Criar conta"}
            </button>
            <Link to="/login" className="block text-center text-sm text-gray-400 hover:text-gray-100">Já tenho conta</Link>
          </>
        )}
      </form>
    </div>
  );
}
