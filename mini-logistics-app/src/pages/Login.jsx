import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const url = `${API_URL}/api/auth/${mode}`;

    const payload =
      mode === "login"
        ? { email, password }
        : {
            name,
            surname,
            email,
            password,
          };

    try {
      // Ensure we have a CSRF token
      let csrfToken = getCSRFToken();
      if (!csrfToken) {
        csrfToken = await fetchCSRFToken();
      }

      const headers = {
        "Content-Type": "application/json"
      };

      // Add CSRF token for state-changing operations
      if (csrfToken) {
        headers["X-CSRF-Token"] = csrfToken;
      }

      const res = await fetch(url, {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || data.error || "Errore");
        return;
      }

      if (mode === "login" && data.token) {
        localStorage.setItem("token", data.token);
        
        // Decodifica JWT per estrarre il ruolo
        try {
          const parts = data.token.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1]));
            if (payload.role) {
              localStorage.setItem("userRole", payload.role);
            }
          }
        } catch (e) {
          console.warn("Non riesco a decodificare il token");
        }
        
        navigate("/");
      } else if (mode === "register") {
        setMode("login");
        setError("✅ Registrazione completata. Ora accedi.");
      }
    } catch (err) {
      setError("Errore di rete");
    }
  };

  return (
    <div className="flex justify-center items-center h-screen bg-gray-100">
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded shadow-md w-80">
        <h2 className="text-xl font-bold mb-4 text-center">
          {mode === "login" ? "Login" : "Registrazione"}
        </h2>
        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
        {mode === "register" && (
          <>
            <input
              type="text"
              placeholder="Nome"
              className="w-full p-2 mb-3 border rounded"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Cognome"
              className="w-full p-2 mb-3 border rounded"
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              required
            />
          </>
        )}
        <input
          type="email"
          placeholder="Email"
          className="w-full p-2 mb-3 border rounded"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          type="password"
          placeholder="Password"
          className="w-full p-2 mb-4 border rounded"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button className="w-full bg-black text-white p-2 rounded hover:bg-gray-800">
          {mode === "login" ? "Accedi" : "Registra"}
        </button>
        <p className="text-center text-sm mt-4">
          {mode === "login" ? (
            <>
              Nessun account?{" "}
              <span className="text-blue-600 cursor-pointer" onClick={() => setMode("register")}>
                Registrati
              </span>
            </>
          ) : (
            <>
              Hai già un account?{" "}
              <span className="text-blue-600 cursor-pointer" onClick={() => setMode("login")}>
                Accedi
              </span>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
