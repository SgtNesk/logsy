import { useState, useEffect } from "react";
import QRCode from "qrcode.react";
import Layout from "../components/Layout";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

export default function Security() {
  const token = localStorage.getItem("token");
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  // Setup flow
  const [setupData, setSetupData] = useState(null); // { secret, otpauthUrl }
  const [otp, setOtp] = useState("");
  const [setupLoading, setSetupLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Disable flow
  const [disablePassword, setDisablePassword] = useState("");
  const [showDisable, setShowDisable] = useState(false);

  const csrf = async () => { let t = getCSRFToken(); if (!t) t = await fetchCSRFToken(); return t; };

  useEffect(() => {
    fetch2FAStatus();
  }, []);

  const fetch2FAStatus = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/auth/2fa/status`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      const data = await r.json();
      setTwoFAEnabled(data.enabled || false);
    } catch {}
    finally { setLoading(false); }
  };

  const handleSetup = async () => {
    setError(""); setSuccess(""); setSetupLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/auth/2fa/setup`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        credentials: "include",
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Errore setup");
      setSetupData(data);
    } catch (e) { setError(e.message); }
    finally { setSetupLoading(false); }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError(""); setSuccess(""); setSetupLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/auth/2fa/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        credentials: "include",
        body: JSON.stringify({ otp: otp.trim() }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Errore verifica");
      setSuccess(data.message || "2FA attivata!");
      setTwoFAEnabled(true);
      setSetupData(null);
      setOtp("");
    } catch (e) { setError(e.message); setOtp(""); }
    finally { setSetupLoading(false); }
  };

  const handleDisable = async (e) => {
    e.preventDefault();
    setError(""); setSuccess(""); setSetupLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/auth/2fa/disable`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        credentials: "include",
        body: JSON.stringify({ password: disablePassword }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Errore");
      setSuccess(data.message || "2FA disattivata.");
      setTwoFAEnabled(false);
      setShowDisable(false);
      setDisablePassword("");
    } catch (e) { setError(e.message); }
    finally { setSetupLoading(false); }
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-2xl">
        <h1 className="text-2xl font-bold text-slate-900 mb-1">🔒 Sicurezza</h1>
        <p className="text-slate-500 text-sm mb-6">Gestisci la sicurezza del tuo account</p>

        {error && <div className="alert alert-error text-sm py-2 mb-4"><span>⚠️ {error}</span></div>}
        {success && <div className="alert alert-success text-sm py-2 mb-4"><span>✅ {success}</span></div>}

        {/* 2FA Section */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                🔑 Autenticazione a due fattori (2FA)
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Aggiungi un livello extra di sicurezza al tuo account con un'app authenticator (Google Authenticator, Authy, ecc.)
              </p>
            </div>
            {!loading && (
              <span className={`badge ${twoFAEnabled ? "badge-success" : "badge-ghost"} shrink-0`}>
                {twoFAEnabled ? "Attiva" : "Non attiva"}
              </span>
            )}
          </div>

          {loading ? (
            <div className="flex justify-center py-8">
              <span className="loading loading-spinner loading-md" />
            </div>
          ) : twoFAEnabled ? (
            // 2FA è attiva — mostra opzione disattivazione
            <div>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-green-700">
                  ✅ L'autenticazione a due fattori è <strong>attiva</strong>. Il tuo account è protetto con un codice OTP aggiuntivo al login.
                </p>
              </div>

              {showDisable ? (
                <form onSubmit={handleDisable} className="space-y-3">
                  <p className="text-sm text-slate-600">Per disattivare la 2FA, conferma con la tua password:</p>
                  <input
                    type="password"
                    placeholder="La tua password attuale"
                    className="input input-bordered input-sm w-full max-w-xs"
                    value={disablePassword}
                    onChange={e => setDisablePassword(e.target.value)}
                    required
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button type="submit" disabled={setupLoading || !disablePassword} className="btn btn-sm btn-error">
                      {setupLoading ? <span className="loading loading-spinner loading-xs" /> : "Disattiva 2FA"}
                    </button>
                    <button type="button" onClick={() => { setShowDisable(false); setDisablePassword(""); }} className="btn btn-sm btn-ghost">
                      Annulla
                    </button>
                  </div>
                </form>
              ) : (
                <button onClick={() => setShowDisable(true)} className="btn btn-sm btn-outline btn-error">
                  Disattiva 2FA
                </button>
              )}
            </div>
          ) : setupData ? (
            // Step 2: mostra QR + verifica OTP
            <div className="space-y-5">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-700 mb-3">
                  <strong>1.</strong> Scansiona questo QR code con la tua app authenticator:
                </p>
                <div className="flex justify-center bg-white rounded-lg p-4 w-fit mx-auto border">
                  <QRCode value={setupData.otpauthUrl} size={200} />
                </div>
                <details className="mt-3">
                  <summary className="text-xs text-blue-600 cursor-pointer">Non riesci a scansionare? Inserisci manualmente</summary>
                  <code className="block mt-2 text-xs bg-white p-2 rounded border font-mono break-all select-all">
                    {setupData.secret}
                  </code>
                </details>
              </div>

              <form onSubmit={handleVerifyOTP} className="space-y-3">
                <p className="text-sm text-slate-600">
                  <strong>2.</strong> Inserisci il codice a 6 cifre generato dall'app:
                </p>
                <input
                  type="text"
                  placeholder="000000"
                  maxLength={6}
                  className="input input-bordered w-48 text-center font-mono text-xl tracking-[0.3em]"
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, ""))}
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                />
                <div className="flex gap-2">
                  <button type="submit" disabled={otp.length < 6 || setupLoading} className="btn btn-sm btn-primary">
                    {setupLoading ? <span className="loading loading-spinner loading-xs" /> : "Verifica e attiva"}
                  </button>
                  <button type="button" onClick={() => { setSetupData(null); setOtp(""); }} className="btn btn-sm btn-ghost">
                    Annulla
                  </button>
                </div>
              </form>
            </div>
          ) : (
            // Step 1: bottone per iniziare setup
            <div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                <p className="text-sm text-amber-700">
                  ⚠️ La 2FA non è ancora attiva. Ti consigliamo di abilitarla per proteggere il tuo account.
                </p>
              </div>
              <button onClick={handleSetup} disabled={setupLoading} className="btn btn-sm btn-primary">
                {setupLoading ? <span className="loading loading-spinner loading-xs" /> : "🔑 Configura 2FA"}
              </button>
            </div>
          )}
        </div>

        {/* Password change hint */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm mt-4">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">🔐 Password</h2>
          <p className="text-sm text-slate-500 mb-3">
            Per cambiare la password, usa la funzione "Password dimenticata" dalla pagina di login.
         </p>
        </div>
      </div>
    </Layout>
  );
}
