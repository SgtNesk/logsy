import Navbar from "./Navbar";

export default function Layout({ children }) {
  return (
    <div className="min-h-screen bg-slate-50 md:pl-64">
      <Navbar />
      <main className="pt-4 pb-24 md:pb-8 px-4 md:px-8">
        {children}
      </main>
    </div>
  );
}
