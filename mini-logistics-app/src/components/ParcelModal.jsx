import { useState, useEffect, useRef } from "react";
import QRCode from "qrcode.react";

export default function ParcelModal({ mode, parcel, onClose, onSubmit }) {
  const isEdit = mode === "edit";
  const [form, setForm] = useState(parcel || {});
  const [showQR, setShowQR] = useState(false);
  const qrRef = useRef();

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
        "recipientName",
        "recipientPhone",
        "recipientAddress",
        "recipientCity",
      ];

      for (const field of requiredFields) {
        if (!form[field]) {
          alert(`Il campo "${field}" è obbligatorio.`);
          return;
        }
      }

      await onSubmit(form);
      onClose();
    } catch (err) {
      console.error("❌ Errore salvataggio:", err);
    }
  };

  const handlePrintQR = () => {
    if (!qrRef.current) return;
    const canvas = qrRef.current.querySelector("canvas");
    const image = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = image;
    link.download = `etichetta_qr_${form.id || "nuovo"}.png`;
    link.click();
  };

  // QR data
  const qrData = JSON.stringify({
    parcelId: form.id || "NEW",
    indirizzo: `${form.recipientAddress}, ${form.recipientCity}`,
    check: "double-scan"
  });

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded p-6 w-96 max-h-[90vh] overflow-y-auto shadow-lg">
        <h3 className="text-lg font-bold mb-4">
          {isEdit ? "✏️ Modifica Pacco" : "➕ Nuovo Pacco"}
        </h3>

        {/* Essential Fields */}
        <div className="space-y-2 text-sm">
          {/* Auto-generated code info */}
          {!isEdit && (
            <div className="bg-blue-50 text-blue-800 text-xs p-2 rounded">
              📦 Codice auto-generato al salvataggio
            </div>
          )}

          {/* Description */}
          <div>
            <label className="font-semibold text-xs block mb-1">Descrizione*</label>
            <input
              className="border p-2 w-full rounded text-sm"
              placeholder="Cosa contiene?"
              name="description"
              value={form.description || ""}
              onChange={handleChange}
            />
          </div>

          {/* Weight & Dimensions */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold text-xs block mb-1">Peso (kg)*</label>
              <input
                className="border p-2 w-full rounded text-sm"
                placeholder="0.5"
                name="weight"
                type="number"
                value={form.weight || ""}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="font-semibold text-xs block mb-1">Dimensioni</label>
              <input
                className="border p-2 w-full rounded text-sm"
                placeholder="30x20x10"
                name="dimensions"
                value={form.dimensions || ""}
                onChange={handleChange}
              />
            </div>
          </div>

          {/* Recipient - Essential */}
          <div className="bg-gray-50 p-2 rounded border border-gray-200 mt-3">
            <h4 className="font-semibold text-xs mb-2">👤 Destinatario*</h4>
            <div className="space-y-1">
              <input
                className="border p-1 w-full rounded text-sm"
                placeholder="Nome"
                name="recipientName"
                value={form.recipientName || ""}
                onChange={handleChange}
              />
              <input
                className="border p-1 w-full rounded text-sm"
                placeholder="Telefono"
                name="recipientPhone"
                value={form.recipientPhone || ""}
                onChange={handleChange}
              />
              <input
                className="border p-1 w-full rounded text-sm"
                placeholder="Indirizzo"
                name="recipientAddress"
                value={form.recipientAddress || ""}
                onChange={handleChange}
              />
              <div className="grid grid-cols-3 gap-1">
                <input
                  className="border p-1 w-full rounded text-sm"
                  placeholder="Città"
                  name="recipientCity"
                  value={form.recipientCity || ""}
                  onChange={handleChange}
                />
                <input
                  className="border p-1 w-full rounded text-sm"
                  placeholder="PR"
                  name="recipientProvince"
                  value={form.recipientProvince || ""}
                  onChange={handleChange}
                />
                <input
                  className="border p-1 w-full rounded text-sm"
                  placeholder="CAP"
                  name="recipientZip"
                  value={form.recipientZip || ""}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>

          {/* Status (if edit) */}
          {isEdit && (
            <div>
              <label className="font-semibold text-xs block mb-1">Status</label>
              <select
                className="border p-2 w-full rounded text-sm"
                name="status"
                value={form.status || "PENDING"}
                onChange={handleChange}
              >
                <option value="PENDING">⏳ In sospeso</option>
                <option value="ASSIGNED">📌 Assegnato</option>
                <option value="PICKED_UP">📦 Ritirato</option>
                <option value="IN_TRANSIT">🚚 In transito</option>
                <option value="DELIVERED">✅ Consegnato</option>
                <option value="FAILED">❌ Fallito</option>
              </select>
            </div>
          )}

          {/* QR Preview */}
          {showQR && form.id && (
            <div className="bg-gray-50 p-3 rounded border-2 border-dashed border-gray-300 text-center mt-3">
              <p className="text-xs font-semibold mb-2">📲 Etichetta QR</p>
              <div ref={qrRef} className="flex justify-center">
                <QRCode value={qrData} size={150} level="H" includeMargin={true} />
              </div>
              <button
                type="button"
                onClick={handlePrintQR}
                className="text-xs bg-gray-700 text-white px-2 py-1 rounded mt-2 hover:bg-gray-800 transition"
              >
                📥 Scarica Etichetta
              </button>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onClose}
            className="px-3 py-2 text-sm bg-gray-200 rounded hover:bg-gray-300 transition"
          >
            Annulla
          </button>
          <button
            onClick={handleSave}
            className="px-3 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 transition"
          >
            {isEdit ? "💾 Salva" : "➕ Crea"}
          </button>
          {isEdit && (
            <button
              type="button"
              onClick={() => setShowQR(!showQR)}
              className="px-3 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition"
            >
              {showQR ? "🔼 Nascondi QR" : "📲 Genera QR"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
