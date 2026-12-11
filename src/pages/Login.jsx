import { useState } from "react";
import { Navigate } from "react-router-dom";
import { sendPasswordResetEmail, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../auth/AuthContext";

const INPUT = "w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100";

const errorMessage = (code) =>
  ({
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/invalid-email": "E-mail inválido.",
    "auth/user-disabled": "Esta conta está desativada.",
    "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
    "auth/network-request-failed": "Sem conexão. Verifique a internet.",
  })[code] ?? "Não foi possível entrar. Tente novamente.";

export default function Login() {
  const { user, loading, blocked } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(null); // { type: "error" | "info", text }
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      setMessage({ type: "error", text: errorMessage(error.code) });
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    if (!email.trim()) {
      setMessage({ type: "error", text: "Digite seu e-mail acima para receber o link." });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      if (error.code === "auth/invalid-email") {
        setMessage({ type: "error", text: errorMessage(error.code) });
        return;
      }
      console.error(error);
    }
    // Mesma resposta exista ou não a conta, para não revelar quem tem cadastro.
    setMessage({ type: "info", text: "Se o e-mail estiver cadastrado, enviamos um link para redefinir a senha." });
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-md space-y-4">
        <h1 className="text-3xl font-bold text-center text-blue-400">MyMangaList</h1>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="email" required value={email}
            onChange={(e) => setEmail(e.target.value)} className={INPUT} />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2" htmlFor="password">Senha</label>
          <input id="password" type="password" autoComplete="current-password" required value={password}
            onChange={(e) => setPassword(e.target.value)} className={INPUT} />
        </div>

        {blocked && !message && (
          <p className="text-sm text-red-400" role="alert">
            {blocked === "banned" ? "Esta conta foi suspensa. Para contestar, fale com o contato indicado na política de privacidade." : "Esta conta não tem acesso. O cadastro só é possível com um convite."}
          </p>
        )}
        {message && (
          <p className={`text-sm ${message.type === "error" ? "text-red-400" : "text-green-400"}`} role="alert">
            {message.text}
          </p>
        )}

        <button type="submit" disabled={busy}
          className="w-full px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-md disabled:opacity-50 disabled:cursor-not-allowed">
          Entrar
        </button>

        <button type="button" onClick={resetPassword}
          className="w-full text-sm text-gray-400 hover:text-gray-100">
          Esqueci a senha
        </button>
      </form>
    </div>
  );
}
