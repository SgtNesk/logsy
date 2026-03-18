import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import EmployeeFormModal from "../components/EmployeeFormModal";

import { API_URL } from "../utils/api";

const roleConfig = {
  admin: { badge: "badge-info", label: "Admin", icon: "👨‍💼" },
  driver: { badge: "badge-success", label: "Driver", icon: "🚗" },
  warehouse: { badge: "badge-warning", label: "Magazziniere", icon: "📦" },
};

const statusConfig = {
  attivo: { badge: "badge-success", label: "Attivo", icon: "🟢" },
  inattivo: { badge: "badge-error", label: "Inattivo", icon: "🔴" },
};

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState(() => localStorage.getItem('employees_view') || 'grid');
  const [showCreate, setShowCreate] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchEmployees = async () => {
    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (roleFilter) params.append("role", roleFilter);
      if (statusFilter) params.append("status", statusFilter);
      params.append("page", page);
      params.append("limit", "50");

      const response = await fetch(`${API_URL}/api/employees?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Errore fetch dipendenti");
      const data = await response.json();
      setEmployees(data.data || data);
      setTotalPages(data.pages || 1);
      setTotalCount(data.total || (data.data || data).length);
    } catch (err) {
      console.error("❌ Errore:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(fetchEmployees, 300);
    return () => clearTimeout(timer);
  }, [search, roleFilter, statusFilter, page]);

  const handleExportCSV = () => {
    if (employees.length === 0) {
      alert("Nessun dipendente da esportare");
      return;
    }

    const headers = ["Nome", "Email", "Ruolo", "Telefono", "Stato"];
    const rows = employees.map((e) => [
      `${e.name || ""} ${e.surname || ""}`,
      e.email,
      e.role?.name || "N/A",
      e.phone || "N/A",
      e.status || "attivo",
    ]);

    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dipendenti_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
  };

  return (
    <Layout>
      <div className="w-full px-0 sm:px-4 lg:px-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900">👥 Gestione Personale</h1>
          <p className="text-slate-600 mt-2">
            Visualizza e gestisci tutti i dipendenti
          </p>
          <button onClick={() => setShowCreate(true)} className="btn-primary mt-3 inline-flex items-center gap-2">
            ➕ Nuovo Dipendente
          </button>
        </div>

        {showCreate && (
          <EmployeeFormModal
            onClose={() => setShowCreate(false)}
            onSaved={() => { setShowCreate(false); fetchEmployees(); }}
          />
        )}

        {/* Filtri */}
        <div className="card p-6 border border-slate-200 mb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {/* Search */}
            <input
              type="text"
              placeholder="Cerca per nome..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              aria-label="Cerca dipendenti per nome"
            />

            {/* Role filter */}
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              aria-label="Filtra per ruolo"
            >
              <option value="">Tutti i ruoli</option>
              <option value="Admin">Admin</option>
              <option value="Driver">Driver</option>
              <option value="Dispatcher">Dispatcher</option>
            </select>

            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              aria-label="Filtra per stato"
            >
              <option value="">Tutti gli stati</option>
              <option value="attivo">Attivo</option>
              <option value="inattivo">Inattivo</option>
            </select>

            {/* Export */}
            <button
              onClick={handleExportCSV}
              className="btn-primary flex items-center justify-center gap-2"
              aria-label="Esporta lista in CSV"
            >
              📊 Esporta
            </button>

            {/* View toggle */}
            <div className="flex rounded-lg overflow-hidden border border-slate-300">
              <button
                onClick={() => { setViewMode('grid'); localStorage.setItem('employees_view','grid'); }}
                className={`flex-1 px-3 py-2 text-sm font-medium transition ${viewMode === 'grid' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                title="Vista griglia"
              >⊞</button>
              <button
                onClick={() => { setViewMode('list'); localStorage.setItem('employees_view','list'); }}
                className={`flex-1 px-3 py-2 text-sm font-medium transition ${viewMode === 'list' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                title="Vista elenco"
              >☰</button>
            </div>
          </div>
        </div>

        {/* Grid / Lista Dipendenti */}
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-lg text-slate-600">⏳ Caricamento...</div>
          </div>
        ) : employees.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-slate-600 text-lg">Nessun dipendente trovato</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {employees.map((employee) => {
              const roleConfig_ = roleConfig[employee.role?.name?.toLowerCase()] || roleConfig.driver;
              const statusConfig_ = statusConfig[employee.status || "attivo"] || statusConfig.attivo;
              return (
                <Link
                  to={`/employees/${employee.id}`}
                  key={employee.id}
                  className="card p-6 border border-slate-200 hover:shadow-lg transition group cursor-pointer"
                >
                  <div className="flex items-center gap-4 mb-4 pb-4 border-b border-slate-200">
                    <div className="w-12 h-12 bg-gradient-to-br from-slate-400 to-slate-600 rounded-full flex items-center justify-center text-white text-lg font-bold">
                      {employee.name?.[0]?.toUpperCase() || "E"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-bold text-slate-900 truncate group-hover:text-slate-700">
                        {employee.name} {employee.surname || ""}
                      </h3>
                      <p className="text-slate-600 text-sm truncate">{employee.email}</p>
                    </div>
                  </div>
                  <div className="space-y-3 mb-6">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 text-sm">Ruolo</span>
                      <span className={`badge ${roleConfig_.badge}`}>{roleConfig_.icon} {roleConfig_.label}</span>
                    </div>
                    {employee.phone && (
                      <div className="flex justify-between items-center">
                        <span className="text-slate-600 text-sm">Telefono</span>
                        <span className="font-semibold text-slate-900 text-sm">{employee.phone}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center">
                      <span className="text-slate-600 text-sm">Stato</span>
                      <span className={`badge ${statusConfig_.badge}`}>{statusConfig_.icon} {statusConfig_.label}</span>
                    </div>
                    {employee.vehicles && employee.vehicles.length > 0 && (
                      <div>
                        <span className="text-slate-600 text-sm block mb-2">Veicoli</span>
                        <div className="flex flex-wrap gap-2">
                          {employee.vehicles.map((vehicle) => (
                            <span key={vehicle.id} className="badge badge-warning text-xs">
                              🚗 {vehicle.plate}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="pt-4 border-t border-slate-200 flex justify-end">
                    <span className="text-slate-400 group-hover:text-slate-900 transition text-sm font-medium">Dettagli →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          // ─── List view ────────────────────────────────────────────────
          <div className="card border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="p-3 text-left text-slate-600 font-semibold">Nome</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Email</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Ruolo</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Telefono</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Stato</th>
                  <th className="p-3 text-left text-slate-600 font-semibold">Veicoli</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {employees.map((employee) => {
                  const roleConfig_ = roleConfig[employee.role?.name?.toLowerCase()] || roleConfig.driver;
                  const statusConfig_ = statusConfig[employee.status || 'attivo'] || statusConfig.attivo;
                  return (
                    <tr key={employee.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 bg-gradient-to-br from-slate-400 to-slate-600 rounded-full flex items-center justify-center text-white text-xs font-bold">
                            {employee.name?.[0]?.toUpperCase() || 'E'}
                          </div>
                          <span className="font-semibold text-slate-900">{employee.name} {employee.surname || ''}</span>
                        </div>
                      </td>
                      <td className="p-3 text-slate-600 text-sm">{employee.email}</td>
                      <td className="p-3"><span className={`badge ${roleConfig_.badge}`}>{roleConfig_.icon} {roleConfig_.label}</span></td>
                      <td className="p-3 text-slate-600 text-sm">{employee.phone || <span className="text-slate-400">—</span>}</td>
                      <td className="p-3"><span className={`badge ${statusConfig_.badge}`}>{statusConfig_.icon} {statusConfig_.label}</span></td>
                      <td className="p-3">
                        {employee.vehicles?.map(v => (
                          <span key={v.id} className="badge badge-warning text-xs mr-1">🚗 {v.plate}</span>
                        ))}
                      </td>
                      <td className="p-3">
                        <Link to={`/employees/${employee.id}`} className="text-blue-600 hover:text-blue-800 text-sm font-medium">
                          Dettagli →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6 px-2">
            <span className="text-sm text-slate-500">
              Pagina {page} di {totalPages} — {totalCount} dipendenti totali
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Precedente
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Successiva →
              </button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
