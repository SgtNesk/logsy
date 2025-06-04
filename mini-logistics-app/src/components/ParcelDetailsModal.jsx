export default function ParcelDetailsModal({ parcel, onClose }) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center print:static print:bg-white print:z-0">
      <div className="printable-content bg-white rounded p-6 w-[500px] shadow-lg print:w-full print:shadow-none print:p-10 print:rounded-none">
        <h2 className="text-xl font-bold mb-4">📄 Lettera di Vettura</h2>

        <div className="text-sm space-y-2">
          <p><strong>Codice:</strong> {parcel.code}</p>
          <p><strong>Stato:</strong> {parcel.status}</p>
          <p><strong>Descrizione:</strong> {parcel.description}</p>
          <p><strong>Peso:</strong> {parcel.weight} kg</p>
          <p><strong>Quantità:</strong> {parcel.quantity}</p>
          <p><strong>Dimensioni:</strong> {parcel.dimensions || "N/D"}</p>

          <hr />

          <h4 className="font-semibold mt-2">📤 Mittente</h4>
          <p><strong>Nome:</strong> {parcel.senderName}</p>
          <p><strong>Telefono:</strong> {parcel.senderPhone}</p>
          <p><strong>Indirizzo:</strong> {parcel.senderAddress}</p>
          <p><strong>Città:</strong> {parcel.senderCity}</p>
          <p><strong>Provincia:</strong> {parcel.senderProvince}</p>
          <p><strong>CAP:</strong> {parcel.senderZip}</p>

          <hr />

          <h4 className="font-semibold mt-2">📦 Destinatario</h4>
          <p><strong>Nome:</strong> {parcel.recipientName}</p>
          <p><strong>Telefono:</strong> {parcel.recipientPhone}</p>
          <p><strong>Indirizzo:</strong> {parcel.recipientAddress}</p>
          <p><strong>Città:</strong> {parcel.recipientCity}</p>
          <p><strong>Provincia:</strong> {parcel.recipientProvince}</p>
          <p><strong>CAP:</strong> {parcel.recipientZip}</p>

          <p className="mt-2"><strong>Creato il:</strong> {new Date(parcel.createdAt).toLocaleString()}</p>
        </div>

        <div className="flex justify-end gap-3 mt-6 print:hidden">
          <button onClick={handlePrint} className="bg-blue-600 text-white px-4 py-2 rounded">
            🖨️ Stampa
          </button>
          <button onClick={onClose} className="bg-gray-300 px-4 py-2 rounded">
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
}
