import { useState, useEffect } from 'react';
import { Dialog, Button } from './UI';
import { API_URL, getAuthHeaders } from '../utils/api';

const ROLES = [
  { id: 2, label: 'Driver' },
  { id: 3, label: 'Dispatcher' },
];
const STATUS_OPTIONS = ['attivo', 'inattivo', 'sospeso'];
const WORK_SCHEDULES = ['Full-time', 'Part-time', 'Turni', 'Flessibile'];
const LICENSE_TYPES = ['B', 'C', 'C1', 'CE', 'D', 'DE'];

const EMPTY_FORM = {
  name: '', surname: '', email: '', password: '', phone: '', roleId: '2', status: 'attivo',
  fiscalCode: '', birthDate: '', birthPlace: '', nationality: 'Italiana',
  address: '', city: '', province: '', zip: '',
  emergencyContact: '', emergencyPhone: '',
  hireDate: '', endDate: '', badgeNumber: '', department: '', position: '',
  workSchedule: '', licenseType: '', licenseNumber: '', licenseExpiry: '',
  notes: '',
};

function dateToInput(d) {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10);
}

/**
 * EmployeeFormModal — create or edit employee.
 *
 * Props:
 *   open       — boolean
 *   onClose()  — close handler
 *   onSaved(e) — called with the saved employee
 *   employee   — existing employee for edit mode, null for create
 */
export default function EmployeeFormModal({ open, onClose, onSaved, employee }) {
  const isEdit = !!employee;
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (employee) {
      setForm({
        name: employee.name || '',
        surname: employee.surname || '',
        email: employee.email || '',
        password: '', // never pre-fill
        phone: employee.phone || '',
        roleId: String(employee.roleId || 2),
        status: employee.status || 'attivo',
        fiscalCode: employee.fiscalCode || '',
        birthDate: dateToInput(employee.birthDate),
        birthPlace: employee.birthPlace || '',
        nationality: employee.nationality || 'Italiana',
        address: employee.address || '',
        city: employee.city || '',
        province: employee.province || '',
        zip: employee.zip || '',
        emergencyContact: employee.emergencyContact || '',
        emergencyPhone: employee.emergencyPhone || '',
        hireDate: dateToInput(employee.hireDate),
        endDate: dateToInput(employee.endDate),
        badgeNumber: employee.badgeNumber || '',
        department: employee.department || '',
        position: employee.position || '',
        workSchedule: employee.workSchedule || '',
        licenseType: employee.licenseType || '',
        licenseNumber: employee.licenseNumber || '',
        licenseExpiry: dateToInput(employee.licenseExpiry),
        notes: employee.notes || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setError('');
  }, [employee, open]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSave = async () => {
    if (!form.name || !form.surname || !form.email) {
      setError('Nome, cognome e email sono obbligatori');
      return;
    }
    if (!isEdit && !form.password) {
      setError('Password obbligatoria per nuovo dipendente');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const url = isEdit
        ? `${API_URL}/api/employees/${employee.id}`
        : `${API_URL}/api/employees`;
      const method = isEdit ? 'PATCH' : 'POST';

      const body = { ...form, roleId: parseInt(form.roleId) };
      if (isEdit) delete body.password;
      if (!isEdit && !body.password) delete body.password;
      // Clean empty strings
      Object.keys(body).forEach((k) => {
        if (body[k] === '') body[k] = undefined;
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

  const Field = ({ label, children }) => (
    <div>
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
      title={isEdit ? `✏️ Modifica ${employee?.name} ${employee?.surname}` : '➕ Nuovo Dipendente'}
      size="xl"
      actions={
        <>
          <Button onClick={onClose} variant="secondary">Annulla</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Salvataggio...' : isEdit ? 'Salva modifiche' : 'Crea dipendente'}
          </Button>
        </>
      }
    >
      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</div>
      )}

      {/* ── Dati account ──────────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Account</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Nome *">
          <input value={form.name} onChange={set('name')} placeholder="Mario" className={inputCls} />
        </Field>
        <Field label="Cognome *">
          <input value={form.surname} onChange={set('surname')} placeholder="Rossi" className={inputCls} />
        </Field>
        <Field label="Email *">
          <input type="email" value={form.email} onChange={set('email')} placeholder="mario@logsy.it" className={inputCls} disabled={isEdit} />
        </Field>
        {!isEdit && (
          <Field label="Password *">
            <input type="password" value={form.password} onChange={set('password')} placeholder="Min. 8 caratteri" className={inputCls} />
          </Field>
        )}
        <Field label="Telefono">
          <input type="tel" value={form.phone} onChange={set('phone')} placeholder="+39 333 1234567" className={inputCls} />
        </Field>
        <Field label="Ruolo">
          <select value={form.roleId} onChange={set('roleId')} className={inputCls}>
            {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </Field>
        <Field label="Stato">
          <select value={form.status} onChange={set('status')} className={inputCls}>
            {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
          </select>
        </Field>
      </div>

      {/* ── Anagrafica ──────────────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Anagrafica</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Codice Fiscale">
          <input value={form.fiscalCode} onChange={set('fiscalCode')} placeholder="RSSMRA80A01H501Z" className={inputCls} />
        </Field>
        <Field label="Data di nascita">
          <input type="date" value={form.birthDate} onChange={set('birthDate')} className={inputCls} />
        </Field>
        <Field label="Luogo di nascita">
          <input value={form.birthPlace} onChange={set('birthPlace')} placeholder="Roma" className={inputCls} />
        </Field>
        <Field label="Nazionalità">
          <input value={form.nationality} onChange={set('nationality')} className={inputCls} />
        </Field>
      </div>

      {/* ── Indirizzo ────────────────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Indirizzo</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Indirizzo">
          <input value={form.address} onChange={set('address')} placeholder="Via Roma 1" className={inputCls} />
        </Field>
        <Field label="Città">
          <input value={form.city} onChange={set('city')} placeholder="Roma" className={inputCls} />
        </Field>
        <Field label="Provincia">
          <input value={form.province} onChange={set('province')} placeholder="RM" maxLength={2} className={inputCls} />
        </Field>
        <Field label="CAP">
          <input value={form.zip} onChange={set('zip')} placeholder="00100" maxLength={5} className={inputCls} />
        </Field>
      </div>

      {/* ── Contatto emergenza ──────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Contatto Emergenza</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Nome contatto">
          <input value={form.emergencyContact} onChange={set('emergencyContact')} className={inputCls} />
        </Field>
        <Field label="Telefono emergenza">
          <input type="tel" value={form.emergencyPhone} onChange={set('emergencyPhone')} className={inputCls} />
        </Field>
      </div>

      {/* ── Dati lavorativi ─────────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Dati Lavorativi</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Data assunzione">
          <input type="date" value={form.hireDate} onChange={set('hireDate')} className={inputCls} />
        </Field>
        <Field label="Data fine rapporto">
          <input type="date" value={form.endDate} onChange={set('endDate')} className={inputCls} />
        </Field>
        <Field label="N° Badge">
          <input value={form.badgeNumber} onChange={set('badgeNumber')} className={inputCls} />
        </Field>
        <Field label="Reparto">
          <input value={form.department} onChange={set('department')} placeholder="Logistica" className={inputCls} />
        </Field>
        <Field label="Posizione">
          <input value={form.position} onChange={set('position')} placeholder="Autista" className={inputCls} />
        </Field>
        <Field label="Orario">
          <select value={form.workSchedule} onChange={set('workSchedule')} className={inputCls}>
            <option value="">-- Seleziona --</option>
            {WORK_SCHEDULES.map((w) => <option key={w} value={w}>{w}</option>)}
          </select>
        </Field>
      </div>

      {/* ── Patente ──────────────────────────────────────────── */}
      <h4 className="text-sm font-bold text-slate-700 mb-3 uppercase tracking-wider">Patente</h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <Field label="Tipo patente">
          <select value={form.licenseType} onChange={set('licenseType')} className={inputCls}>
            <option value="">-- Seleziona --</option>
            {LICENSE_TYPES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </Field>
        <Field label="N° Patente">
          <input value={form.licenseNumber} onChange={set('licenseNumber')} className={inputCls} />
        </Field>
        <Field label="Scadenza patente">
          <input type="date" value={form.licenseExpiry} onChange={set('licenseExpiry')} className={inputCls} />
        </Field>
      </div>

      {/* ── Note ──────────────────────────────────────────────── */}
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
