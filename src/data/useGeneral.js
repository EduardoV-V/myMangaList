import { createContext, useContext } from "react";

export const GeneralContext = createContext({ generals: [], loaded: false });
export const useGeneral = () => useContext(GeneralContext);
