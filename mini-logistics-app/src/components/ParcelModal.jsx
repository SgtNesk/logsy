import { useState, useEffect } from "react";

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
        "senderCity",
        "senderProvince",
        "senderZip",
        "recipientName",
        "recipientPhone",
        "recipientAddress",
        "recipientCity",
        "recipientProvince",
        "recipientZip",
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
          <input className="border p-2 w-full rounded" placeholder="Dimensioni (es: 30x20x10 cm)" name="dimensions" value={form.dimensions || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Quantità" name="quantity" type="number" value={form.quantity || 1} onChange={handleChange} />

          <h4 className="text-sm mt-4 font-semibold">📤 Mittente</h4>
          <input className="border p-2 w-full rounded" placeholder="Nome" name="senderName" value={form.senderName || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Telefono" name="senderPhone" value={form.senderPhone || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Indirizzo" name="senderAddress" value={form.senderAddress || ""} onChange={handleChange} />
          <div className="flex gap-2">
            <input className="border p-2 w-full rounded" placeholder="Città" name="senderCity" value={form.senderCity || ""} onChange={handleChange} />
            <input className="border p-2 w-full rounded" placeholder="Provincia" name="senderProvince" value={form.senderProvince || ""} onChange={handleChange} />
            <input className="border p-2 w-full rounded" placeholder="CAP" name="senderZip" value={form.senderZip || ""} onChange={handleChange} />
          </div>

          <h4 className="text-sm mt-4 font-semibold">📦 Destinatario</h4>
          <input className="border p-2 w-full rounded" placeholder="Nome" name="recipientName" value={form.recipientName || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Telefono" name="recipientPhone" value={form.recipientPhone || ""} onChange={handleChange} />
          <input className="border p-2 w-full rounded" placeholder="Indirizzo" name="recipientAddress" value={form.recipientAddress || ""} onChange={handleChange} />
          <div className="flex gap-2">
            <input className="border p-2 w-full rounded" placeholder="Città" name="recipientCity" value={form.recipientCity || ""} onChange={handleChange} />
            <input className="border p-2 w-full rounded" placeholder="Provincia" name="recipientProvince" value={form.recipientProvince || ""} onChange={handleChange} />
            <input className="border p-2 w-full rounded" placeholder="CAP" name="recipientZip" value={form.recipientZip || ""} onChange={handleChange} />
          </div>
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
