import { useNavigate, useLocation } from 'react-router-dom';

const TABS = [
  { path: '/',        icon: '📦', label: 'Consegne' },
  { path: '/map',     icon: '🗺️', label: 'Mappa'    },
  { path: '/route',   icon: '📋', label: 'Rotta'    },
  { path: '/profile', icon: '👤', label: 'Profilo'  },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-surface-3 safe-bottom">
      <div className="flex">
        {TABS.map(({ path, icon, label }) => {
          const active = pathname === path;
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`flex-1 flex flex-col items-center py-2 gap-0.5 transition-colors relative ${
                active ? 'text-primary' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <span className="text-xl leading-none">{icon}</span>
              <span className={`text-[10px] font-semibold ${active ? 'text-primary' : ''}`}>
                {label}
              </span>
              {active && (
                <span className="absolute bottom-0 w-8 h-0.5 bg-primary rounded-t-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
