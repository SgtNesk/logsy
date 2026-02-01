import Navbar from "./Navbar";
import { useSidebar } from "../context/SidebarContext";

export default function Layout({ children }) {
  const { sidebarOpen, setSidebarOpen } = useSidebar();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      
      <main className="min-h-screen px-4 sm:px-6 lg:px-8 pt-20 pb-8 md:pb-8">
        <div className="w-full max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
