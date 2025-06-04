import { useState } from "react";
import Papa from "papaparse";
import { createParcel } from "../utils/parcel";

export default function CSVImportModal({ onClose, onImport }) {
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");

  const handleImport = async () => {
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async function (results) {
        const { data } = results;

        try {
          await Promise.all(
            data.map((row) =>
              createParcel({
                description: row.description,
                weight: parseFloat(row.weight) || 0,
                dimensions: row.dimensions || "",
                quantity: parseInt(row.quantity) || 1,

                senderName: row.senderName,
                senderPhone: row.senderPhone,
                senderAddress: row.senderAddress,
                senderCity: row.senderCity,
                senderProvince: row.senderProvince,
                senderZip: row.senderZip,

                recipientName: row.recipientName,
                recipientPhone: row.recipientPhone,
                recipientAddress: row.recipientAddress,
                recipientCity: row.recipientCity,
                recipientProvince: row.recipientProvince,
                recipientZip: row.recipientZip,
              })
            )
          );

          alert("✅ Importazione completata!");
          await onImport(); // refresh dei dati
          onClose();
        } catch (err) {
          console.error("❌ Errore importazione:", err.message);
          setError("Errore durante l'importazione.");
        }
      },
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded w-[400px] space-y-4 shadow-lg">
        <h3 className="text-lg font-bold">📂 Importa Pacchi da CSV</h3>
        {error && <p className="text-red-600">{error}</p>}

        <input
          type="file"
          accept=".csv"
          onChange={(e) => setFile(e.target.files[0])}
        />

        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 bg-gray-200 rounded">Annulla</button>
          <button
            onClick={handleImport}
            className="px-4 py-2 bg-green-600 text-white rounded"
            disabled={!file}
          >
            Importa
          </button>
        </div>
      </div>
    </div>
  );
}
