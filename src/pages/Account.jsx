import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { deleteMyAccount, exportMyData } from "../data/account";

export default function Account() {
  const { user } = useAuth();
  const [message, setMessage] = useState(null);
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const download = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const data = await exportMyData(user);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "meus-dados-mymangalist.json";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error(error);
      setMessage("Não foi possível exportar seus dados.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await deleteMyAccount(user, password);
      // Após excluir, o login é encerrado e o app volta para a tela de entrada.
    } catch (error) {
      console.error(error);
      setMessage(
        error.code === "auth/invalid-credential" || error.code === "auth/wrong-password"
          ? "Senha incorreta."
          : "Não foi possível excluir a conta. Tente novamente."
      );
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 w-full py-8 px-4">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-blue-400">Minha conta</h1>
          <Link to="/" className="text-gray-400 hover:text-gray-100">Home</Link>
        </div>

        <p className="text-gray-300">{user.email}</p>

        <section className="space-y-2">
          <h2 className="font-bold">Baixar meus dados</h2>
          <p className="text-sm text-gray-400">
            Arquivo JSON com seu perfil, suas coleções e as mensagens de feedback que você enviou.
          </p>
          <button onClick={download} disabled={busy}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-md disabled:opacity-50">
            Baixar
          </button>
        </section>

        <section className="space-y-2">
          <h2 className="font-bold">Excluir minha conta</h2>
          <p className="text-sm text-gray-400">
            Apaga sua conta, suas coleções e seus feedbacks. Não dá para desfazer. Baixe seus dados antes, se quiser guardá-los.
          </p>
          {!confirming ? (
            <button onClick={() => setConfirming(true)} className="px-4 py-2 bg-red-700 hover:bg-red-600 text-white font-bold rounded-md">
              Excluir conta
            </button>
          ) : (
            <form onSubmit={remove} className="space-y-3">
              <label className="block text-sm text-gray-300" htmlFor="pw">Digite sua senha para confirmar</label>
              <input id="pw" type="password" autoComplete="current-password" required value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-md text-gray-100" />
              <div className="flex gap-3">
                <button type="submit" disabled={busy}
                  className="px-4 py-2 bg-red-700 hover:bg-red-600 text-white font-bold rounded-md disabled:opacity-50">
                  Excluir definitivamente
                </button>
                <button type="button" onClick={() => { setConfirming(false); setPassword(""); }} className="px-4 py-2 text-gray-400 hover:text-gray-100">
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </section>

        {message && <p className="text-red-400" role="alert">{message}</p>}
      </div>
    </div>
  );
}
