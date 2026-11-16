import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";
import { useI18n } from "../i18n/I18nProvider";
import LanguageSwitcher from "../components/LanguageSwitcher";

export default function Login() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  // 2FA state
  const [needs2FA, setNeeds2FA] = useState(false);
  const [preAuthToken, setPreAuthToken] = useState("");
  const [otp, setOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);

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

      // 2FA required
      if (mode === "login" && data.requires2FA) {
        setPreAuthToken(data.preAuthToken);
        setNeeds2FA(true);
        setOtp("");
        return;
      }

      if (mode === "login" && data.token) {
        // Decodifica JWT per estrarre il ruolo
        let userRole = null;
        try {
          const parts = data.token.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1]));
            userRole = payload.role;
          }
        } catch (e) {
          console.warn("Non riesco a decodificare il token");
        }

        // Blocco accesso per i driver — devono usare l'app driver
        if (userRole === 'Driver') {
          setError("⚠️ I driver devono accedere tramite l'app Driver dedicata.");
          return;
        }

        localStorage.setItem("token", data.token);
        if (userRole) localStorage.setItem("userRole", userRole);
        
        navigate("/");
      } else if (mode === "register") {
        setMode("login");
        setError("✅ Registrazione completata. Ora accedi.");
      }
    } catch (err) {
      setError("Errore di rete");
    }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    setError(""); setOtpLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/2fa/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ preAuthToken, otp: otp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Errore");

      let userRole = null;
      try {
        const parts = data.token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          userRole = payload.role;
        }
      } catch {}

      if (userRole === 'Driver') {
        setNeeds2FA(false);
        setError("⚠️ I driver devono accedere tramite l'app Driver dedicata.");
        return;
      }

      localStorage.setItem("token", data.token);
      if (userRole) localStorage.setItem("userRole", userRole);
      navigate("/");
    } catch (err) {
      setError(err.message);
      setOtp("");
    } finally {
      setOtpLoading(false);
    }
  };

  // 2FA OTP screen
  if (needs2FA) {
    return (
      <div className="relative flex justify-center items-center min-h-screen bg-gray-100 px-3">
        <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
        <form onSubmit={handle2FASubmit} className="bg-white p-8 rounded-xl shadow-md w-80">
          <h2 className="text-xl font-bold mb-1 text-center">🔑 {t("Verifica 2FA")}</h2>
          <p className="text-sm text-slate-500 text-center mb-5">
            {t("Inserisci il codice a 6 cifre dalla tua app authenticator")}
          </p>
          {error && <p className="text-red-500 text-sm mb-3">⚠️ {error}</p>}
          <input
            type="text"
            placeholder="000000"
            maxLength={6}
            className="w-full p-3 mb-4 border rounded-lg text-center font-mono text-2xl tracking-[0.3em] focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
          />
          <button
            type="submit"
            disabled={otp.length < 6 || otpLoading}
            className="w-full bg-black text-white p-2.5 rounded-lg hover:bg-gray-800 disabled:opacity-50 font-medium"
          >
            {otpLoading ? t("Verifica...") : t("Verifica")}
          </button>
          <p className="text-center text-sm mt-4">
            <button type="button" onClick={() => { setNeeds2FA(false); setOtp(""); setError(""); }}
              className="text-blue-600 hover:underline">
              {t("← Torna al login")}
            </button>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="relative flex justify-center items-center min-h-screen bg-gray-100 px-3">
        <div className="absolute right-4 top-4"><LanguageSwitcher /></div>
      <form onSubmit={handleSubmit} className="bg-white p-6 rounded shadow-md w-80">
        <h2 className="text-xl font-bold mb-4 text-center">
          {mode === "login" ? t("Login") : t("Registrazione")}
        </h2>
        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
        {mode === "register" && (
          <>
            <input
              type="text"
              placeholder={t("Nome")}
              className="w-full p-2 mb-3 border rounded"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder={t("Cognome")}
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
          {mode === "login" ? t("Accedi") : t("Registra")}
        </button>
        {mode === "login" && (
          <p className="text-center text-sm mt-3">
            <Link to="/forgot-password" className="text-slate-500 hover:text-blue-600 hover:underline">
              {t("Password dimenticata?")}
            </Link>
          </p>
        )}
        <p className="text-center text-sm mt-4">
          {mode === "login" ? (
            <>
              {t("Nessun account?")}{" "}
              <span className="text-blue-600 cursor-pointer" onClick={() => setMode("register")}>
                {t("Registrati")}
              </span>
            </>
          ) : (
            <>
              {t("Hai già un account?")}{" "}
              <span className="text-blue-600 cursor-pointer" onClick={() => setMode("login")}>
                {t("Accedi")}
              </span>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
