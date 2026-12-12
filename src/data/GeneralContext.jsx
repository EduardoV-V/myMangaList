import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { setGenerals } from "../lib/categories";
import { GeneralContext } from "./useGeneral";
import { createGeneral, deleteGeneral, fetchGenerals, renameGeneral } from "./general";

/** Carrega as coleções gerais do usuário (no máximo 5 documentos) e as expõe às telas. */
export function GeneralProvider({ children }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const [state, setState] = useState({ uid: null, generals: [] });

  useEffect(() => {
    if (!uid) return;
    let cancelled = false;
    fetchGenerals(uid)
      .then((generals) => {
        if (cancelled) return;
        setGenerals(generals);
        setState({ uid, generals });
      })
      .catch((error) => {
        console.error("Erro ao carregar coleções gerais:", error);
        if (!cancelled) setState({ uid, generals: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const apply = useCallback((generals) => {
    setGenerals(generals);
    setState((s) => ({ ...s, generals }));
  }, []);

  const value = useMemo(() => {
    const loaded = !!uid && state.uid === uid;
    const generals = loaded ? state.generals : [];
    return {
      generals,
      loaded,
      create: async (title) => apply([...generals, await createGeneral(uid, generals, title)].sort((a, b) => a.id.localeCompare(b.id))),
      rename: async (id, title) => {
        await renameGeneral(uid, id, title);
        apply(generals.map((g) => (g.id === id ? { ...g, title: title.trim().replace(/\s+/g, " ").slice(0, 40) } : g)));
      },
      remove: async (id) => {
        await deleteGeneral(uid, id);
        apply(generals.filter((g) => g.id !== id));
      },
    };
  }, [uid, state, apply]);

  return <GeneralContext.Provider value={value}>{children}</GeneralContext.Provider>;
}
