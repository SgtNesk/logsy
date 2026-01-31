import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import Layout from "../components/Layout";
import { API_URL } from "../utils/api";

const allSections = [
  { name: "📊 Dashboard", image: "/assets/image-1.png", link: "/dashboard" },
  { name: "Dati", image: "/assets/image-1.png" },
  { name: "Consegne", image: "/assets/image-2.png" },
  { name: "Mezzi", image: "/assets/image-2.png", link: "/vehicles" },
  { name: "Personale", image: "/assets/image-3.png", role: 'admin' },
  { name: "Ufficio", image: "/assets/image-4.png", role: 'admin' },
  { name: "Pacchi", image: "/assets/image-5.png" },
  { name: "Magazzino", image: "/assets/image-1.png", link: "/warehouse" },
  { name: "Archivio", image: "/assets/image-6.png" },
];

export default function Home() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch(`${API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => setUser(data))
      .catch(() => localStorage.removeItem("token"));
  }, []);

  const visibleSections = allSections.filter(
    (s) => !s.role || (user && user.role?.name === s.role)
  );

  return (
    <Layout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        {user && (
          <p className="text-sm text-gray-600">
          Autenticato come <strong>{user.email}</strong> (ID: {user.id}, ruolo: {user.role?.name || user.roleId})
          </p>
        )}
      </div>

      <div className="grid grid-cols-4 gap-4">
        {visibleSections.map((s, i) => (
          <Link to={s.link || "#"} key={i} className="text-center">
            <img src={s.image} alt={s.name} className="rounded-xl w-full h-60 object-cover" />
            <div className="mt-2 font-semibold">{s.name}</div>
          </Link>
        ))}
      </div>
    </Layout>
  );
}
