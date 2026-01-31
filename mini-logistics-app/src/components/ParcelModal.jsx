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
      // Validate essential fields
      if (!form.description || !form.description.trim()) {
        alert("La descrizione è obbligatoria");
        return;
      }
      if (!form.recipientAddress || !form.recipientAddress.trim()) {
        alert("L'indirizzo è obbligatorio");
        return;
      }

      setLoading(true);
      await onSubmit(form);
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

        {/* Form fields - Essential only */}
        <div className="space-y-3">
          {/* Description */}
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

          {/* Address */}
          <div>
            <label className="block text-sm font-semibold mb-1">
              Indirizzo di consegna *
            </label>
            <input
              type="text"
              name="recipientAddress"
              placeholder="Via Roma 123, 20100 Milano"
              value={form.recipientAddress || ""}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Status */}
          <div>
            <label className="block text-sm font-semibold mb-1">
              Stato
            </label>
            <select
              name="status"
              value={form.status || "PENDING"}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="PENDING">⏳ In sospeso</option>
              <option value="ASSIGNED">📌 Assegnato</option>
              <option value="IN_TRANSIT">🚚 In transito</option>
              <option value="DELIVERED">✅ Consegnato</option>
            </select>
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
