import { useState } from "react";
import { useSearchParams, Link, useNavigate } from "react-router-dom";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      return setError("La password deve avere almeno 6 caratteri");
    }
    if (password !== confirm) {
      return setError("Le password non corrispondono");
    }
    if (!token) {
      return setError("Token di reset mancante. Usa il link ricevuto via email.");
    }

    setLoading(true);
    try {
      let csrf = getCSRFToken();
      if (!csrf) csrf = await fetchCSRFToken();

      const res = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(csrf && { "X-CSRF-Token": csrf }) },
        credentials: "include",
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Errore");
      setSuccess(true);
      setTimeout(() => navigate("/login"), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gray-100">
        <div className="bg-white p-8 rounded-xl shadow-md w-full max-w-sm text-center">
          <div className="text-4xl mb-3">⚠️</div>
          <p className="font-semibold mb-2">Link non valido</p>
          <p className="text-sm text-slate-500 mb-4">Il link di reset è mancante o non valido.</p>
          <Link to="/forgot-password" className="text-blue-600 text-sm hover:underline">
            Richiedi un nuovo link →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-center items-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-xl shadow-md w-full max-w-sm">
        <h2 className="text-xl font-bold mb-1 text-center">🔑 Nuova password</h2>
        <p className="text-sm text-slate-500 text-center mb-5">
          Inserisci la tua nuova password
        </p>

        {success ? (
          <div className="text-center">
            <div className="text-4xl mb-3">✅</div>
            <p className="text-green-600 font-semibold mb-2">Password aggiornata!</p>
            <p className="text-sm text-slate-500 mb-4">Verrai reindirizzato al login...</p>
            <Link to="/login" className="text-blue-600 text-sm hover:underline">
              Vai al login →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && <p className="text-red-500 text-sm mb-3">⚠️ {error}</p>}
            <input
              type="password"
              placeholder="Nuova password"
              className="w-full p-2.5 mb-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus
              minLength={6}
            />
            <input
              type="password"
              placeholder="Conferma password"
              className="w-full p-2.5 mb-4 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              minLength={6}
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-black text-white p-2.5 rounded-lg hover:bg-gray-800 disabled:opacity-50 font-medium"
            >
              {loading ? "Aggiornamento..." : "Aggiorna password"}
            </button>
            <p className="text-center text-sm mt-4">
              <Link to="/login" className="text-blue-600 hover:underline">← Torna al login</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
