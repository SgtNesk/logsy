import Navbar from "./Navbar";

export default function Layout({ children }) {
  return (
    <div className="relative min-h-screen bg-white">
      <Navbar />
      {/* Padding: top per desktop navbar, bottom per mobile navbar */}
      <main className="pt-16 md:pt-16 pb-24 md:pb-0 px-4 md:px-6">
        {children}
      </main>
    </div>
  );
}
