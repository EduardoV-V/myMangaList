import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { ensureProfile } from "../data/admin";
import { signupState } from "./signupState";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // user: undefined = ainda verificando, null = sem login
  // blocked: "banned" | "no-invite" quando o login foi recusado (a Login mostra o motivo).
  const [state, setState] = useState({ user: undefined, isAdmin: false, blocked: null });

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setState((s) => ({ user: null, isAdmin: false, blocked: s.blocked }));
          return;
        }
        if (signupState.active) {
          // Cadastro em andamento: o documento users/{uid} é criado logo em seguida.
          setState({ user, isAdmin: false, blocked: null });
          return;
        }
        let isAdmin = false;
        try {
          // 1 leitura por login: existe o documento admins/{uid}?
          isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
        } catch (error) {
          console.error("Erro ao verificar administrador:", error);
        }
        let blocked = null;
        try {
          const profile = await ensureProfile(user, isAdmin);
          if (profile.status === "banned") blocked = "banned";
          else if (!profile.exists) blocked = "no-invite";
        } catch (error) {
          console.error("Erro ao verificar a conta:", error);
        }
        if (blocked) {
          await signOut(auth);
          setState({ user: null, isAdmin: false, blocked });
          return;
        }
        setState({ user, isAdmin, blocked: null });
      }),
    []
  );

  const value = { ...state, loading: state.user === undefined, logout: () => signOut(auth) };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
