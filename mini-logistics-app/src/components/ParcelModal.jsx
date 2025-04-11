import { useState, useEffect } from "react";
import { updateParcel } from "../utils/parcel";

export default function ParcelModal({ mode, parcel, onClose, onSubmit }) {
  const isEdit = mode === "edit";
  const [form, setForm] = useState(parcel || {});

  useEffect(() => {
    if (parcel) setForm(parcel);
  }, [parcel]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    try {
      const requiredFields = [
        "description",
        "weight",
        "senderName",
        "senderPhone",
        "senderAddress",
        "recipientName",
        "recipientPhone",
        "recipientAddress",
      ];
  
      for (const field of requiredFields) {
        if (!form[field]) {
          alert(`Il campo "${field}" è obbligatorio.`);
          return;
        }
      }
  
      await onSubmit(form); // create o update
      onClose();
    } catch (err) {
      console.error("❌ Errore salvataggio:", err);
    }
  };
  

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded p-6 w-[450px] shadow-lg">
        <h3 className="text-lg font-bold mb-4">
          {isEdit ? "✏️ Modifica Pacco" : "➕ Nuovo Pacco"}
        </h3>

        <div className="space-y-3 text-sm">
        <div>
          <label className="text-sm font-semibold block mb-1">📦 Codice Pacco (auto-generato)</label>
          <div className="bg-gray-100 text-gray-600 text-sm p-2 rounded">
          Il codice verrà creato automaticamente al momento della creazione.
          </div>
          </div>
          <input className="border p-2 w-full rounded" placeholder="Descrizione" name="description" value={form.description || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Peso (kg)" name="weight" type="number" value={form.weight || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Dimensioni" name="dimensions" value={form.dimensions || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Quantità" name="quantity" type="number" value={form.quantity || 1} onChange={handleChange} />
          <h4 className="text-sm mt-4 font-semibold">📤 Mittente</h4>
          <input className="border p-2 w-full rounded" placeholder="Nome" name="senderName" value={form.senderName || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Telefono" name="senderPhone" value={form.senderPhone || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Indirizzo" name="senderAddress" value={form.senderAddress || ""} onChange={handleChange} />
          <h4 className="text-sm mt-4 font-semibold">📦 Destinatario</h4>
          <input className="border p-2 w-full rounded" placeholder="Nome" name="recipientName" value={form.recipientName || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Telefono" name="recipientPhone" value={form.recipientPhone || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Indirizzo" name="recipientAddress" value={form.recipientAddress || ""} onChange={handleChange} />
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 text-sm bg-gray-200 rounded">Annulla</button>
          <button onClick={handleSave} className="px-4 py-2 text-sm bg-green-600 text-white rounded">
            {isEdit ? "Salva" : "Crea"}
          </button>
        </div>
      </div>
    </div>
  );
}
