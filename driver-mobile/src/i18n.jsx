import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const locales = Object.freeze({ it: 'Italiano', de: 'Deutsch', fr: 'Français', en: 'English', es: 'Español' });
const words = {
  en: {
    "Lista":"List","Riepilogo":"Summary",
    'Consegne':'Deliveries','Mappa':'Map','Rotta':'Route','Rifornimento':'Refuel','Profilo':'Profile',
    'Logout':'Sign out','Apri menu':'Open menu','Chiudi menu':'Close menu','Caricamento...':'Loading...',
    'Lingua':'Language','Login':'Sign in','Logging in...':'Signing in...',
    'Password dimenticata?':'Forgot password?','Inserisci le credenziali fornite dall\'azienda':'Enter your company credentials',
    'Verifica 2FA':'Two-factor verification','Inserisci il codice dalla tua app authenticator':'Enter the code from your authenticator app',
    'Verifica...':'Verifying...','Verifica':'Verify','← Torna al login':'← Back to sign in',
    'Password dimenticata':'Forgot password','Inserisci la tua email per ricevere il link di reset':'Enter your email to receive a reset link',
    'Email inviata!':'Email sent!','Se l\'email è associata a un account, riceverai un link di reset.':
      'If your email is associated with an account, you will receive a reset link.',
    'Invio...':'Sending...','Invia link di reset':'Send reset link',
  },
  de: {
    "Lista":"Liste","Riepilogo":"Übersicht",
    'Consegne':'Lieferungen','Mappa':'Karte','Rotta':'Route','Rifornimento':'Tanken','Profilo':'Profil',
    'Logout':'Abmelden','Apri menu':'Menü öffnen','Chiudi menu':'Menü schliessen','Caricamento...':'Laden...',
    'Lingua':'Sprache','Login':'Anmelden','Logging in...':'Anmeldung läuft...',
    'Password dimenticata?':'Passwort vergessen?','Inserisci le credenziali fornite dall\'azienda':'Geben Sie Ihre Firmenzugangsdaten ein',
    'Verifica 2FA':'Zwei-Faktor-Prüfung','Inserisci il codice dalla tua app authenticator':'Geben Sie den Code aus Ihrer Authenticator-App ein',
    'Verifica...':'Prüfung läuft...','Verifica':'Prüfen','← Torna al login':'← Zur Anmeldung',
    'Password dimenticata':'Passwort vergessen','Inserisci la tua email per ricevere il link di reset':'Geben Sie Ihre E-Mail-Adresse für einen Rücksetzlink ein',
    'Email inviata!':'E-Mail gesendet!','Se l\'email è associata a un account, riceverai un link di reset.':
      'Ist die E-Mail-Adresse registriert, erhalten Sie einen Rücksetzlink.',
    'Invio...':'Senden...','Invia link di reset':'Rücksetzlink senden',
  },
  fr: {
    "Lista":"Liste","Riepilogo":"Bilan",
    'Consegne':'Livraisons','Mappa':'Carte','Rotta':'Tournée','Rifornimento':'Carburant','Profilo':'Profil',
    'Logout':'Déconnexion','Apri menu':'Ouvrir le menu','Chiudi menu':'Fermer le menu','Caricamento...':'Chargement...',
    'Lingua':'Langue','Login':'Connexion','Logging in...':'Connexion...',
    'Password dimenticata?':'Mot de passe oublié ?','Inserisci le credenziali fornite dall\'azienda':'Saisissez les identifiants fournis par votre entreprise',
    'Verifica 2FA':'Vérification à deux facteurs','Inserisci il codice dalla tua app authenticator':'Saisissez le code de votre application d’authentification',
    'Verifica...':'Vérification...','Verifica':'Vérifier','← Torna al login':'← Retour à la connexion',
    'Password dimenticata':'Mot de passe oublié','Inserisci la tua email per ricevere il link di reset':'Saisissez votre e-mail pour recevoir un lien de réinitialisation',
    'Email inviata!':'E-mail envoyé !','Se l\'email è associata a un account, riceverai un link di reset.':
      'Si cette adresse correspond à un compte, vous recevrez un lien de réinitialisation.',
    'Invio...':'Envoi...','Invia link di reset':'Envoyer le lien',
  },
  es: {
    "Lista":"Lista","Riepilogo":"Resumen",
    'Consegne':'Entregas','Mappa':'Mapa','Rotta':'Ruta','Rifornimento':'Repostaje','Profilo':'Perfil',
    'Logout':'Cerrar sesión','Apri menu':'Abrir menú','Chiudi menu':'Cerrar menú','Caricamento...':'Cargando...',
    'Lingua':'Idioma','Login':'Iniciar sesión','Logging in...':'Iniciando sesión...',
    'Password dimenticata?':'¿Olvidaste la contraseña?','Inserisci le credenziali fornite dall\'azienda':'Introduce las credenciales de tu empresa',
    'Verifica 2FA':'Verificación en dos pasos','Inserisci il codice dalla tua app authenticator':'Introduce el código de tu autenticador',
    'Verifica...':'Verificando...','Verifica':'Verificar','← Torna al login':'← Volver al inicio de sesión',
    'Password dimenticata':'Contraseña olvidada','Inserisci la tua email per ricevere il link di reset':'Introduce tu correo para recibir un enlace',
    'Email inviata!':'¡Correo enviado!','Se l\'email è associata a un account, riceverai un link di reset.':
      'Si el correo está asociado a una cuenta, recibirás un enlace de restablecimiento.',
    'Invio...':'Enviando...','Invia link di reset':'Enviar enlace',
  },
};
const LocaleContext = createContext(null);
function readLocale() {
  try {
    const saved = localStorage.getItem('logsy.locale');
    if (saved && Object.hasOwn(locales, saved)) return saved;
  } catch { /* storage unavailable */ }
  const preferred = typeof navigator === 'undefined' ? 'it' : navigator.language?.slice(0, 2).toLowerCase();
  return Object.hasOwn(locales, preferred) ? preferred : 'it';
}
export function LocaleProvider({ children }) {
  const [locale, setLocale] = useState(readLocale);
  useEffect(() => {
    document.documentElement.lang = locale;
    try { localStorage.setItem('logsy.locale', locale); } catch { /* storage unavailable */ }
  }, [locale]);
  const value = useMemo(() => ({
    locale,
    setLocale: (next) => { if (Object.hasOwn(locales, next)) setLocale(next); },
    t: (text) => words[locale]?.[text] ?? text,
  }), [locale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}
export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('LocaleProvider is required');
  return ctx;
}
export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLocale();
  return (
    <label className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 px-2 py-1 shadow-sm">
      <span aria-hidden="true">🌐</span>
      <span className="sr-only">{t('Lingua')}</span>
      <select aria-label={t('Lingua')} className="max-w-[110px] bg-transparent text-xs font-semibold text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
        value={locale} onChange={(event) => setLocale(event.target.value)}>
        {Object.entries(locales).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </select>
    </label>
  );
}
