import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";

const API_URL = import.meta.env.VITE_API_URL || window.__ENV?.VITE_API_URL || "http://localhost:3000";

// Mock data
const deliveriesPerDay = [
  { day: "Lun", consegne: 45, ritardi: 5 },
  { day: "Mar", consegne: 52, ritardi: 3 },
  { day: "Mer", consegne: 48, ritardi: 2 },
  { day: "Gio", consegne: 61, ritardi: 4 },
  { day: "Ven", consegne: 55, ritardi: 3 },
  { day: "Sab", consegne: 32, ritardi: 1 },
];

const driverPerformance = [
  { name: "Marco Rossi", consegne: 125, rating: 4.8 },
  { name: "Luca Bianchi", consegne: 118, rating: 4.6 },
  { name: "Anna Verdi", consegne: 132, rating: 4.9 },
  { name: "Paolo Neri", consegne: 108, rating: 4.4 },
];

const kmPerVehicle = [
  { vehicle: "AB123CD", km: 1240 },
  { vehicle: "EF456GH", km: 1105 },
  { vehicle: "IJ789KL", km: 980 },
  { vehicle: "MN012OP", km: 1340 },
  { vehicle: "QR345ST", km: 875 },
];

const fuelConsumption = [
  { day: "Lun", litri: 285 },
  { day: "Mar", litri: 310 },
  { day: "Mer", litri: 295 },
  { day: "Gio", litri: 350 },
  { day: "Ven", litri: 320 },
  { day: "Sab", litri: 190 },
];

const delayReasons = [
  { name: "Traffico", value: 35, color: "#f59e0b" },
  { name: "Problemi veicolo", value: 15, color: "#ef4444" },
  { name: "Indirizzo non trovato", value: 12, color: "#3b82f6" },
  { name: "Cliente assente", value: 20, color: "#8b5cf6" },
  { name: "Altro", value: 18, color: "#6b7280" },
];

export default function Report() {
  const [dateStart, setDateStart] = useState(
    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [dateEnd, setDateEnd] = useState(
    new Date().toISOString().split("T")[0]
  );

  const handleExportPDF = () => {
    alert("Export PDF: Non implementato in questa demo");
  };

  const handleExportCSV = () => {
    const data = "Gestione Report\nPeriodo: " + dateStart + " - " + dateEnd;
    const blob = new Blob([data], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report_${dateStart}_${dateEnd}.csv`;
    a.click();
  };

  return (
    <Layout>
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">📊 Report Operativi</h1>
          <p className="text-slate-600 mt-2">
            Analisi dettagliata delle performance
          </p>
        </div>

        {/* Filtri */}
        <div className="card p-6 border border-slate-200 mb-8">
          <div className="flex flex-col md:flex-row gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Data inizio
              </label>
              <input
                type="date"
                value={dateStart}
                onChange={(e) => setDateStart(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Data fine
              </label>
              <input
                type="date"
                value={dateEnd}
                onChange={(e) => setDateEnd(e.target.value)}
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <button
              onClick={handleExportPDF}
              className="btn-primary"
            >
              📄 PDF
            </button>
            <button
              onClick={handleExportCSV}
              className="btn-primary"
            >
              📊 CSV
            </button>
          </div>
        </div>

        {/* KPI Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Consegne totali</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">293</p>
            <p className="text-xs text-green-600 mt-2">↑ 8% vs settimana</p>
          </div>
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Km totali</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">6.540</p>
            <p className="text-xs text-slate-500 mt-2">Media 935 km/giorno</p>
          </div>
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Carburante</p>
            <p className="text-3xl font-bold text-slate-900 mt-2">1.750 L</p>
            <p className="text-xs text-slate-500 mt-2">3,74 km/litro</p>
          </div>
          <div className="card p-6 border border-slate-200">
            <p className="text-slate-600 text-sm font-medium">Ritardi</p>
            <p className="text-3xl font-bold text-orange-600 mt-2">18</p>
            <p className="text-xs text-slate-500 mt-2">6,2% dei totali</p>
          </div>
        </div>

        {/* Grafici */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Consegne per giorno */}
          <div className="card p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Consegne per giorno
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={deliveriesPerDay}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="consegne" fill="#4f6c3f" />
                <Bar dataKey="ritardi" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Performance driver */}
          <div className="card p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Performance driver (top 4)
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={driverPerformance} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={120} fontSize={12} />
                <Tooltip />
                <Bar dataKey="consegne" fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Km per veicolo */}
          <div className="card p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Km percorsi per veicolo
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={kmPerVehicle}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="vehicle" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="km" fill="#8b5cf6" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Consumo carburante */}
          <div className="card p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Consumo carburante giornaliero
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={fuelConsumption}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="litri" stroke="#ea580c" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Motivi ritardi */}
          <div className="card p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Motivi dei ritardi
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={delayReasons}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name}: ${value}`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {delayReasons.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Statistiche settimanali */}
          <div className="card p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900 mb-4">
              Trend settimanale
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={deliveriesPerDay}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="day" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="consegne" stroke="#4f6c3f" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Tabella dettagliata driver */}
        <div className="card p-6 border border-slate-200">
          <h3 className="text-lg font-bold text-slate-900 mb-4">
            Performance dettagliata driver
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-4 font-semibold text-slate-900">
                    Driver
                  </th>
                  <th className="text-center py-3 px-4 font-semibold text-slate-900">
                    Consegne
                  </th>
                  <th className="text-center py-3 px-4 font-semibold text-slate-900">
                    Rating
                  </th>
                  <th className="text-center py-3 px-4 font-semibold text-slate-900">
                    Stato
                  </th>
                </tr>
              </thead>
              <tbody>
                {driverPerformance.map((driver) => (
                  <tr key={driver.name} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4">{driver.name}</td>
                    <td className="text-center py-3 px-4">{driver.consegne}</td>
                    <td className="text-center py-3 px-4">
                      <span className="badge badge-success">⭐ {driver.rating}</span>
                    </td>
                    <td className="text-center py-3 px-4">
                      <span className="badge badge-success">🟢 Attivo</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  );
}
