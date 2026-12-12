import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import RequireAuth from "./auth/RequireAuth";
import Footer from "./components/Footer";
import { GeneralProvider } from "./data/GeneralContext";
import CollectionForm from "./pages/CollectionForm";
import Home from "./pages/Home";
import Account from "./pages/Account";
import Login from "./pages/Login";
import Privacy from "./pages/Privacy";
import Profile from "./pages/Profile";
import ProfileEdit from "./pages/ProfileEdit";
import Signup from "./pages/Signup";
import Terms from "./pages/Terms";
import Shelf from "./pages/Shelf";

const Admin = lazy(() => import("./pages/Admin"));
const Catalog = lazy(() => import("./pages/Catalog"));

export default function App() {
  return (
    <AuthProvider>
      <GeneralProvider>
      <HashRouter>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro/:code" element={<Signup />} />
            <Route path="/privacidade" element={<Privacy />} />
            <Route path="/termos" element={<Terms />} />
            <Route path="/u/:username" element={<Profile />} />
            <Route path="/perfil" element={<RequireAuth><ProfileEdit /></RequireAuth>} />
            <Route path="/conta" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
            <Route path="/c/:category" element={<RequireAuth><Shelf /></RequireAuth>} />
            <Route path="/add-collection" element={<RequireAuth><CollectionForm /></RequireAuth>} />
            <Route path="/edit-collection/:id" element={<RequireAuth><CollectionForm /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth admin><Admin /></RequireAuth>} />
          <Route path="/catalog" element={<Navigate to="/catalog/manga" replace />} />
          <Route path="/catalog/:category" element={<RequireAuth><Catalog /></RequireAuth>} />
          </Routes>
        </Suspense>
        <Footer />
      </HashRouter>
      </GeneralProvider>
    </AuthProvider>
  );
}
