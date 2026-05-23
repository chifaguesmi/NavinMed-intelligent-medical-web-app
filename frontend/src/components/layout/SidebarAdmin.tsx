"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LogOut, LayoutDashboard, Users, FileCheck } from "lucide-react";

const NAV = [
  { href: "/admin/dashboard",    label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/admin/utilisateurs", label: "Utilisateurs",    icon: Users },
  { href: "/admin/demandes",     label: "Demandes",        icon: FileCheck },
];

function getRealDate() {
  const now = new Date();
  const day  = now.toLocaleDateString("fr-FR", { weekday: "long" });
  const date = now.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  return {
    day:  day.charAt(0).toUpperCase()  + day.slice(1),
    date: date.charAt(0).toUpperCase() + date.slice(1),
  };
}

type Props = {
  admin: { nom: string; prenom: string; email: string } | null;
  onLogout: () => void;
};

export default function SidebarAdmin({ admin, onLogout }: Props) {
  const pathname = usePathname();
  const [currentDate, setCurrentDate] = useState({ day: "", date: "" });

  useEffect(() => {
    setCurrentDate(getRealDate());
    const interval = setInterval(() => setCurrentDate(getRealDate()), 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <aside className="w-60 bg-navin-dark flex flex-col fixed h-full z-40">

      {/* Logo */}
      <div className="px-6 py-6">
        <div className="text-2xl font-bold text-white">NavinMed</div>
        <p className="text-white/40 text-xs mt-0.5">Administration</p>
      </div>

      {/* Admin info */}
      <div className="px-4 mb-6">
        <div className="flex items-center gap-3 bg-white/10 rounded-xl px-3 py-3">
          <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <span className="text-white text-sm font-bold">
              {admin?.prenom?.[0]}{admin?.nom?.[0]}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-white font-semibold text-sm truncate">
              {admin ? `${admin.prenom} ${admin.nom}` : "Admin"}
            </p>
            <p className="text-white/40 text-xs truncate">{admin?.email}</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-4 space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link key={href} href={href}
              className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? "bg-white/20 text-white"
                  : "text-white/60 hover:bg-white/10 hover:text-white"
              }`}>
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="px-4 mb-4">
        <button onClick={onLogout}
          className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-white/60 hover:bg-white/10 hover:text-white transition-colors w-full">
          <LogOut size={18} />
          Déconnexion
        </button>
      </div>

      {/* Date */}
      <div className="px-6 py-4 border-t border-white/10 text-center">
        <p className="text-white/60 text-sm font-medium">{currentDate.day}</p>
        <p className="text-white font-bold text-sm">{currentDate.date}</p>
      </div>

    </aside>
  );
}