import { useNavigate } from 'react-router-dom';

/**
 * BackHeader — sticky back-header for detail / inner pages in the driver mobile app.
 * Shows a back arrow, title and optional right action.
 *
 * Props:
 *   title       — header text
 *   subtitle    — optional smaller subtitle
 *   onBack      — custom back handler (default: navigate(-1))
 *   rightAction — optional ReactNode for the right slot
 */
export default function BackHeader({ title, subtitle, onBack, rightAction }) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) return onBack();
    navigate(-1);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center gap-3">
      <button
        onClick={handleBack}
        className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 transition-colors text-slate-700"
        aria-label="Indietro"
      >
        ←
      </button>
      <div className="flex-1 min-w-0">
        <p className="font-bold text-slate-900 truncate text-sm">{title}</p>
        {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
      </div>
      {rightAction && <div className="shrink-0">{rightAction}</div>}
    </header>
  );
}
