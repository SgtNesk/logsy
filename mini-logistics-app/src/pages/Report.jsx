import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from "recharts";

import { API_URL, getAuthHeaders } from "../utils/api";

export default function Report() {
  const [dateStart, setDateStart] = useState(
    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [dateEnd, setDateEnd] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [driverFilter, setDriverFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const [summary, setSummary] = useState({ totalDeliveries: 0, totalKm: 0, totalFuel: 0, totalFailed: 0, delayPercentage: '0' });
  const [deliveriesPerDay, setDeliveriesPerDay] = useState([]);
  const [driverPerformance, setDriverPerformance] = useState([]);
  const [kmPerVehicle, setKmPerVehicle] = useState([]);
  const [fuelConsumption, setFuelConsumption] = useState([]);

  // ── Backup state ──────────────────────────────────────────
  const [backups, setBackups] = useState([]);
  const [backupLoading, setBackupLoading] = useState(false);
  const [generating, setGenerating] = useState('');

  const fetchBackups = async () => {
    setBackupLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/reports/backups`, { headers: getAuthHeaders() });
      if (res.ok) setBackups(await res.json());
    } catch { /* ignore */ } finally {
      setBackupLoading(false);
    }
  };

  const generateBackup = async (type) => {
    setGenerating(type);
    try {
      const res = await fetch(`${API_URL}/api/reports/backups/generate`, {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify({ type }),
      });
      if (res.ok) fetchBackups();
    } catch { /* ignore */ } finally {
      setGenerating('');
    }
  };

  const deleteBackup = async (id) => {
    if (!confirm('Eliminare questo backup?')) return;
    try {
      await fetch(`${API_URL}/api/reports/backups/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
        credentials: 'include',
      });
      fetchBackups();
    } catch { /* ignore */ }
  };

  const fetchReportData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      if (!token) return;

      const params = `from=${dateStart}&to=${dateEnd}`;
      const headers = { Authorization: `Bearer ${token}` };

      const [summaryRes, delivRes, driverRes, vehicleRes, fuelRes] = await Promise.all([
        fetch(`${API_URL}/api/reports/summary?${params}`, { headers }),
        fetch(`${API_URL}/api/reports/deliveries-per-day?${params}`, { headers }),
        fetch(`${API_URL}/api/reports/driver-performance?${params}`, { headers }),
        fetch(`${API_URL}/api/reports/vehicle-km?${params}`, { headers }),
        fetch(`${API_URL}/api/reports/fuel-per-day?${params}`, { headers }),
      ]);

      if (summaryRes.ok) setSummary(await summaryRes.json());
      if (delivRes.ok) setDeliveriesPerDay(await delivRes.json());
      if (driverRes.ok) setDriverPerformance(await driverRes.json());
      if (vehicleRes.ok) setKmPerVehicle(await vehicleRes.json());
      if (fuelRes.ok) setFuelConsumption(await fuelRes.json());
    } catch (err) {
      console.error("Report fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
    fetchBackups();
  }, [dateStart, dateEnd]);

  const filteredDrivers = driverFilter
    ? driverPerformance.filter(d => d.name === driverFilter)
    : driverPerformance;

  const handleExportCSV = () => {
    let csv = "Report Operativo\n";
    csv += `Periodo: ${dateStart} - ${dateEnd}\n\n`;
    csv += "Driver,Consegne,Rotte,Completate,Rating\n";
    filteredDrivers.forEach(d => {
      csv += `${d.name},${d.consegne},${d.rotte},${d.completate},${d.rating}\n`;
    });
    csv += "\nVeicolo,Km,Litri\n";
    kmPerVehicle.forEach(v => {
      csv += `${v.vehicle},${v.km},${v.litri}\n`;
    });
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report_${dateStart}_${dateEnd}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">📊 Report Operativi</h1>
          <p className="text-slate-600 mt-2">
            Analisi dettagliata delle performance {loading && <span className="text-blue-500 text-sm ml-2">Caricamento...</span>}
          </p>
        </div>

        {/* Filtri */}
        <div className="card p-6 border border-slate-200 mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Data inizio</label>
              <input type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Data fine</label>
              <input type="date" value={dateEnd} onChange={(e) => setDateEnd(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Driver</label>
              <select value={driverFilter} onChange={(e) => setDriverFilter(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 text-sm">
                <option value="">Tutti</option>
                {driverPerformance.map((d) => (
                  <option key={d.name} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>
            <button onClick={fetchReportData}
              className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition font-medium text-sm">
              🔄 Aggiorna
            </button>
            <button onClick={handleExportCSV}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm">
              📊 CSV
            </button>
          </div>
        </div>

        {/* KPI Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Consegne totali</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">{summary.totalDeliveries}</p>
            <p className="text-xs text-slate-500 mt-2">Nel periodo selezionato</p>
          </div>
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Km totali flotta</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">{summary.totalKm?.toLocaleString()}</p>
            <p className="text-xs text-slate-500 mt-2">Km registrati</p>
          </div>
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Carburante</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">{summary.totalFuel} L</p>
            <p className="text-xs text-slate-500 mt-2">{summary.totalKm && summary.totalFuel > 0 ? (summary.totalKm / summary.totalFuel).toFixed(1) : '0'} km/litro</p>
          </div>
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Ritardi/Falliti</p>
            <p className="text-3xl font-bold text-orange-600 mt-2">{summary.totalFailed}</p>
            <p className="text-xs text-slate-500 mt-2">{summary.delayPercentage}% dei totali</p>
          </div>
        </div>

        {/* Grafici */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="card p-6 border border-slate-200 shadow-sm hover:shadow-md transition">
            <h3 className="text-lg font-bold text-slate-900 mb-4">📦 Consegne per giorno</h3>
            <div className="w-full h-80">
              {deliveriesPerDay.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deliveriesPerDay}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" />
                    <Tooltip contentStyle={{ backgroundColor: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Legend />
                    <Bar dataKey="consegne" fill="#4f6c3f" radius={[4, 4, 0, 0]} name="Consegne" />
                    <Bar dataKey="ritardi" fill="#ef4444" radius={[4, 4, 0, 0]} name="Ritardi" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400">Nessun dato nel periodo</div>
              )}
            </div>
          </div>

          <div className="card p-6 border border-slate-200 shadow-sm hover:shadow-md transition">
            <h3 className="text-lg font-bold text-slate-900 mb-4">👥 Performance driver</h3>
            <div className="w-full h-80">
              {filteredDrivers.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={filteredDrivers} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" stroke="#64748b" />
                    <YAxis dataKey="name" type="category" width={130} fontSize={12} stroke="#64748b" />
                    <Tooltip contentStyle={{ backgroundColor: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Bar dataKey="consegne" fill="#3b82f6" radius={[0, 4, 4, 0]} name="Consegne" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400">Nessun driver nel periodo</div>
              )}
            </div>
          </div>

          <div className="card p-6 border border-slate-200 shadow-sm hover:shadow-md transition">
            <h3 className="text-lg font-bold text-slate-900 mb-4">🚗 Km per veicolo</h3>
            <div className="w-full h-80">
              {kmPerVehicle.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={kmPerVehicle}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="vehicle" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" />
                    <Tooltip contentStyle={{ backgroundColor: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Bar dataKey="km" fill="#8b5cf6" radius={[4, 4, 0, 0]} name="Km" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400">Nessun dato</div>
              )}
            </div>
          </div>

          <div className="card p-6 border border-slate-200 shadow-sm hover:shadow-md transition">
            <h3 className="text-lg font-bold text-slate-900 mb-4">⛽ Consumo carburante giornaliero</h3>
            <div className="w-full h-80">
              {fuelConsumption.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={fuelConsumption}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" />
                    <Tooltip contentStyle={{ backgroundColor: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Line type="monotone" dataKey="litri" stroke="#ea580c" strokeWidth={3} dot={{ fill: "#ea580c", r: 5 }} activeDot={{ r: 7 }} name="Litri" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400">Nessun dato</div>
              )}
            </div>
          </div>

          <div className="card p-6 border border-slate-200 shadow-sm hover:shadow-md transition lg:col-span-2">
            <h3 className="text-lg font-bold text-slate-900 mb-4">📈 Trend consegne nel periodo</h3>
            <div className="w-full h-80">
              {deliveriesPerDay.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={deliveriesPerDay}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" />
                    <Tooltip contentStyle={{ backgroundColor: "#f1f5f9", border: "1px solid #e2e8f0", borderRadius: "6px" }} />
                    <Legend />
                    <Line type="monotone" dataKey="consegne" stroke="#4f6c3f" strokeWidth={3} dot={{ fill: "#4f6c3f", r: 5 }} activeDot={{ r: 7 }} name="Consegne" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-slate-400">Nessun dato</div>
              )}
            </div>
          </div>
        </div>

        {/* Tabella dettagliata driver */}
        <div className="card p-6 border border-slate-200 mb-8">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Performance dettagliata driver</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-4 font-semibold text-slate-900">Driver</th>
                  <th className="text-center py-3 px-4 font-semibold text-slate-900">Consegne</th>
                  <th className="text-center py-3 px-4 font-semibold text-slate-900">Rotte</th>
                  <th className="text-center py-3 px-4 font-semibold text-slate-900">Completate</th>
                  <th className="text-center py-3 px-4 font-semibold text-slate-900">Rating</th>
                </tr>
              </thead>
              <tbody>
                {filteredDrivers.length > 0 ? filteredDrivers.map((driver) => (
                  <tr key={driver.name} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4">{driver.name}</td>
                    <td className="text-center py-3 px-4">{driver.consegne}</td>
                    <td className="text-center py-3 px-4">{driver.rotte}</td>
                    <td className="text-center py-3 px-4">{driver.completate}</td>
                    <td className="text-center py-3 px-4">
                      <span className="badge badge-success">⭐ {driver.rating}</span>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="5" className="text-center py-6 text-slate-400">Nessun dato per il periodo selezionato</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Report Backup Section ─────────────────────────────────── */}
        <div className="card p-6 border border-slate-200">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-slate-900">💾 Backup Report</h3>
            <div className="flex gap-2">
              {['daily', 'weekly', 'monthly'].map((type) => (
                <button
                  key={type}
                  onClick={() => generateBackup(type)}
                  disabled={!!generating}
                  className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-200 disabled:opacity-40"
                >
                  {generating === type ? '⏳' : '➕'} {type === 'daily' ? 'Giornaliero' : type === 'weekly' ? 'Settimanale' : 'Mensile'}
                </button>
              ))}
            </div>
          </div>

          {backupLoading ? (
            <p className="text-sm text-slate-500 py-4 text-center">⏳ Caricamento backup...</p>
          ) : backups.length === 0 ? (
            <p className="text-sm text-slate-400 py-4 text-center">Nessun backup disponibile</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-2 px-3 font-semibold text-slate-600">Tipo</th>
                    <th className="text-left py-2 px-3 font-semibold text-slate-600">Periodo</th>
                    <th className="text-left py-2 px-3 font-semibold text-slate-600">Generato</th>
                    <th className="text-left py-2 px-3 font-semibold text-slate-600">Dati</th>
                    <th className="py-2 px-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map((b) => {
                    const d = b.data || {};
                    return (
                      <tr key={b.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-2 px-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${b.type === 'daily' ? 'bg-blue-100 text-blue-700' : b.type === 'weekly' ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                            {b.type === 'daily' ? '📅 Giorn.' : b.type === 'weekly' ? '📆 Sett.' : '🗓️ Mens.'}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono text-xs">{b.period}</td>
                        <td className="py-2 px-3 text-xs text-slate-600">{new Date(b.generatedAt).toLocaleString('it-IT')}</td>
                        <td className="py-2 px-3 text-xs text-slate-600">
                          📦 {d.parcelsDelivered || 0} cons. | ⛽ {d.fuelLiters || 0}L | 🔧 €{d.maintenanceCost || 0}
                        </td>
                        <td className="py-2 px-3">
                          <button onClick={() => deleteBackup(b.id)} className="text-red-500 hover:text-red-700 text-xs">🗑️</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
