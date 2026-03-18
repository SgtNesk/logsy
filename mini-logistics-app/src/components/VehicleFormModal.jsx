import { useState, useEffect } from 'react';
import { Dialog, Button } from './UI';
import { API_URL, getAuthHeaders } from '../utils/api';

const VEHICLE_TYPES = ['Furgone', 'Autocarro', 'Auto', 'Moto', 'Rimorchio', 'Altro'];
const FUEL_TYPES = ['Diesel', 'Benzina', 'GPL', 'Metano', 'Elettrico', 'Ibrido'];
const STATUS_OPTIONS = ['attivo', 'manutenzione', 'inattivo'];
const INSURANCE_TYPES = ['RCA', 'Kasko', 'Furto/Incendio', 'Completa'];

const EMPTY_FORM = {
  plate: '', model: '', year: new Date().getFullYear(), status: 'attivo', total_km: 0,
  vehicleType: '', brand: '', vin: '', fuelType: '', engineDisplacement: '',
  horsePower: '', maxPayload: '', cargoVolume: '', numAxles: '', color: '',
  purchaseDate: '', purchasePrice: '', leasingCompany: '', leasingExpiry: '',
  insuranceCompany: '', insurancePolicy: '', insuranceExpiry: '', insuranceType: '',
  lastRevisionDate: '', nextRevisionDate: '', taxPaidUntil: '',
  gpsDeviceId: '', notes: '',
};

function dateToInput(d) {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10);
}

/**
 * VehicleFormModal — create or edit vehicle.
 *
 * Props:
 *   open       — boolean
 *   onClose()  — close handler
 *   onSaved(v) — called with the saved vehicle
 *   vehicle    — existing vehicle object for edit mode, null for create
 */
export default function VehicleFormModal({ open, onClose, onSaved, vehicle }) {
  const isEdit = !!vehicle;
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (vehicle) {
      setForm({
        plate: vehicle.plate || '',
        model: vehicle.model || '',
        year: vehicle.year || new Date().getFullYear(),
        status: vehicle.status || 'attivo',
        total_km: vehicle.total_km || 0,
        vehicleType: vehicle.vehicleType || '',
        brand: vehicle.brand || '',
        vin: vehicle.vin || '',
        fuelType: vehicle.fuelType || '',
        engineDisplacement: vehicle.engineDisplacement || '',
        horsePower: vehicle.horsePower || '',
        maxPayload: vehicle.maxPayload || '',
        cargoVolume: vehicle.cargoVolume || '',
        numAxles: vehicle.numAxles || '',
        color: vehicle.color || '',
        purchaseDate: dateToInput(vehicle.purchaseDate),
        purchasePrice: vehicle.purchasePrice || '',
        leasingCompany: vehicle.leasingCompany || '',
        leasingExpiry: dateToInput(vehicle.leasingExpiry),
        insuranceCompany: vehicle.insuranceCompany || '',
        insurancePolicy: vehicle.insurancePolicy || '',
        insuranceExpiry: dateToInput(vehicle.insuranceExpiry),
        insuranceType: vehicle.insuranceType || '',
        lastRevisionDate: dateToInput(vehicle.lastRevisionDate),
        nextRevisionDate: dateToInput(vehicle.nextRevisionDate),
        taxPaidUntil: dateToInput(vehicle.taxPaidUntil),
        gpsDeviceId: vehicle.gpsDeviceId || '',
        notes: vehicle.notes || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setError('');
  }, [vehicle, open]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    if (!form.plate || !form.model || !form.year) {
      setError('Targa, modello e anno sono obbligatori');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const url = isEdit
        ? `${API_URL}/api/vehicles/${vehicle.id}`
        : `${API_URL}/api/vehicles`;
      const method = isEdit ? 'PATCH' : 'POST';

      const body = { ...form };

      // Normalize plate: uppercase, strip spaces
      body.plate = (body.plate || '').trim().toUpperCase().replace(/\s+/g, '');

      // Parse integer fields (HTML inputs return strings)
      const toInt = (v) => (v !== '' && v !== null && v !== undefined ? parseInt(v, 10) : undefined);
      const toFloat = (v) => (v !== '' && v !== null && v !== undefined ? parseFloat(v) : undefined);
      body.year = toInt(body.year);
      body.total_km = toInt(body.total_km);
      body.engineDisplacement = toInt(body.engineDisplacement);
      body.horsePower = toInt(body.horsePower);
      body.numAxles = toInt(body.numAxles);
      body.maxPayload = toFloat(body.maxPayload);
      body.cargoVolume = toFloat(body.cargoVolume);
      body.purchasePrice = toFloat(body.purchasePrice);

      // Remove empty strings → undefined (Prisma ignores undefined fields)
      Object.keys(body).forEach((k) => {
        if (body[k] === '' || (typeof body[k] === 'number' && isNaN(body[k]))) body[k] = undefined;
      });

      const res = await fetch(url, {
        method,
        headers: getAuthHeaders(),
        credentials: 'include',
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Errore ${res.status}`);
      }
      const saved = await res.json();
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const Field = ({ label, children, span2 }) => (
    <div className={span2 ? 'sm:col-span-2' : ''}>
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      {children}
    </div>
  );

  const inputCls =
    'w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-900';

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `✏️ Modifica ${vehicle?.plate}` : '➕ Nuovo Veicolo'}
      size="xl"
      actions={
        <>
          <Button onClick={onClose} variant="secondary">Annulla</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Salvataggio...' : isEdit ? 'Salva modifiche' : 'Crea veicolo'}
          </Button>
        </>
      }
    >
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      {/* ── Dati principali ──────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Dati Principali</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Targa *">
          <input value={form.plate} onChange={set('plate')} placeholder="AB 123 CD" className={inputCls} disabled={isEdit} />
        </Field>
        <Field label="Modello *">
          <input value={form.model} onChange={set('model')} placeholder="Iveco Daily 35S14" className={inputCls} />
        </Field>
        <Field label="Marca">
          <input value={form.brand} onChange={set('brand')} placeholder="Iveco" className={inputCls} />
        </Field>
        <Field label="Anno *">
          <input type="number" value={form.year} onChange={set('year')} className={inputCls} />
        </Field>
        <Field label="Tipo veicolo">
          <select value={form.vehicleType} onChange={set('vehicleType')} className={inputCls}>
            <option value="">-- Seleziona --</option>
            {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Stato">
          <select value={form.status} onChange={set('status')} className={inputCls}>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>
        </Field>
        <Field label="Km totali">
          <input type="number" value={form.total_km} onChange={set('total_km')} className={inputCls} />
        </Field>
        <Field label="Colore">
          <input value={form.color} onChange={set('color')} placeholder="Bianco" className={inputCls} />
        </Field>
      </div>

      {/* ── Motore / Capacità ─────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Motore & Capacità</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Carburante">
          <select value={form.fuelType} onChange={set('fuelType')} className={inputCls}>
            <option value="">-- Seleziona --</option>
            {FUEL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Cilindrata (cc)">
          <input type="number" value={form.engineDisplacement} onChange={set('engineDisplacement')} className={inputCls} />
        </Field>
        <Field label="Cavalli (CV)">
          <input type="number" value={form.horsePower} onChange={set('horsePower')} className={inputCls} />
        </Field>
        <Field label="Portata max (kg)">
          <input type="number" step="0.1" value={form.maxPayload} onChange={set('maxPayload')} className={inputCls} />
        </Field>
        <Field label="Volume cargo (m³)">
          <input type="number" step="0.1" value={form.cargoVolume} onChange={set('cargoVolume')} className={inputCls} />
        </Field>
        <Field label="N. assi">
          <input type="number" value={form.numAxles} onChange={set('numAxles')} className={inputCls} />
        </Field>
        <Field label="VIN / Telaio">
          <input value={form.vin} onChange={set('vin')} placeholder="WVWZZZ..." className={inputCls} />
        </Field>
        <Field label="GPS Device ID">
          <input value={form.gpsDeviceId} onChange={set('gpsDeviceId')} className={inputCls} />
        </Field>
      </div>

      {/* ── Acquisto / Leasing ────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Acquisto & Leasing</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Data acquisto">
          <input type="date" value={form.purchaseDate} onChange={set('purchaseDate')} className={inputCls} />
        </Field>
        <Field label="Prezzo acquisto (€)">
          <input type="number" step="0.01" value={form.purchasePrice} onChange={set('purchasePrice')} className={inputCls} />
        </Field>
        <Field label="Società leasing">
          <input value={form.leasingCompany} onChange={set('leasingCompany')} className={inputCls} />
        </Field>
        <Field label="Scadenza leasing">
          <input type="date" value={form.leasingExpiry} onChange={set('leasingExpiry')} className={inputCls} />
        </Field>
      </div>

      {/* ── Assicurazione & Revisione ────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Assicurazione & Revisione</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Compagnia assicurativa">
          <input value={form.insuranceCompany} onChange={set('insuranceCompany')} className={inputCls} />
        </Field>
        <Field label="Polizza N°">
          <input value={form.insurancePolicy} onChange={set('insurancePolicy')} className={inputCls} />
        </Field>
        <Field label="Tipo assicurazione">
          <select value={form.insuranceType} onChange={set('insuranceType')} className={inputCls}>
            <option value="">-- Seleziona --</option>
            {INSURANCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Scadenza assicurazione">
          <input type="date" value={form.insuranceExpiry} onChange={set('insuranceExpiry')} className={inputCls} />
        </Field>
        <Field label="Ultima revisione">
          <input type="date" value={form.lastRevisionDate} onChange={set('lastRevisionDate')} className={inputCls} />
        </Field>
        <Field label="Prossima revisione">
          <input type="date" value={form.nextRevisionDate} onChange={set('nextRevisionDate')} className={inputCls} />
        </Field>
        <Field label="Bollo pagato fino a">
          <input type="date" value={form.taxPaidUntil} onChange={set('taxPaidUntil')} className={inputCls} />
        </Field>
      </div>

      {/* ── Note ──────────────────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Note</h4>
      <textarea
        value={form.notes}
        onChange={set('notes')}
        rows={3}
        placeholder="Note aggiuntive..."
        className={inputCls}
      />
    </Dialog>
  );
}
