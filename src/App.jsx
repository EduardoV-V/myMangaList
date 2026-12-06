import { lazy, Suspense } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import RequireAuth from "./auth/RequireAuth";
import Footer from "./components/Footer";
import CollectionForm from "./pages/CollectionForm";
import Home from "./pages/Home";
import Login from "./pages/Login";

const Catalog = lazy(() => import("./pages/Catalog"));

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
            <Route path="/add-collection" element={<RequireAuth><CollectionForm /></RequireAuth>} />
            <Route path="/edit-collection/:id" element={<RequireAuth><CollectionForm /></RequireAuth>} />
            <Route path="/catalog" element={<RequireAuth><Catalog /></RequireAuth>} />
          </Routes>
        </Suspense>
        <Footer />
      </HashRouter>
    </AuthProvider>
  );
}
