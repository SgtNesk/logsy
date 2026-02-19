import { useState } from "react";
import { Link } from "react-router-dom";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      let csrf = getCSRFToken();
      if (!csrf) csrf = await fetchCSRFToken();

      const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(csrf && { "X-CSRF-Token": csrf }) },
        credentials: "include",
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Errore");
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex justify-center items-center min-h-screen bg-gray-100">
      <div className="bg-white p-8 rounded-xl shadow-md w-full max-w-sm">
        <h2 className="text-xl font-bold mb-1 text-center">🔐 Password dimenticata</h2>
        <p className="text-sm text-slate-500 text-center mb-5">
          Inserisci la tua email e riceverai un link per reimpostare la password.
        </p>

        {sent ? (
          <div className="text-center">
            <div className="text-4xl mb-3">📧</div>
            <p className="text-green-600 font-semibold mb-2">Email inviata!</p>
            <p className="text-sm text-slate-500 mb-4">
              Se l'email è associata a un account, riceverai un link di reset valido per 1 ora.
            </p>
            <Link to="/login" className="text-blue-600 text-sm font-medium hover:underline">
              ← Torna al login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && <p className="text-red-500 text-sm mb-3">⚠️ {error}</p>}
            <input
              type="email"
              placeholder="Email"
              className="w-full p-2.5 mb-4 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-black text-white p-2.5 rounded-lg hover:bg-gray-800 disabled:opacity-50 font-medium"
            >
              {loading ? "Invio in corso..." : "Invia link di reset"}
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
