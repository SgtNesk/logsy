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

  // ── Parcel archive state ──────────────────────────────────
  const [archivedParcels, setArchivedParcels] = useState([]);
  const [parcelSearch, setParcelSearch] = useState('');
  const [parcelStatus, setParcelStatus] = useState('');
  const [parcelLoading, setParcelLoading] = useState(false);
  const [parcelTotal, setParcelTotal] = useState(0);
  const [parcelPage, setParcelPage] = useState(1);
  const [selectedParcel, setSelectedParcel] = useState(null);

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

  // ── Fetch archived parcels ──────────────────────────────────
  const fetchArchivedParcels = async () => {
    setParcelLoading(true);
    try {
      const params = new URLSearchParams();
      if (parcelSearch) params.append('search', parcelSearch);
      if (parcelStatus) params.append('status', parcelStatus);
      params.append('page', parcelPage);
      params.append('limit', 20);
      const res = await fetch(`${API_URL}/api/archive/parcels?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setArchivedParcels(data.data || []);
      setParcelTotal(data.total || 0);
    } catch {
      setArchivedParcels([]);
    } finally {
      setParcelLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(fetchArchivedParcels, 300);
    return () => clearTimeout(timer);
  }, [parcelSearch, parcelStatus, parcelPage]);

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

        {/* ── Archived Parcels Section ─────────────────────────────── */}
        <div className="mb-10">
          <h2 className="text-2xl font-semibold text-slate-900 mb-4">📦 Archivio Spedizioni</h2>
          <p className="text-slate-600 text-sm mb-4">Spedizioni consegnate da più di 5 giorni — archiviate automaticamente</p>

          <div className="card p-4 border border-slate-200 mb-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Cerca per codice, destinatario, indirizzo..."
                value={parcelSearch}
                onChange={(e) => { setParcelSearch(e.target.value); setParcelPage(1); }}
                className="flex-1 px-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <select
                value={parcelStatus}
                onChange={(e) => { setParcelStatus(e.target.value); setParcelPage(1); }}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="">Tutti gli stati</option>
                <option value="DELIVERED">Consegnati</option>
                <option value="RETURNED">Resi</option>
                <option value="FAILED">Falliti</option>
              </select>
            </div>
          </div>

          {parcelLoading ? (
            <div className="text-center py-8 text-slate-500">⏳ Caricamento...</div>
          ) : archivedParcels.length === 0 ? (
            <div className="text-center py-8 text-slate-400">Nessuna spedizione archiviata</div>
          ) : (
            <>
              <div className="card overflow-x-auto border border-slate-200 mb-3">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Codice</th>
                      <th className="px-4 py-3 text-left font-semibold">Destinatario</th>
                      <th className="px-4 py-3 text-left font-semibold">Indirizzo</th>
                      <th className="px-4 py-3 text-left font-semibold">Stato</th>
                      <th className="px-4 py-3 text-left font-semibold">Consegnato</th>
                      <th className="px-4 py-3 text-left font-semibold">Archiviato</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {archivedParcels.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs">{p.originalCode || p.code}</td>
                        <td className="px-4 py-3 font-medium">{p.recipientName}</td>
                        <td className="px-4 py-3 text-slate-600 text-xs">{p.recipientAddress}, {p.recipientCity}</td>
                        <td className="px-4 py-3">
                          <span className={`badge ${p.originalStatus === 'DELIVERED' ? 'badge-success' : p.originalStatus === 'FAILED' ? 'badge-error' : 'badge-warning'}`}>
                            {p.originalStatus || p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {p.deliveredAt ? new Date(p.deliveredAt).toLocaleDateString('it-IT') : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {p.archivedAt ? new Date(p.archivedAt).toLocaleDateString('it-IT') : new Date(p.createdAt).toLocaleDateString('it-IT')}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setSelectedParcel(selectedParcel?.id === p.id ? null : p)}
                            className="text-blue-600 hover:text-blue-800 text-xs font-medium"
                          >
                            {selectedParcel?.id === p.id ? 'Chiudi' : 'Dettagli'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Totale: {parcelTotal} spedizioni archiviate</span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setParcelPage((p) => Math.max(1, p - 1))}
                    disabled={parcelPage <= 1}
                    className="px-3 py-1 border border-slate-300 rounded-lg disabled:opacity-40"
                  >
                    ← Prec
                  </button>
                  <span className="px-3 py-1">Pag. {parcelPage}</span>
                  <button
                    onClick={() => setParcelPage((p) => p + 1)}
                    disabled={archivedParcels.length < 20}
                    className="px-3 py-1 border border-slate-300 rounded-lg disabled:opacity-40"
                  >
                    Succ →
                  </button>
                </div>
              </div>

              {/* Detail expand */}
              {selectedParcel && (
                <div className="mt-4 card p-6 border border-blue-200 bg-blue-50">
                  <h3 className="font-bold text-slate-900 mb-3">Dettaglio: {selectedParcel.originalCode || selectedParcel.code}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div><span className="text-slate-500">Mittente:</span><br />{selectedParcel.senderName}</div>
                    <div><span className="text-slate-500">Tel. mittente:</span><br />{selectedParcel.senderPhone || '—'}</div>
                    <div><span className="text-slate-500">Destinatario:</span><br />{selectedParcel.recipientName}</div>
                    <div><span className="text-slate-500">Tel. dest.:</span><br />{selectedParcel.recipientPhone || '—'}</div>
                    <div><span className="text-slate-500">Peso:</span><br />{selectedParcel.weight} kg</div>
                    <div><span className="text-slate-500">Corriere:</span><br />{selectedParcel.corriere || '—'}</div>
                    <div><span className="text-slate-500">Descrizione:</span><br />{selectedParcel.description || '—'}</div>
                    <div><span className="text-slate-500">Note:</span><br />{selectedParcel.istruzioniSpeciali || '—'}</div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Documents Section (original) ─────────────────────────── */}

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
