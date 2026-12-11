import { useCallback, useEffect, useState } from "react";
import { fetchCollections } from "./collections";
import { syncPublicProfile } from "./profiles";

/** Biblioteca inteira do usuário (todas as categorias), com cache local (ver fetchCollections). */
export function useLibrary(uid) {
  const [collections, setCollections] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error

  const load = useCallback(
    async (force = false) => {
      setStatus("loading");
      try {
        const list = await fetchCollections(uid, { force });
        setCollections(list);
        setStatus("ready");
        // Mantém a página pública do perfil em dia (no máximo uma vez por hora; só grava se algo mudou).
        syncPublicProfile(uid, list, { force }).catch((error) => console.error("Erro ao atualizar o perfil público:", error));
      } catch (error) {
        console.error("Erro ao carregar coleções:", error);
        setStatus("error");
      }
    },
    [uid]
  );

  useEffect(() => {
    load();
  }, [load]);

  return { collections, setCollections, status, load };
}
