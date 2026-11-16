import { useI18n } from '../i18n/I18nProvider';
import { SUPPORTED_LOCALES } from '../i18n/translations';

/** Accessible and persistent language control, independent of user role. */
export default function LanguageSwitcher({ compact = false }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <label className="inline-flex items-center gap-2 text-sm" title={t('Lingua')}>
      <span aria-hidden="true">🌐</span>
      <span className="sr-only">{t('Lingua')}</span>
      <select
        aria-label={t('Lingua')}
        value={locale}
        onChange={(event) => setLocale(event.target.value)}
        className={compact
          ? 'max-w-[100px] rounded-lg border border-slate-600 bg-slate-800 text-white px-2 py-1.5 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400'
          : 'rounded-lg border border-slate-300 bg-white text-slate-900 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600'}
      >
        {Object.entries(SUPPORTED_LOCALES).map(([code, label]) => (
          <option key={code} value={code}>{label}</option>
        ))}
      </select>
    </label>
  );
}
