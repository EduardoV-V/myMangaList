import { Link } from "react-router-dom";

/** Linha de links da conta (usada na Home e nas estantes). */
export default function UserLinks({ user, isAdmin, onSync, onFeedback, onLogout }) {
  return (
    <p className="text-center text-xs text-gray-500 mb-4">
      {user.email} ·{" "}
      <button className="hover:text-gray-300 underline" onClick={onSync}>Sincronizar</button> ·{" "}
      <button className="hover:text-gray-300 underline" onClick={onFeedback}>Avisar um problema</button> ·{" "}
      <Link className="hover:text-gray-300 underline" to="/perfil">Meu perfil</Link> ·{" "}
      <Link className="hover:text-gray-300 underline" to="/conta">Minha conta</Link> ·{" "}
      {isAdmin && (
        <>
          <Link className="hover:text-gray-300 underline" to="/admin">Administração</Link> ·{" "}
        </>
      )}
      <button className="hover:text-gray-300 underline" onClick={onLogout}>Sair</button>
    </p>
  );
}
