import { HashRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import RequireAuth from "./auth/RequireAuth";
import CollectionForm from "./pages/CollectionForm";
import Home from "./pages/Home";
import Login from "./pages/Login";

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
          <Route path="/add-collection" element={<RequireAuth><CollectionForm /></RequireAuth>} />
          <Route path="/edit-collection/:id" element={<RequireAuth><CollectionForm /></RequireAuth>} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
