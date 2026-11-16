import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_URL, getCsrf } from '../utils/api';
import { useLocale, LanguageSwitcher } from '../i18n';

export default function Login() {
  const { t } = useLocale();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // 2FA state
  const [needs2FA, setNeeds2FA] = useState(false);
  const [preAuthToken, setPreAuthToken] = useState('');
  const [otp, setOtp] = useState('');

  // Forgot password state
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || 'Login failed');
        return;
      }

      // 2FA required
      if (data.requires2FA) {
        setPreAuthToken(data.preAuthToken);
        setNeeds2FA(true);
        setOtp('');
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('userId', data.user.id);
      localStorage.setItem('userRole', data.user.role?.name || 'driver');
      localStorage.setItem('userName', data.user.name || '');
      localStorage.setItem('userSurname', data.user.surname || '');
      
      navigate('/');
    } catch (err) {
      setError('Network error. Please check connection.');
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const response = await fetch(`${API_URL}/api/auth/2fa/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ preAuthToken, otp: otp.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Codice non valido');

      localStorage.setItem('token', data.token);
      localStorage.setItem('userId', data.user.id);
      localStorage.setItem('userRole', data.user.role?.name || 'driver');
      localStorage.setItem('userName', data.user.name || '');
      localStorage.setItem('userSurname', data.user.surname || '');
      navigate('/');
    } catch (err) {
      setError(err.message);
      setOtp('');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const csrf = await getCsrf();
      const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(csrf && { 'X-CSRF-Token': csrf }) },
        credentials: 'include',
        body: JSON.stringify({ email: forgotEmail.trim() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Errore');
      setForgotSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // 2FA OTP screen
  if (needs2FA) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100 flex items-center justify-center px-4">
      <div className="fixed top-3 right-3 z-50"><LanguageSwitcher /></div>
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="text-center mb-6">
              <div className="text-5xl mb-3">🔑</div>
              <h1 className="text-xl font-bold text-slate-900">{t("Verifica 2FA")}</h1>
              <p className="text-sm text-slate-600 mt-1">{t("Inserisci il codice dalla tua app authenticator")}</p>
            </div>
            <form onSubmit={handle2FASubmit} className="space-y-4">
              {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                maxLength={6}
                placeholder="000000"
                autoFocus
                inputMode="numeric"
                autoComplete="one-time-code"
                className="w-full px-4 py-4 border-2 border-primary rounded-xl text-center font-mono text-3xl tracking-[0.3em] focus:ring-2 focus:ring-primary focus:border-transparent"
                disabled={loading}
              />
              <button type="submit" disabled={otp.length < 6 || loading}
                className="w-full bg-gradient-to-r from-primary to-secondary text-white font-semibold py-3 rounded-lg disabled:opacity-50">
                {loading ? t('Verifica...') : t('Verifica')}
              </button>
            </form>
            <p className="text-center mt-4">
              <button onClick={() => { setNeeds2FA(false); setOtp(''); setError(''); }} className="text-sm text-primary hover:underline">
                {t("← Torna al login")}
              </button>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Forgot password screen
  if (forgotMode) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100 flex items-center justify-center px-4">
      <div className="fixed top-3 right-3 z-50"><LanguageSwitcher /></div>
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="text-center mb-6">
              <div className="text-5xl mb-3">🔐</div>
              <h1 className="text-xl font-bold text-slate-900">{t("Password dimenticata")}</h1>
              <p className="text-sm text-slate-600 mt-1">{t("Inserisci la tua email per ricevere il link di reset")}</p>
            </div>
            {forgotSent ? (
              <div className="text-center">
                <div className="text-4xl mb-3">📧</div>
                <p className="text-green-600 font-semibold mb-2">{t("Email inviata!")}</p>
                <p className="text-sm text-slate-500 mb-4">{t("Se l'email è associata a un account, riceverai un link di reset.")}</p>
                <button onClick={() => { setForgotMode(false); setForgotSent(false); setForgotEmail(''); }} className="text-sm text-primary hover:underline">
                  {t("← Torna al login")}
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>}
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="driver@logsy.it"
                  autoFocus
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  disabled={loading}
                />
                <button type="submit" disabled={loading || !forgotEmail.trim()}
                  className="w-full bg-gradient-to-r from-primary to-secondary text-white font-semibold py-2.5 rounded-lg disabled:opacity-50">
                  {loading ? t('Invio...') : t('Invia link di reset')}
                </button>
              </form>
            )}
            {!forgotSent && (
              <p className="text-center mt-4">
                <button onClick={() => { setForgotMode(false); setError(''); }} className="text-sm text-primary hover:underline">
                  {t("← Torna al login")}
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100 flex items-center justify-center px-4">
      <div className="fixed top-3 right-3 z-50"><LanguageSwitcher /></div>
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <div className="text-center mb-8">
            <div className="text-5xl mb-4">🚗</div>
            <h1 className="text-2xl font-bold text-slate-900">Logsy Driver</h1>
            <p className="text-sm text-slate-600 mt-2">Delivery Mobile App</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="driver@logsy.it"
                disabled={loading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="••••••••"
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-primary to-secondary text-white font-semibold py-2.5 rounded-lg hover:shadow-lg transition disabled:opacity-50"
            >
              {loading ? t('Logging in...') : t('Login')}
            </button>
          </form>

          <p className="text-center mt-3">
            <button onClick={() => { setForgotMode(true); setForgotEmail(email); setError(''); }} className="text-sm text-slate-500 hover:text-primary hover:underline">
              Password dimenticata?
            </button>
          </p>

          <p className="text-center text-xs text-slate-500 mt-4">
            Inserisci le credenziali fornite dall'azienda
          </p>
        </div>
      </div>
    </div>
  );
}
