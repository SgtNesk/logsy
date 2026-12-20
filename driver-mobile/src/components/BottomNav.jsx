import { useNavigate, useLocation } from 'react-router-dom';
import { useLocale } from '../i18n';

const TABS = [
  {path:'/route',icon:'↱',label:'Rotta'},
  {path:'/',icon:'☷',label:'Lista'},
  {path:'/scanner',icon:'⛶',label:'Scanner'},
  {path:'/summary',icon:'▥',label:'Riepilogo'},
  {path:'/profile',icon:'◎',label:'Profilo'},
];

export default function BottomNav() {
  const { t } = useLocale();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-200 safe-bottom shadow-[0_-2px_8px_rgba(0,0,0,0.04)]">
      <div className="flex">
        {TABS.map(({ path, icon, label }) => {
          const active = path === '/' ? pathname === '/' : pathname.startsWith(path);
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              aria-current={active ? "page" : undefined}
              className={`flex-1 flex flex-col items-center py-2 gap-0.5 transition-colors relative ${
                active ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <span className={path==='/scanner'?'bg-blue-700 rounded-xl px-4 text-white text-2xl leading-6':'text-xl leading-6'}>{icon}</span>
              <span className={`text-[10px] font-semibold ${active ? 'text-blue-600' : ''}`}>
                {t(label)}
              </span>
              {active && (
                <span className="absolute bottom-0 w-8 h-0.5 bg-blue-600 rounded-t-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
