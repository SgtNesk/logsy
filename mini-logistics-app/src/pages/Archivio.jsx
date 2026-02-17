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
      const docList = data.documents ? data.documents : (Array.isArray(data) ? data : []);
      setDocuments(docList);
      setError(null);
    } catch (err) {
      console.error('Errore archivio:', err);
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

  const getDocIcon = (sourceType) => {
    if (sourceType === 'vehicle') return '🚗';
    if (sourceType === 'employee') return '👤';
    return '📄';
  };

  const getDocBadgeColor = (sourceType) => {
    if (sourceType === 'vehicle') return 'badge-info';
    if (sourceType === 'employee') return 'badge-success';
    return 'badge-ghost';
  };

  const fleetManagementCards = [
    { id: "refuels", title: "Rifornimenti", icon: "⛽", description: "Gestisci rifornimenti flotta", path: "/refuels", color: "from-blue-400 to-blue-600" },
    { id: "maintenance", title: "Manutenzioni", icon: "🔧", description: "Registro manutenzioni", path: "/maintenance", color: "from-amber-400 to-amber-600" },
    { id: "fines", title: "Multe", icon: "🚨", description: "Gestisci multe flotta", path: "/fines", color: "from-red-400 to-red-600" },
    { id: "vehicles", title: "Veicoli", icon: "🚚", description: "Flotta e documentazione", path: "/vehicles", color: "from-green-400 to-green-600" },
  ];

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">📚 Archivio & Gestione</h1>
          <p className="text-slate-600 mt-2">Documenti, rifornimenti, manutenzioni e gestione flotta</p>
        </div>

        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-slate-900 mb-4">🚚 Gestione Flotta</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {fleetManagementCards.map((card) => (
              <div key={card.id} onClick={() => navigate(card.path)} className={`bg-gradient-to-br ${card.color} rounded-lg shadow-lg p-6 text-white cursor-pointer hover:shadow-xl transition transform hover:scale-105`}>
                <div className="text-4xl mb-3">{card.icon}</div>
                <h3 className="text-lg font-bold mb-2">{card.title}</h3>
                <p className="text-sm opacity-90">{card.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-6"><h2 className="text-2xl font-semibold text-slate-900">📄 Documenti</h2></div>

        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="card p-4 bg-slate-50 border border-slate-200">
              <div className="text-slate-600 text-sm font-medium">Totale Documenti</div>
              <div className="text-2xl font-bold text-slate-900">{stats.totalDocuments}</div>
            </div>
            <div className="card p-4 bg-blue-50 border border-blue-200">
              <div className="text-blue-600 text-sm font-medium">Documenti Veicoli</div>
              <div className="text-2xl font-bold text-blue-900">{stats.vehicleDocuments || 0}</div>
            </div>
            <div className="card p-4 bg-green-50 border border-green-200">
              <div className="text-green-600 text-sm font-medium">Documenti Dipendenti</div>
              <div className="text-2xl font-bold text-green-900">{stats.employeeDocuments || 0}</div>
            </div>
          </div>
        )}

        <div className="card p-6 border border-slate-200 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <input type="text" placeholder="Ricerca documenti..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900" />
              <span className="absolute right-4 top-2.5 text-xl">🔍</span>
            </div>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900">
              <option value="">Tutti i tipi</option>
              <option value="vehicle">Veicoli</option>
              <option value="employee">Dipendenti</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-slate-600">⏳ Caricamento...</div>
        ) : error ? (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">{error}</div>
        ) : documents.length === 0 ? (
          <div className="text-center py-12 text-slate-500">Nessun documento trovato</div>
        ) : (
          <div className="card overflow-x-auto border border-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b"><tr><th className="px-4 py-3 text-left font-semibold">Tipo</th><th className="px-4 py-3 text-left font-semibold">Categoria</th><th className="px-4 py-3 text-left font-semibold">Proprietário</th><th className="px-4 py-3 text-left font-semibold">File</th><th className="px-4 py-3 text-left font-semibold">Caricato</th></tr></thead>
              <tbody className="divide-y divide-slate-200">
                {documents.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3"><span className={`badge ${getDocBadgeColor(doc.source)}`}>{getDocIcon(doc.source)} {doc.source === 'vehicle' ? 'Veicolo' : 'Dipendente'}</span></td>
                    <td className="px-4 py-3"><div className="font-medium">{doc.type || doc.name}</div></td>
                    <td className="px-4 py-3"><div className="font-medium">{doc.relatedEntity?.label || '-'}</div></td>
                    <td className="px-4 py-3">{doc.fileUrl ? <a href={`${API_URL}${doc.fileUrl}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">📥 Scarica</a> : '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{new Date(doc.date).toLocaleDateString('it-IT')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
