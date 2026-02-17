import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

export default function Archivio() {
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [documents, setDocuments] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchTerm) params.append('search', searchTerm);
      if (typeFilter) params.append('type', typeFilter);
      
      const response = await fetch(`${API_URL}/api/archive/documents?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Errore fetch documenti");
      const data = await response.json();
      setDocuments(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError("Errore nel caricamento documenti");
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch(`${API_URL}/api/archive/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (err) {
      console.error("Errore stats:", err);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDocuments();
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, typeFilter]);

  const getDocIcon = (type) => {
    switch (type) {
      case 'vehicle':
        return '🚗';
      case 'employee':
        return '👤';
      default:
        return '📄';
    }
  };

  const getDocBadgeColor = (type) => {
    switch (type) {
      case 'vehicle':
        return 'badge-info';
      case 'employee':
        return 'badge-success';
      default:
        return 'badge-ghost';
    }
  };

  // Gestione Flotta - Collegamenti rapidi
  const fleetManagementCards = [
    {
      id: "refuels",
      title: "Rifornimenti",
      icon: "⛽",
      description: "Gestisci i rifornimenti della flotta",
      path: "/refuels",
      color: "from-blue-400 to-blue-600",
    },
    {
      id: "maintenance",
      title: "Manutenzioni",
      icon: "🔧",
      description: "Registro manutenzioni e riparazioni",
      path: "/maintenance",
      color: "from-amber-400 to-amber-600",
    },
    {
      id: "fines",
      title: "Multe",
      icon: "🚨",
      description: "Gestisci le multe della flotta",
      path: "/fines",
      color: "from-red-400 to-red-600",
    },
    {
      id: "vehicles",
      title: "Veicoli",
      icon: "🚚",
      description: "Flotta e documentazione veicoli",
      path: "/vehicles",
      color: "from-green-400 to-green-600",
    },
  ];

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">📚 Archivio & Gestione</h1>
          <p className="text-slate-600 mt-2">Documenti, rifornimenti, manutenzioni e gestione flotta</p>
        </div>

        {/* Gestione Flotta - Cards rapide */}
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-slate-900 mb-4">🚚 Gestione Flotta</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {fleetManagementCards.map((card) => (
              <div
                key={card.id}
                onClick={() => navigate(card.path)}
                className={`bg-gradient-to-br ${card.color} rounded-lg shadow-lg p-6 text-white cursor-pointer hover:shadow-xl transition transform hover:scale-105`}
              >
                <div className="text-4xl mb-3">{card.icon}</div>
                <h3 className="text-lg font-bold mb-2">{card.title}</h3>
                <p className="text-sm opacity-90">{card.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <h2 className="text-2xl font-semibold text-slate-900">📄 Documenti</h2>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="card p-4 bg-slate-50 border border-slate-200">
              <div className="text-slate-600 text-sm font-medium">Totale Documenti</div>
              <div className="text-2xl font-bold text-slate-900">{stats.total}</div>
            </div>
            <div className="card p-4 bg-blue-50 border border-blue-200">
              <div className="text-blue-600 text-sm font-medium">Documenti Veicoli</div>
              <div className="text-2xl font-bold text-blue-900">{stats.byType.vehicle || 0}</div>
            </div>
            <div className="card p-4 bg-green-50 border border-green-200">
              <div className="text-green-600 text-sm font-medium">Documenti Dipendenti</div>
              <div className="text-2xl font-bold text-green-900">{stats.byType.employee || 0}</div>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="card p-6 border border-slate-200 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="Ricerca documenti per tipo, veicolo o dipendente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <span className="absolute right-4 top-2.5 text-xl">🔍</span>
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="">Tutti i tipi</option>
              <option value="vehicle">Veicoli</option>
              <option value="employee">Dipendenti</option>
            </select>
          </div>
        </div>

        {/* Documents Table */}
        {loading ? (
          <div className="text-center py-12">Caricamento...</div>
        ) : error ? (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        ) : (
          <div className="card overflow-hidden border border-slate-200">
            <table className="table w-full">
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Categoria</th>
                  <th>Proprietario</th>
                  <th>Scadenza</th>
                  <th>File</th>
                  <th>Caricato</th>
                </tr>
              </thead>
              <tbody>
                {documents.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="text-center py-8 text-slate-500">
                      Nessun documento trovato
                    </td>
                  </tr>
                ) : (
                  documents.map((doc) => (
                    <tr key={doc.id}>
                      <td>
                        <span className={`badge ${getDocBadgeColor(doc.type)}`}>
                          {getDocIcon(doc.type)} {doc.type === 'vehicle' ? 'Veicolo' : 'Dipendente'}
                        </span>
                      </td>
                      <td>
                        <div className="font-medium">{doc.documentType}</div>
                      </td>
                      <td>
                        <div className="font-medium">{doc.relatedTo}</div>
                        <div className="text-sm text-slate-600">{doc.relatedDetail}</div>
                      </td>
                      <td>
                        {doc.expiryDate ? (
                          <div className={
                            new Date(doc.expiryDate) < new Date()
                              ? 'text-red-600 font-semibold'
                              : new Date(doc.expiryDate) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
                              ? 'text-orange-600 font-semibold'
                              : ''
                          }>
                            {new Date(doc.expiryDate).toLocaleDateString('it-IT')}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td>
                        {doc.filePath ? (
                          <a
                            href={`${API_URL}${doc.filePath}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline"
                          >
                            📥 Scarica
                          </a>
                        ) : (
                          <span className="text-slate-400">Non disponibile</span>
                        )}
                      </td>
                      <td className="text-sm text-slate-600">
                        {new Date(doc.uploadedAt).toLocaleDateString('it-IT')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
