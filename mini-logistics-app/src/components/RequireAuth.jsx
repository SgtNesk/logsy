import { Navigate } from "react-router-dom";

// Componente per proteggere rotte per ruoli specifici
export default function RequireAuth({ children, allowedRoles }) {
  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("userRole");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  // Se sono specificati ruoli consentiti, controlla se l'utente ha uno di essi
  if (allowedRoles && !allowedRoles.includes(userRole)) {
    // Reindirizza a home o a una pagina non autorizzata
    return <Navigate to="/" replace />;
  }

  return children;
}
