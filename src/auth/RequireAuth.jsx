import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-gray-900 text-gray-400 flex items-center justify-center">Carregando...</div>;
  }
  return user ? children : <Navigate to="/login" replace />;
}
