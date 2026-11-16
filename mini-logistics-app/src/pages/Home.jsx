import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";
import { useI18n } from "../i18n/I18nProvider";

const NAV_SECTIONS = [
  {
    icon: "📊", name: "Dashboard", link: "/dashboard",
    desc: "KPI in tempo reale, grafici operativi e stato del magazzino",
    from: "from-blue-500", to: "to-blue-700",
  },
  {
    icon: "🚚", name: "Magazzino", link: "/warehouse",
    desc: "Gestione pacchi, assegnazione rotte e stato delle spedizioni",
    from: "from-emerald-500", to: "to-emerald-700",
  },
  {
    icon: "🚌", name: "Veicoli", link: "/vehicles",
    desc: "Flotta aziendale, rifornimenti, manutenzioni e documenti",
    from: "from-sky-500", to: "to-sky-700",
  },
  {
    icon: "🗺️", name: "Rotte", link: "/routes",
    desc: "Creazione e monitoraggio percorsi di consegna e driver assegnati",
    from: "from-violet-500", to: "to-violet-700",
  },
  {
    icon: "📚", name: "Archivio", link: "/archivio",
    desc: "Storico completo di pacchi e spedizioni consegnate o annullate",
    from: "from-slate-500", to: "to-slate-700",
  },
  {
    icon: "👤", name: "Dipendenti", link: "/employees",
    desc: "Anagrafica personale, contratti e documenti in scadenza",
    from: "from-orange-500", to: "to-orange-700",
  },
  {
    icon: "📈", name: "Report", link: "/report",
    desc: "Statistiche operative, export CSV e analisi prestazioni",
    from: "from-pink-500", to: "to-pink-700",
  },
  {
    icon: "🛡️", name: "Admin Utenti", link: "/admin-utenti",
    desc: "Gestione account, ruoli e permessi di accesso al sistema",
    from: "from-red-500", to: "to-red-700",
  },
];

export default function Home() {
  const { t, formatDate } = useI18n();
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    fetch(`${API_URL}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.ok ? r.json() : null)
      .then(me => { if (me) setUser(me); })
      .catch(() => {});
  }, []);

  const role = user?.role?.name || localStorage.getItem("userRole") || "";

  return (
    <Layout>
      {/* Welcome header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold">
          {t("Benvenuto")}{user ? `, ${user.name?.split(" ")[0] || user.email}` : ""}! 👋
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          {formatDate(new Date(), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          {role && <> · <span className="badge badge-info badge-sm ml-2">{role}</span></>}
        </p>
        <p className="text-slate-400 text-sm mt-2">{t("Seleziona un'area per iniziare.")}</p>
      </div>

      {/* Navigation grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {NAV_SECTIONS.map(s => (
          <Link
            key={s.link}
            to={s.link}
            className={`rounded-2xl bg-gradient-to-br ${s.from} ${s.to} text-white shadow-lg hover:shadow-2xl hover:-translate-y-1 active:translate-y-0 transition-all duration-150`}
          >
            <div className="p-6 flex flex-col gap-3 h-full">
              <span className="text-5xl leading-none">{s.icon}</span>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">{t(s.name)}</h2>
                <p className="text-sm opacity-80 mt-1 leading-snug">{t(s.desc)}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </Layout>
  );
}
