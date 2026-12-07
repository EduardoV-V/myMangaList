import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function RequireAuth({ children, admin = false }) {
  const { user, isAdmin, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-gray-900 text-gray-400 flex items-center justify-center">Carregando...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (admin && !isAdmin) return <Navigate to="/" replace />;
  return children;
}
