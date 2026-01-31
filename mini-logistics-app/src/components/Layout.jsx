import Navbar from "./Navbar";
import { useSidebar } from "../context/SidebarContext";

export default function Layout({ children }) {
  const { sidebarOpen } = useSidebar();

  return (
    <div className={`min-h-screen bg-slate-50 transition-all duration-300 ${
      sidebarOpen ? "md:pl-64" : "md:pl-20"
    }`}>
      <Navbar />
      <main className="pt-4 pb-24 md:pb-8 px-4 md:px-8 flex justify-center">
        <div className="w-full max-w-7xl">
          {children}
        </div>
      </main>
    </div>
  );
}
