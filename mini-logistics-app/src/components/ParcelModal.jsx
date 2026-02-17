import { useState, useEffect } from "react";
import ReactDOM from "react-dom";
import QRCode from "qrcode.react";

export default function ParcelModal({ mode, parcel, onClose, onSubmit }) {
  const isEdit = mode === "edit";
  const [form, setForm] = useState(parcel || {});
  const [loading, setLoading] = useState(false);
  const [showQR, setShowQR] = useState(false);

  useEffect(() => {
    if (parcel) setForm(parcel);
  }, [parcel]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    try {
      if (!form.description?.trim()) return alert("La descrizione è obbligatoria");
      if (!form.senderName?.trim()) return alert("Il nome mittente è obbligatorio");
      if (!form.senderPhone?.trim()) return alert("Il telefono mittente è obbligatorio");
      if (!form.senderAddress?.trim()) return alert("L'indirizzo mittente è obbligatorio");
      if (!form.senderCity?.trim()) return alert("La città mittente è obbligatoria");
      if (!form.senderProvince?.trim()) return alert("La provincia mittente è obbligatoria");
      if (!form.senderZip?.trim()) return alert("Il CAP mittente è obbligatorio");
      if (!form.recipientName?.trim()) return alert("Il nome destinatario è obbligatorio");
      if (!form.recipientPhone?.trim()) return alert("Il telefono destinatario è obbligatorio");
      if (!form.recipientAddress?.trim()) return alert("L'indirizzo destinatario è obbligatorio");
      if (!form.recipientCity?.trim()) return alert("La città destinatario è obbligatoria");
      if (!form.recipientProvince?.trim()) return alert("La provincia destinatario è obbligatoria");
      if (!form.recipientZip?.trim()) return alert("Il CAP destinatario è obbligatorio");

      setLoading(true);
      const payload = {
        ...form,
        weight: parseFloat(form.weight || 0),
        quantity: parseInt(form.quantity || 1),
        routeOrder: form.routeOrder ? parseInt(form.routeOrder) : null,
      };
      await onSubmit(payload);
      onClose();
    } catch (err) {
      console.error("❌ Errore:", err);
      alert("Errore durante il salvataggio");
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // QR data: { parcelId, indirizzo, sequenza }
  const qrData = JSON.stringify({
    parcelId: form.id || "N/A",
    indirizzo: form.recipientAddress || "N/A",
    sequenza: form.sequenza || "1",
  });

  // Modal content
  const modalContent = (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-lg w-96 p-4 max-h-[90vh] overflow-y-auto">
        {/* Title */}
        <h3 className="text-lg font-bold mb-4">
          {isEdit ? "✏️ Modifica Pacco" : "➕ Nuovo Pacco"}
        </h3>

        {/* Form fields */}
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-semibold mb-1">
              Descrizione *
            </label>
            <input
              type="text"
              name="description"
              placeholder="Es: Elettronica, Abbigliamento, Libri..."
              value={form.description || ""}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-semibold mb-1">Peso (kg) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                name="weight"
                value={form.weight || ""}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Quantità *</label>
              <input
                type="number"
                min="1"
                name="quantity"
                value={form.quantity || 1}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">Dimensioni</label>
            <input
              type="text"
              name="dimensions"
              placeholder="Es: 30x20x10 cm"
              value={form.dimensions || ""}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">Note tracking</label>
            <textarea
              name="trackingNotes"
              value={form.trackingNotes || ""}
              onChange={handleChange}
              rows={2}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-sm font-semibold mb-1">Ordine rotta</label>
              <input
                type="number"
                min="1"
                name="routeOrder"
                value={form.routeOrder || ""}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">Stato</label>
              <select
                name="status"
                value={form.status || "PENDING"}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              >
                <option value="PENDING">⏳ In sospeso</option>
                <option value="ASSIGNED">📌 Assegnato</option>
                <option value="PICKED_UP">📦 Ritirato</option>
                <option value="IN_TRANSIT">🚚 In transito</option>
                <option value="DELIVERED">✅ Consegnato</option>
                <option value="FAILED">❌ Fallito</option>
                <option value="RETURNED">↩️ Reso</option>
              </select>
            </div>
          </div>

          <div className="border-t pt-3">
            <p className="text-sm font-bold mb-2">Mittente</p>
            <div className="grid grid-cols-2 gap-2">
              <input name="senderName" placeholder="Nome mittente *" value={form.senderName || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
              <input name="senderPhone" placeholder="Telefono mittente *" value={form.senderPhone || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
            </div>
            <input name="senderAddress" placeholder="Indirizzo mittente *" value={form.senderAddress || ""} onChange={handleChange} className="mt-2 w-full border border-gray-300 rounded px-3 py-2 text-sm" />
            <div className="grid grid-cols-3 gap-2 mt-2">
              <input name="senderCity" placeholder="Città *" value={form.senderCity || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
              <input name="senderProvince" placeholder="Prov. *" value={form.senderProvince || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
              <input name="senderZip" placeholder="CAP *" value={form.senderZip || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="border-t pt-3">
            <p className="text-sm font-bold mb-2">Destinatario</p>
            <div className="grid grid-cols-2 gap-2">
              <input name="recipientName" placeholder="Nome destinatario *" value={form.recipientName || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
              <input name="recipientPhone" placeholder="Telefono destinatario *" value={form.recipientPhone || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
            </div>
            <input name="recipientAddress" placeholder="Indirizzo destinatario *" value={form.recipientAddress || ""} onChange={handleChange} className="mt-2 w-full border border-gray-300 rounded px-3 py-2 text-sm" />
            <div className="grid grid-cols-3 gap-2 mt-2">
              <input name="recipientCity" placeholder="Città *" value={form.recipientCity || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
              <input name="recipientProvince" placeholder="Prov. *" value={form.recipientProvince || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
              <input name="recipientZip" placeholder="CAP *" value={form.recipientZip || ""} onChange={handleChange} className="border border-gray-300 rounded px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        {/* QR Code Section - visible when toggled */}
        {showQR && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg border border-gray-200 text-center">
            <p className="text-xs font-semibold mb-2">📋 Etichetta QR</p>
            <div className="flex justify-center mb-2">
              <QRCode value={qrData} size={120} level="H" includeMargin={true} />
            </div>
            <p className="text-xs text-gray-600 break-words">
              ID: {form.id || "N/A"}
            </p>
            <button
              onClick={handlePrint}
              className="mt-2 w-full px-3 py-1 bg-blue-600 text-white text-xs font-medium rounded hover:bg-blue-700 transition"
            >
              🖨️ Stampa
            </button>
          </div>
        )}

        {/* Action buttons */}
        <div className="space-y-2 mt-6">
          {isEdit && (
            <button
              onClick={() => setShowQR(!showQR)}
              className="w-full px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded hover:bg-purple-700 transition"
            >
              {showQR ? "❌ Nascondi QR" : "📦 Genera Etichetta QR"}
            </button>
          )}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-red-600 text-white text-sm font-medium rounded hover:bg-red-700 transition disabled:opacity-50"
            >
              Chiudi
            </button>
            <button
              onClick={handleSave}
              disabled={loading}
              className="flex-1 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded hover:bg-green-700 transition disabled:opacity-50"
            >
              {loading ? "⏳..." : isEdit ? "💾 Salva" : "➕ Crea"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // Render with React Portal
  return ReactDOM.createPortal(modalContent, document.body);
}
