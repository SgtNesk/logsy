import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchAPI } from '../utils/api';

export default function RefuelForm() {
  const navigate = useNavigate();
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    vehicleId: '',
    date: new Date().toISOString().slice(0, 10),
    liters: '',
    cost: '',
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetchAPI('/api/vehicles?limit=200');
        const data = await res.json();
        const list = data.data || data;
        setVehicles(Array.isArray(list) ? list : []);
      } catch {
        // ignore
      }
    })();
  }, []);

  const handleChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.vehicleId || !form.date || !form.liters || !form.cost) {
      setError('Compila tutti i campi');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetchAPI('/api/refuels/driver', {
        method: 'POST',
        body: JSON.stringify({
          vehicleId: parseInt(form.vehicleId),
          date: form.date,
          liters: parseFloat(form.liters),
          cost: parseFloat(form.cost),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Errore nel salvataggio');
      }
      setSuccess(true);
      setTimeout(() => navigate('/'), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const costPerLiter = form.liters && form.cost
    ? (parseFloat(form.cost) / parseFloat(form.liters)).toFixed(3)
    : null;

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <div className="text-6xl mb-4">✅</div>
          <h2 className="text-xl font-bold text-slate-900">Rifornimento registrato!</h2>
          <p className="text-slate-500 mt-2">Reindirizzamento...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-14 px-4 pb-20 max-w-lg mx-auto">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">⛽ Nuovo Rifornimento</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Veicolo</label>
          <select
            value={form.vehicleId}
            onChange={(e) => handleChange('vehicleId', e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            required
          >
            <option value="">Seleziona veicolo</option>
            {vehicles.map(v => (
              <option key={v.id} value={v.id}>{v.plate} - {v.brand} {v.model}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Data</label>
          <input
            type="date"
            value={form.date}
            onChange={(e) => handleChange('date', e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Litri</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={form.liters}
            onChange={(e) => handleChange('liters', e.target.value)}
            placeholder="es. 45.00"
            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Costo totale (€)</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.cost}
            onChange={(e) => handleChange('cost', e.target.value)}
            placeholder="es. 85.50"
            className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            required
          />
        </div>

        {costPerLiter && Number.isFinite(parseFloat(costPerLiter)) && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 text-center">
            <span className="text-sm text-blue-700">Costo per litro: <strong>€{costPerLiter}/L</strong></span>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-center">
            <span className="text-sm text-red-700">{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-blue-600 text-white font-semibold rounded-xl shadow hover:bg-blue-700 disabled:opacity-50 transition"
        >
          {loading ? 'Salvataggio...' : '💾 Salva Rifornimento'}
        </button>

        <button
          type="button"
          onClick={() => navigate(-1)}
          className="w-full py-3 bg-slate-100 text-slate-700 font-medium rounded-xl hover:bg-slate-200 transition"
        >
          ← Annulla
        </button>
      </form>
    </div>
  );
}
