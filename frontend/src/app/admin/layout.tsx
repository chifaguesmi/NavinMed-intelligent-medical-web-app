"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import SidebarAdmin from "@/components/layout/SidebarAdmin";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<{ nom: string; prenom: string; email: string } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const user = localStorage.getItem("user");
    if (user) {
      const parsed = JSON.parse(user);
      if (parsed.role !== "ADMIN") router.push("/sign-in");
      else setAdmin(parsed);
    } else {
      router.push("/sign-in");
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("user");
    router.push("/sign-in");
  };

  return (
    <div className="min-h-screen flex bg-slate-50">

      {/* Sidebar desktop */}
      <SidebarAdmin admin={admin} onLogout={handleLogout} />

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 ml-60 flex flex-col min-h-screen">

        {/* Topbar mobile only */}
        <header className="sticky top-0 z-30 flex items-center gap-4 px-6 py-4 bg-white border-b border-slate-100 lg:hidden">
          <button onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <span className="font-bold text-sm text-navin-dark">NavinMed Admin</span>
        </header>

        <main className="flex-1 p-8">
          {children}
        </main>

      </div>
    </div>
  );
}