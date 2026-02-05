import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

export default function Archivio() {
  const [searchTerm, setSearchTerm] = useState("");
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Categorie di archivio disponibili
  const categories = [
    {
      id: "vehicles",
      title: "Documenti Veicoli",
      icon: "🚗",
      description: "Bollo, assicurazione, revisione, patenti",
      link: "/archivio/veicoli",
      color: "from-blue-400 to-blue-600",
    },
    {
      id: "employees",
      title: "Documenti Dipendenti",
      icon: "👤",
      description: "Contratti, certificati, referenze",
      link: "/archivio/dipendenti",
      color: "from-green-400 to-green-600",
    },
    {
      id: "fuel",
      title: "Scontrini Benzina",
      icon: "⛽",
      description: "Ricevute carburante e manutenzione",
      link: "/archivio/benzina",
      color: "from-yellow-400 to-yellow-600",
    },
    {
      id: "contracts",
      title: "Contratti",
      icon: "📋",
      description: "Accordi, clausole, termini",
      link: "/archivio/contratti",
      color: "from-purple-400 to-purple-600",
    },
  ];

  // Ricerca globale documenti
  const handleSearch = async (term) => {
    setSearchTerm(term);
    if (term.length < 2) {
      setDocuments([]);
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/documents?search=${encodeURIComponent(term)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      setDocuments(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      setError("Errore nella ricerca documenti");
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">📚 Archivio</h1>
        <p className="text-gray-600">Gestisci e ricerca i tuoi documenti</p>
      </div>

      {/* Search Bar */}
      <div className="mb-8">
        <div className="relative">
          <input
            type="text"
            placeholder="Ricerca documenti (es. 'assicurazione', 'contratto')..."
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          <span className="absolute right-4 top-3 text-xl">🔍</span>
        </div>
      </div>

      {/* Risultati Ricerca */}
      {searchTerm && (
        <div className="mb-8">
          {loading && <p className="text-center text-gray-600">Ricerca in corso...</p>}
          
          {error && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          {documents.length > 0 && (
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold">
                  Risultati ricerca ({documents.length})
                </h3>
              </div>
              <div className="divide-y">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="px-6 py-4 hover:bg-gray-50 flex justify-between items-start"
                  >
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900">{doc.title}</h4>
                      <p className="text-sm text-gray-600">{doc.description}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {doc.category} • {new Date(doc.createdAt).toLocaleDateString("it-IT")}
                      </p>
                    </div>
                    <a
                      href={doc.url || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-4 px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
                    >
                      Scarica
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          {documents.length === 0 && !loading && searchTerm && (
            <p className="text-center text-gray-600">Nessun documento trovato</p>
          )}
        </div>
      )}

      {/* Categorie */}
      {!searchTerm && (
        <div>
          <h2 className="text-xl font-semibold mb-6">Categorie</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((category) => (
              <a
                key={category.id}
                href={category.link}
                className={`bg-gradient-to-br ${category.color} rounded-lg shadow-lg p-6 text-white hover:shadow-xl transition transform hover:scale-105`}
              >
                <div className="text-4xl mb-3">{category.icon}</div>
                <h3 className="text-lg font-bold mb-2">{category.title}</h3>
                <p className="text-sm opacity-90">{category.description}</p>
              </a>
            ))}
          </div>
        </div>
      )}
    </Layout>
  );
}
