import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { ensureProfile } from "../data/admin";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // user: undefined = ainda verificando, null = sem login
  const [state, setState] = useState({ user: undefined, isAdmin: false });

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setState({ user: null, isAdmin: false });
          return;
        }
        let isAdmin = false;
        try {
          // 1 leitura por login: existe o documento admins/{uid}?
          isAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
        } catch (error) {
          console.error("Erro ao verificar administrador:", error);
        }
        try {
          await ensureProfile(user);
        } catch (error) {
          console.error("Erro ao criar perfil:", error);
        }
        setState({ user, isAdmin });
      }),
    []
  );

  const value = { ...state, loading: state.user === undefined, logout: () => signOut(auth) };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
