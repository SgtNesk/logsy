import Navbar from "./Navbar";

export default function Layout({ children }) {
  return (
    <div className="relative min-h-screen bg-white">
      <Navbar />
      <main className="p-4 md:p-6">
        {children}
      </main>
    </div>
  );
}
