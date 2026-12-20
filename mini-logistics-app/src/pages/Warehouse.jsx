import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode.react";
import Layout from "../components/Layout";
import ParcelModal from "../components/ParcelModal";
import ParcelDetailsModal from "../components/ParcelDetailsModal";
import CSVImportModal from "../components/CSVImportModal";
import { deleteParcel, createParcel, updateParcel } from "../utils/parcel";
import { API_URL, getCSRFToken, fetchCSRFToken } from "../utils/api";

const STATUS_CONFIG = {
  PENDING:    { label: "In attesa",   badge: "badge-warning", row: "hover:bg-yellow-50",  dot: "bg-yellow-400" },
  ASSIGNED:   { label: "Assegnato",   badge: "badge-info",    row: "hover:bg-blue-50",    dot: "bg-blue-500"   },
  PICKED_UP:  { label: "Ritirato",    badge: "badge-info",    row: "hover:bg-cyan-50",    dot: "bg-cyan-500"   },
  IN_TRANSIT: { label: "In transito", badge: "badge-primary", row: "hover:bg-indigo-50",  dot: "bg-indigo-500" },
  DELIVERED:  { label: "Consegnato",  badge: "badge-success", row: "hover:bg-green-50",   dot: "bg-green-500"  },
  FAILED:     { label: "Fallito",     badge: "badge-error",   row: "hover:bg-red-50",     dot: "bg-red-500"    },
  RETURNED:   { label: "Reso",       badge: "badge-ghost",   row: "hover:bg-gray-50",    dot: "bg-gray-400"   },
};
const STATUS_ORDER = ["PENDING","ASSIGNED","PICKED_UP","IN_TRANSIT","DELIVERED","FAILED","RETURNED"];

export default function Warehouse() {
  const [parcels, setParcels]   = useState([]);
  const [drivers, setDrivers]   = useState([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [success, setSuccess]   = useState("");
  const [total, setTotal]       = useState(0);
  const [counts, setCounts]     = useState({});
  const [page, setPage]         = useState(1);

  const [selectedIds, setSelectedIds] = useState([]);
  const lastIdx = useRef(null);

  const [search, setSearch]             = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortField, setSortField]       = useState("createdAt");
  const [sortDir, setSortDir]           = useState("desc");
  const [viewMode, setViewMode]         = useState("table");

  const LIMIT = 50;

  const [editingStatusId, setEditingStatusId] = useState(null);
  const [newStatus, setNewStatus]             = useState("");

  const [creatingParcel, setCreatingParcel]   = useState(false);
  const [editingParcel, setEditingParcel]     = useState(null);
  const [viewingParcel, setViewingParcel]     = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [showCreateRoute, setShowCreateRoute] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showQRParcel, setShowQRParcel]       = useState(null);
  const [pendingRouteId, setPendingRouteId]   = useState(null);

  const [routeName, setRouteName]           = useState("");
  const [routeOrigin, setRouteOrigin]       = useState("");
  const [routeDest, setRouteDest]           = useState("");
  const [driverInCreate, setDriverInCreate] = useState("");
  const [selectedDriver, setSelectedDriver] = useState("");

  const [optimizing, setOptimizing]     = useState(false);
  const [optimizeResult, setOptimizeResult] = useState(null);

  const [autoAssigning, setAutoAssigning] = useState(false);
  const [autoResult, setAutoResult]       = useState(null);
  const [bulkStatusDropdown, setBulkStatusDropdown] = useState(false);
  const [bulkLoading, setBulkLoading]     = useState(false);

  const qrRef   = useRef();
  const token   = localStorage.getItem("token");
  const isAdmin = (localStorage.getItem("userRole") || "").toLowerCase() === "admin";
  const portalTarget = document.getElementById("modals") || document.body;

  const fetchParcels = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: String(LIMIT),
        sortField,
        sortDir,
      });
      if (search.trim()) params.append("q", search.trim());
      if (statusFilter) params.append("status", statusFilter);
      const res  = await fetch(`${API_URL}/api/parcels?${params.toString()}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error);
      setParcels(Array.isArray(data.data) ? data.data : []);
      setTotal(data.total || 0);
      setCounts(data.counts || {});
    } catch { setError("Errore nel recupero pacchi."); }
    finally { setLoading(false); }
  };

  const fetchDrivers = async () => {
    try {
      const res  = await fetch(`${API_URL}/api/users/drivers`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok) setDrivers(Array.isArray(data) ? data : []);
    } catch {}
  };

  useEffect(() => { fetchParcels(); fetchDrivers(); }, []);

  useEffect(() => {
    const t = setTimeout(() => { fetchParcels(); }, 300);
    return () => clearTimeout(t);
  }, [search, statusFilter, sortField, sortDir, page]);

  useEffect(() => { setPage(1); }, [search, statusFilter]);

  const filtered = parcels;

  const handleRowClick = (id, idx, e) => {
    if (e.shiftKey && lastIdx.current !== null) {
      const lo = Math.min(lastIdx.current, idx), hi = Math.max(lastIdx.current, idx);
      const range = filtered.slice(lo, hi + 1).map(p => p.id);
      setSelectedIds(prev => Array.from(new Set([...prev, ...range])));
    } else {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
      lastIdx.current = idx;
    }
  };

  const selectAll = () => {
    if (selectedIds.length === filtered.length) { setSelectedIds([]); lastIdx.current = null; }
    else { setSelectedIds(filtered.map(p => p.id)); lastIdx.current = null; }
  };

  const csrf = async () => { let t = getCSRFToken(); if (!t) t = await fetchCSRFToken(); return t; };
  const flash = (msg) => { setSuccess(msg); setTimeout(() => setSuccess(""), 3500); };

  const handleChangeStatus = async (parcelId, status) => {
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/parcels/${parcelId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        body: JSON.stringify({ status }),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      flash("Stato aggiornato ✓");
      await fetchParcels();
      setEditingStatusId(null); setNewStatus("");
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleDeleteParcel = async (id) => {
    if (!window.confirm("Eliminare questo pacco?")) return;
    try { await deleteParcel(id); flash("Pacco eliminato ✓"); await fetchParcels(); }
    catch (e) { setError(e.message || "Errore eliminazione."); }
  };

  const handleCreateRoute = async () => {
    if (!routeName.trim()) return setError("Inserisci un nome per la rotta");
    if (!selectedIds.length) return setError("Seleziona almeno un pacco");
    setLoading(true);
    try {
      const parcelIds = optimizeResult ? optimizeResult.order.map(i => i.id) : selectedIds;
      const r = await fetch(`${API_URL}/api/routes/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        body: JSON.stringify({ parcelIds, name: routeName.trim(), origin: routeOrigin.trim()||undefined, destination: routeDest.trim()||undefined, driverId: driverInCreate||undefined }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setPendingRouteId(data.id);
      setShowCreateRoute(false);
      if (!driverInCreate) setShowAssignModal(true);
      flash(driverInCreate ? "Rotta creata e driver assegnato!" : "Rotta creata!");
      setRouteName(""); setRouteOrigin(""); setRouteDest(""); setDriverInCreate("");
      setSelectedIds([]); lastIdx.current = null; setOptimizeResult(null);
      await fetchParcels();
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleAssignDriver = async () => {
    if (!selectedDriver || !pendingRouteId) return setError("Seleziona un driver");
    setLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/routes/${pendingRouteId}/assign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        body: JSON.stringify({ driverId: parseInt(selectedDriver) }),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      flash("Driver assegnato ✓");
      setShowAssignModal(false); setSelectedDriver(""); setPendingRouteId(null);
      await fetchParcels();
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  };

  const handleAutoAssign = async () => {
    setAutoAssigning(true); setAutoResult(null);
    try {
      const r = await fetch(`${API_URL}/api/parcels/auto-assign`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "X-CSRF-Token": await csrf() },
      });
      const d = await r.json(); setAutoResult(d);
      if (d.assigned > 0) { flash(`${d.assigned} pacco/chi auto-assegnati`); await fetchParcels(); }
    } catch { setError("Errore auto-assegnazione"); }
    finally { setAutoAssigning(false); }
  };

  const handleOptimize = async () => {
    if (selectedIds.length < 2) return setError("Seleziona almeno 2 pacchi per ottimizzare");
    setOptimizing(true); setOptimizeResult(null);
    try {
      const r = await fetch(`${API_URL}/api/routes/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        body: JSON.stringify({ parcelIds: selectedIds }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Errore ottimizzazione");
      setOptimizeResult(data);
    } catch (e) { setError(e.message); }
    finally { setOptimizing(false); }
  };

  // ── Bulk actions ────────────────────
  const handleBulkStatus = async (status) => {
    if (!selectedIds.length) return;
    setBulkLoading(true); setBulkStatusDropdown(false);
    try {
      const r = await fetch(`${API_URL}/api/parcels/bulk-status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        body: JSON.stringify({ parcelIds: selectedIds, status }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Errore aggiornamento");
      flash(`${data.updated || selectedIds.length} pacchi → ${STATUS_CONFIG[status]?.label || status} ✓`);
      setSelectedIds([]); lastIdx.current = null;
      await fetchParcels();
    } catch (e) { setError(e.message); }
    finally { setBulkLoading(false); }
  };

  const handleBulkDisassign = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`Disassegnare ${selectedIds.length} pacco/chi dalla rotta?`)) return;
    setBulkLoading(true);
    try {
      const r = await fetch(`${API_URL}/api/parcels/bulk-disassign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-CSRF-Token": await csrf() },
        body: JSON.stringify({ parcelIds: selectedIds }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Errore disassegnazione");
      flash(`${data.updated || selectedIds.length} pacchi disassegnati ✓`);
      setSelectedIds([]); lastIdx.current = null;
      await fetchParcels();
    } catch (e) { setError(e.message); }
    finally { setBulkLoading(false); }
  };

  const handleSort = (f) => {
    if (sortField === f) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(f); setSortDir("asc"); }
    setPage(1);
  };

  const Th = ({ field, children }) => (
    <th
      className={`px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide cursor-pointer select-none whitespace-nowrap ${sortField === field ? "text-blue-600" : "text-slate-500 hover:text-slate-800"}`}
      onClick={() => handleSort(field)}
    >
      {children}
      <span className="ml-1 opacity-40 text-[10px]">{sortField === field ? (sortDir === "asc" ? "▲" : "▼") : "⇅"}</span>
    </th>
  );

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-full">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">📦 Magazzino</h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {total} pacchi totali
              {selectedIds.length > 0 && <span className="ml-2 text-blue-600 font-medium">· {selectedIds.length} selezionati</span>}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {isAdmin && <button onClick={() => setCreatingParcel(true)} className="btn btn-primary btn-sm">+ Nuovo pacco</button>}
            <button onClick={() => setImportModalOpen(true)} className="btn btn-outline btn-sm">📥 CSV</button>
            <button title="Cambia vista" onClick={() => setViewMode(v => v === "table" ? "cards" : "table")} className={`btn btn-sm ${viewMode === "cards" ? "btn-neutral" : "btn-outline"}`}>
              {viewMode === "table" ? "⊞" : "☰"}
            </button>
          </div>
        </div>

        {/* Status pills */}
        <div className="flex flex-wrap gap-2 mb-4">
          <button onClick={() => setStatusFilter("")} className={`badge badge-lg cursor-pointer gap-1 ${!statusFilter ? "badge-neutral text-white" : "badge-outline"}`}>
            Tutti <span className="font-bold">{total}</span>
          </button>
          {STATUS_ORDER.map(s => {
            const cnt = counts[s] || 0;
            const cfg = STATUS_CONFIG[s];
            if (!cnt && statusFilter !== s) return null;
            return (
              <button key={s} onClick={() => setStatusFilter(p => p === s ? "" : s)}
                className={`badge badge-lg cursor-pointer gap-1 ${statusFilter === s ? "badge-neutral text-white" : cfg.badge}`}>
                <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                {cfg.label} <span className="font-bold">{cnt}</span>
              </button>
            );
          })}
        </div>

        {/* Alerts */}
        {error   && <div className="alert alert-error   text-sm py-2 mb-3 flex justify-between"><span>⚠️ {error}</span>  <button onClick={() => setError("")}  className="btn btn-xs btn-ghost">✕</button></div>}
        {success && <div className="alert alert-success text-sm py-2 mb-3 flex justify-between"><span>✅ {success}</span> <button onClick={() => setSuccess("")} className="btn btn-xs btn-ghost">✕</button></div>}

        {/* Search */}
        <div className="flex gap-2 mb-3">
          <input type="text" placeholder="Cerca codice, destinatario, città, tracking…" className="input input-bordered input-sm flex-1" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
          {search && <button className="btn btn-sm btn-ghost" onClick={() => { setSearch(""); setPage(1); }}>✕</button>}
        </div>

        {/* TABLE */}
        {viewMode === "table" && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="table table-sm w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="w-8 px-3 py-2">
                    <input type="checkbox" className="checkbox checkbox-xs" checked={filtered.length > 0 && selectedIds.length === filtered.length} onChange={selectAll} />
                  </th>
                  <Th field="code">Codice</Th>
                  <Th field="recipientName">Destinatario</Th>
                  <Th field="recipientCity">Città / CAP</Th>
                  <Th field="status">Stato</Th>
                  <Th field="weight">Peso</Th>
                  <Th field="corriere">Corriere</Th>
                  <Th field="createdAt">Data</Th>
                  <th className="px-3 py-2 text-xs text-slate-500">Rotta</th>
                  <th className="px-3 py-2 text-xs text-slate-500 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr><td colSpan={10} className="text-center py-14 text-slate-400">
                    <div className="text-4xl mb-2">📭</div>
                    {search || statusFilter ? "Nessun risultato per i filtri applicati" : "Nessun pacco nel magazzino"}
                  </td></tr>
                )}
                {filtered.map((p, idx) => {
                  const cfg = STATUS_CONFIG[p.status] || { label: p.status, badge: "badge-ghost", row: "hover:bg-slate-50", dot: "bg-slate-400" };
                  const sel = selectedIds.includes(p.id);
                  return (
                    <tr key={p.id}
                      className={`border-b border-slate-100 cursor-pointer select-none transition ${cfg.row} ${sel ? "bg-blue-50" : ""}`}
                      onClick={e => { if (!["BUTTON","SELECT","INPUT"].includes(e.target.tagName)) handleRowClick(p.id, idx, e); }}>
                      <td className="px-3 py-2">
                        <input type="checkbox" className="checkbox checkbox-xs" checked={sel} onChange={e => handleRowClick(p.id, idx, e.nativeEvent)} onClick={e => e.stopPropagation()} />
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-mono text-xs font-bold text-slate-800">{p.code}</div>
                        {p.numeroTracking && <div className="font-mono text-[10px] text-slate-400">{p.numeroTracking}</div>}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-sm">{p.recipientName || "—"}</div>
                        {p.recipientPhone && <div className="text-xs text-slate-400">{p.recipientPhone}</div>}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-600">
                        <div>{p.recipientCity}{p.recipientProvince ? ` (${p.recipientProvince})` : ""}</div>
                        {p.recipientZip && <div className="text-slate-400">{p.recipientZip}</div>}
                      </td>
                      <td className="px-3 py-2">
                        {editingStatusId === p.id ? (
                          <div className="flex gap-1 items-center">
                            <select className="select select-xs select-bordered" value={newStatus} onChange={e => setNewStatus(e.target.value)}>
                              <option value="">—</option>
                              {STATUS_ORDER.filter(s => s !== 'PENDING').map(s => <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>)}
                            </select>
                            <button disabled={!newStatus || newStatus === p.status || loading} onClick={() => handleChangeStatus(p.id, newStatus)} className="btn btn-xs btn-success">✓</button>
                            <button onClick={() => { setEditingStatusId(null); setNewStatus(""); }} className="btn btn-xs btn-ghost">✕</button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span className={`badge badge-sm ${cfg.badge}`}>{cfg.label}</span>
                            {isAdmin && p.waybillId && !['DELIVERED','RETURNED','ARCHIVED'].includes(p.status) && <button onClick={() => { setEditingStatusId(p.id); setNewStatus(p.status); }} className="btn btn-xs btn-ghost opacity-30 hover:opacity-100" title="Cambia stato">✏️</button>}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2 text-xs font-mono text-slate-600">
                        {p.weight ? `${p.weight} ${p.unitaPeso || "kg"}` : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {p.corriere ? <span className="badge badge-outline badge-xs">{p.corriere}</span> : <span className="text-slate-300 text-xs">—</span>}
                      </td>
                      <td className="px-3 py-2 text-xs text-slate-400 whitespace-nowrap">
                        {p.createdAt ? new Date(p.createdAt).toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—"}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {p.assignedToRoute ? <span title="In rotta">🟢</span> : <span title="Non assegnato" className="opacity-20">⚪</span>}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex gap-0.5 justify-end">
                          <button title="QR / Etichetta" onClick={() => setShowQRParcel(p)} className="btn btn-xs btn-ghost">📲</button>
                          <button title="Dettagli" onClick={async () => {
                            try { const r = await fetch(`${API_URL}/api/parcels/${p.id}`, { headers: { Authorization: `Bearer ${token}` } }); setViewingParcel(r.ok ? await r.json() : p); }
                            catch { setViewingParcel(p); }
                          }} className="btn btn-xs btn-ghost">📄</button>
                          {isAdmin && <>
                            <button title="Modifica" onClick={() => setEditingParcel(p)} className="btn btn-xs btn-ghost">✏️</button>
                            {p.status === 'PENDING' && !p.waybillId && !p.deliveredAt && <button title="Elimina" onClick={() => handleDeleteParcel(p.id)} className="btn btn-xs btn-ghost text-red-400 hover:text-red-600">🗑️</button>}
                          </>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* CARDS */}
        {viewMode === "cards" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filtered.length === 0 && <div className="col-span-full text-center py-14 text-slate-400"><div className="text-4xl mb-2">📭</div>Nessun pacco trovato</div>}
            {filtered.map(p => {
              const cfg = STATUS_CONFIG[p.status] || { label: p.status, badge: "badge-ghost", dot: "bg-slate-400" };
              const sel = selectedIds.includes(p.id);
              return (
                <div key={p.id} onClick={() => setSelectedIds(prev => prev.includes(p.id) ? prev.filter(x => x !== p.id) : [...prev, p.id])}
                  className={`rounded-xl border-2 p-4 cursor-pointer transition ${sel ? "border-blue-500 bg-blue-50" : "border-slate-200 bg-white hover:border-slate-300"}`}>
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-slate-800">{p.code}</div>
                      {p.numeroTracking && <div className="font-mono text-[10px] text-slate-400">{p.numeroTracking}</div>}
                    </div>
                    <span className={`badge badge-sm ${cfg.badge}`}>{cfg.label}</span>
                  </div>
                  <div className="font-semibold text-sm mb-1">{p.recipientName || "—"}</div>
                  <div className="text-xs text-slate-500">{p.recipientAddress}</div>
                  <div className="text-xs text-slate-400">{p.recipientCity} {p.recipientZip}</div>
                  {p.weight && <div className="text-xs text-slate-400 mt-1">⚖️ {p.weight} {p.unitaPeso || "kg"}</div>}
                  {p.corriere && <div className="mt-1"><span className="badge badge-outline badge-xs">{p.corriere}</span></div>}
                  <div className="flex gap-1 mt-3 justify-end">
                    <button onClick={e => { e.stopPropagation(); setShowQRParcel(p); }} className="btn btn-xs btn-ghost">📲</button>
                    <button onClick={e => { e.stopPropagation(); setViewingParcel(p); }} className="btn btn-xs btn-ghost">📄</button>
                    {isAdmin && <button onClick={e => { e.stopPropagation(); setEditingParcel(p); }} className="btn btn-xs btn-ghost">✏️</button>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {total > LIMIT && (
          <div className="flex items-center justify-center gap-2 mt-4">
            <button className="btn btn-sm btn-outline" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>←</button>
            <span className="btn btn-sm btn-disabled">Pag. {page} / {Math.max(1, Math.ceil(total / LIMIT))}</span>
            <button className="btn btn-sm btn-outline" disabled={page >= Math.ceil(total / LIMIT)} onClick={() => setPage(p => p + 1)}>→</button>
          </div>
        )}

        {/* Toolbar */}
        <div className="mt-4 flex flex-wrap items-center gap-2 p-3 bg-white border border-slate-200 rounded-xl shadow-sm">
          <span className="text-xs text-slate-400 mr-1">
            {selectedIds.length > 0 ? `${selectedIds.length} selezionati` : "Seleziona pacchi per creare una rotta"}
          </span>
          <button disabled={!selectedIds.length} onClick={() => {
            setError(""); setOptimizeResult(null);
            // Auto-generate route name and pre-fill origin from selected parcels
            const selParcels = parcels.filter(p => selectedIds.includes(p.id));
            const cities = [...new Set(selParcels.map(p => p.recipientCity).filter(Boolean))];
            const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
            const cityTag = cities.length <= 2 ? cities.join("-") : `${cities[0]}+${cities.length - 1}`;
            setRouteName(`RT-${cityTag || "LOGSY"}-${today}`);
            // Origin = sender city of first parcel (warehouse origin)
            const firstSender = selParcels[0]?.senderCity || "";
            setRouteOrigin(firstSender || "Magazzino");
            // Destination = main recipient city
            setRouteDest(cities[0] || "");
            setShowCreateRoute(true);
          }} className="btn btn-sm btn-primary disabled:opacity-40">
            🗺️ Crea rotta{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
          </button>
          <button disabled={selectedIds.length < 2} onClick={handleOptimize} className="btn btn-sm btn-secondary disabled:opacity-40" title="Ordina con nearest-neighbor TSP">
            {optimizing ? <span className="loading loading-spinner loading-xs" /> : "⚡"} Ottimizza percorso
          </button>
          {optimizeResult && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1 text-xs text-emerald-700">
              ✅ Percorso ottimizzato
              {optimizeResult.estimatedKm && <span className="font-mono font-bold">~{optimizeResult.estimatedKm} km</span>}
              <button onClick={() => setOptimizeResult(null)} className="opacity-50 hover:opacity-100 ml-1">✕</button>
            </div>
          )}

          {/* Bulk actions */}
          {isAdmin && selectedIds.length > 0 && (
            <>
              <div className="w-px h-6 bg-slate-200 mx-1" />
              <div className="relative">
                <button onClick={() => setBulkStatusDropdown(v => !v)} disabled={bulkLoading}
                  className="btn btn-sm btn-outline btn-info disabled:opacity-40">
                  {bulkLoading ? <span className="loading loading-spinner loading-xs" /> : "🔄"} Cambia stato ({selectedIds.length})
                </button>
                {bulkStatusDropdown && (
                  <div className="absolute bottom-full left-0 mb-1 bg-white border border-slate-200 rounded-lg shadow-lg p-1 z-50 min-w-[160px]">
                    {STATUS_ORDER.map(s => (
                      <button key={s} onClick={() => handleBulkStatus(s)}
                        className="flex items-center gap-2 w-full px-3 py-1.5 text-xs hover:bg-slate-50 rounded text-left">
                        <span className={`w-2 h-2 rounded-full ${STATUS_CONFIG[s].dot}`} />
                        {STATUS_CONFIG[s].label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={handleBulkDisassign} disabled={bulkLoading}
                className="btn btn-sm btn-outline btn-warning disabled:opacity-40">
                {bulkLoading ? <span className="loading loading-spinner loading-xs" /> : "🔓"} Disassegna ({selectedIds.length})
              </button>
            </>
          )}

          <div className="flex-1" />
          <button disabled={autoAssigning} onClick={handleAutoAssign} className="btn btn-sm btn-outline">
            {autoAssigning ? <span className="loading loading-spinner loading-xs" /> : "🤖"} Auto-assegna
          </button>
          {autoResult && (
            <span className={`text-xs font-medium ${autoResult.assigned > 0 ? "text-green-600" : "text-slate-400"}`}>
              {autoResult.assigned > 0 ? `✅ ${autoResult.assigned} assegnati` : "📭 Nessuno da assegnare"}
            </span>
          )}
        </div>
      </div>

      {/* Parcel create/edit */}
      {(creatingParcel || editingParcel) && (
        <ParcelModal mode={creatingParcel ? "create" : "edit"} parcel={editingParcel}
          onClose={() => { setCreatingParcel(false); setEditingParcel(null); }}
          onSubmit={async (data) => {
            try {
              if (creatingParcel) { await createParcel(data); flash("Pacco creato ✓"); }
              else { await updateParcel(data.id, data); flash("Pacco aggiornato ✓"); }
              await fetchParcels();
            } catch { setError("Errore salvataggio."); }
          }} />
      )}
      {viewingParcel && <ParcelDetailsModal parcel={viewingParcel} onClose={() => setViewingParcel(null)} />}
      {importModalOpen && <CSVImportModal onClose={() => setImportModalOpen(false)} onImport={async () => { await fetchParcels(); setImportModalOpen(false); }} />}

      {/* Crea Rotta */}
      {showCreateRoute && createPortal(
        <div className="modal modal-open" style={{ zIndex: 1000 }}>
          <div className="modal-box max-w-lg max-h-[90dvh] flex flex-col !p-0 overflow-hidden">

            {/* Header */}
            <div className="modal-header">
              <div>
                <h3 className="font-bold text-lg">🗺️ Crea nuova rotta</h3>
                <p className="text-sm text-slate-400 mt-0.5">{selectedIds.length} pacco{selectedIds.length !== 1 ? "i" : ""} selezionato{selectedIds.length !== 1 ? "i" : ""}</p>
              </div>
              <button className="btn btn-sm btn-circle btn-ghost" onClick={() => { setShowCreateRoute(false); setOptimizeResult(null); }}>✕</button>
            </div>

            {/* Body — scrollable */}
            <div className="px-6 py-5 overflow-y-auto flex-1 space-y-4">

            {/* Optimize suggestion — shows selected parcels */}
            {optimizeResult ? (
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-sm">
                <p className="font-semibold text-emerald-800 mb-2">⚡ Percorso ottimizzato — {optimizeResult.order.length} fermate</p>
                {optimizeResult.estimatedKm && <p className="text-xs text-emerald-600 mb-2">Distanza stimata: <strong>~{optimizeResult.estimatedKm} km</strong></p>}
                <ol className="space-y-1 max-h-48 overflow-y-auto">
                  {optimizeResult.order.map((item, i) => (
                    <li key={item.id} className="flex items-center gap-2 text-xs">
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-[10px] shrink-0">{i + 1}</span>
                      <span className="font-mono text-slate-500 shrink-0">{item.code}</span>
                      <span className="text-slate-700 truncate">{item.recipientName}</span>
                      <span className="text-slate-400 shrink-0">{item.recipientCity} {item.recipientZip}</span>
                    </li>
                  ))}
                </ol>
                <button className="btn btn-xs btn-ghost mt-2 text-emerald-700" onClick={handleOptimize} disabled={optimizing}>
                  {optimizing ? "⏳" : "↺"} Ricalcola
                </button>
              </div>
            ) : selectedIds.length >= 2 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xl">⚡</span>
                  <div className="flex-1">
                    <p className="font-medium text-amber-800">Vuoi ottimizzare il percorso?</p>
                    <p className="text-xs text-amber-600">Ordina i {selectedIds.length} pacchi selezionati con l'algoritmo nearest-neighbor per ridurre i km.</p>
                  </div>
                  <button onClick={handleOptimize} disabled={optimizing} className="btn btn-xs btn-warning shrink-0">
                    {optimizing ? <span className="loading loading-spinner loading-xs" /> : "Ottimizza"}
                  </button>
                </div>
                {/* Quick preview of selected parcels */}
                <div className="mt-2 space-y-1 max-h-32 overflow-y-auto border-t border-amber-200 pt-2">
                  {parcels.filter(p => selectedIds.includes(p.id)).slice(0, 6).map((p, i) => (
                    <div key={p.id} className="flex items-center gap-2 text-xs">
                      <span className="w-4 h-4 rounded-full bg-amber-400 text-white flex items-center justify-center font-bold text-[9px] shrink-0">{i + 1}</span>
                      <span className="font-mono text-slate-500 shrink-0">{p.code}</span>
                      <span className="text-slate-700 truncate">{p.recipientName}</span>
                      <span className="text-slate-400 shrink-0">{p.recipientCity}</span>
                    </div>
                  ))}
                  {selectedIds.length > 6 && <p className="text-xs text-amber-500 pl-6">…e altri {selectedIds.length - 6} pacchi</p>}
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl border border-base-300 bg-base-100 p-4 sm:p-5 shadow-sm space-y-3">
              <div>
                <label className="label"><span className="label-text text-xs font-medium">Nome rotta *</span></label>
                <input className="input input-bordered input-sm w-full" value={routeName} onChange={e => setRouteName(e.target.value)} placeholder="es: RT-Milano-Nord-20260219" autoFocus />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label"><span className="label-text text-xs font-medium">Origine</span></label>
                  <input className="input input-bordered input-sm w-full" value={routeOrigin} onChange={e => setRouteOrigin(e.target.value)} placeholder="es: Magazzino MI" />
                </div>
                <div>
                  <label className="label"><span className="label-text text-xs font-medium">Destinazione</span></label>
                  <input className="input input-bordered input-sm w-full" value={routeDest} onChange={e => setRouteDest(e.target.value)} placeholder="es: Milano Nord" />
                </div>
              </div>
              <div>
                <label className="label"><span className="label-text text-xs font-medium">Driver (opzionale)</span></label>
                <select className="select select-bordered select-sm w-full" value={driverInCreate} onChange={e => setDriverInCreate(e.target.value)}>
                  <option value="">— Assegna dopo —</option>
                  {drivers.map(d => <option key={d.id} value={d.id}>{d.name} {d.surname}</option>)}
                </select>
              </div>
            </div>

            </div>{/* end body */}

            {/* Footer */}
            <div className="modal-footer flex items-center gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => { setShowCreateRoute(false); setOptimizeResult(null); }}>Annulla</button>
              <div className="flex-1" />
              <button className="btn btn-primary btn-sm" disabled={loading || !routeName.trim()} onClick={handleCreateRoute}>
                {loading ? <span className="loading loading-spinner loading-xs" /> : "✅ Crea rotta"}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => { setShowCreateRoute(false); setOptimizeResult(null); }} />
        </div>
      , portalTarget)}

      {/* Assegna Driver */}
      {showAssignModal && createPortal(
        <div className="modal modal-open" style={{ zIndex: 1000 }}>
          <div className="modal-box max-w-sm max-h-[90dvh] flex flex-col !p-0 overflow-hidden">

            {/* Header */}
            <div className="modal-header">
              <h3 className="font-bold text-lg">🚚 Assegna driver alla rotta</h3>
              <button className="btn btn-sm btn-circle btn-ghost" onClick={() => { setShowAssignModal(false); setSelectedDriver(""); }}>✕</button>
            </div>

            {/* Body */}
            <div className="px-6 py-5">
              <label className="label"><span className="label-text font-medium">Driver</span></label>
              <select className="select select-bordered w-full" value={selectedDriver} onChange={e => setSelectedDriver(e.target.value)}>
                <option value="">— Seleziona —</option>
                {drivers.map(d => <option key={d.id} value={d.id}>{d.name} {d.surname} ({d.email})</option>)}
              </select>
            </div>

            {/* Footer */}
            <div className="modal-footer flex items-center gap-2">
              <button className="btn btn-ghost btn-sm" onClick={() => { setShowAssignModal(false); setSelectedDriver(""); }}>Dopo</button>
              <div className="flex-1" />
              <button className="btn btn-primary btn-sm" disabled={loading || !selectedDriver} onClick={handleAssignDriver}>
                {loading ? <span className="loading loading-spinner loading-xs" /> : "📤 Assegna"}
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => { setShowAssignModal(false); setSelectedDriver(""); }} />
        </div>
      , portalTarget)}

      {/* QR modal */}
      {showQRParcel && createPortal(
        <div className="modal modal-open" style={{ zIndex: 1000 }}>
          <div className="modal-box max-w-sm max-h-[90dvh] flex flex-col !p-0 overflow-hidden">

            {/* Header */}
            <div className="modal-header">
              <h3 className="font-bold text-lg">📲 Etichetta QR — {showQRParcel.code}</h3>
              <button className="btn btn-sm btn-circle btn-ghost" onClick={() => setShowQRParcel(null)}>✕</button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 overflow-y-auto flex-1">
              <div className="flex flex-col items-center gap-4">
                <div ref={qrRef} className="bg-white p-4 border border-slate-200 rounded-lg">
                  <QRCode value={JSON.stringify({ parcelId: showQRParcel.id, indirizzo: showQRParcel.recipientAddress, sequenza: "1" })} size={140} level="H" includeMargin />
                </div>
                <div className="w-full bg-slate-50 rounded-lg p-3 text-sm space-y-1">
                  <div><span className="text-slate-400 text-xs">Codice</span><p className="font-mono font-bold">{showQRParcel.code}</p></div>
                  <div><span className="text-slate-400 text-xs">Destinatario</span><p className="font-medium">{showQRParcel.recipientName}</p></div>
                  <div><span className="text-slate-400 text-xs">Indirizzo</span><p>{showQRParcel.recipientAddress}, {showQRParcel.recipientCity}</p></div>
                  {showQRParcel.numeroTracking && <div><span className="text-slate-400 text-xs">Tracking</span><p className="font-mono text-xs">{showQRParcel.numeroTracking}</p></div>}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="modal-footer flex items-center gap-2">
              <button onClick={() => {
                const canvas = qrRef.current?.querySelector("canvas");
                if (canvas) { const a = document.createElement("a"); a.href = canvas.toDataURL("image/png"); a.download = `qr-${showQRParcel.code}.png`; a.click(); }
              }} className="btn btn-sm btn-outline flex-1">💾 QR PNG</button>
              <button onClick={() => window.open(`${API_URL}/api/parcels/${showQRParcel.id}/label?token=${token}`, "_blank")} className="btn btn-sm btn-primary flex-1">🖨️ Etichetta</button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setShowQRParcel(null)} />
        </div>
      , portalTarget)}
    </Layout>
  );
}
