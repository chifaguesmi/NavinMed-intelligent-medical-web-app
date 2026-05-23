"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { User, LogOut } from "lucide-react";
import { SIDEBAR_LINKS } from "@/lib/constants";
import { authService } from "@/services/auth.service";
import docteurService from "@/services/docteurService";

function getRealDate() {
  const now = new Date();
  const day = now.toLocaleDateString("fr-FR", { weekday: "long" });
  const date = now.toLocaleDateString("fr-FR", {
    day: "numeric", month: "long", year: "numeric",
  });
  return {
    day: day.charAt(0).toUpperCase() + day.slice(1),
    date: date.charAt(0).toUpperCase() + date.slice(1),
  };
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState({ day: "", date: "" });
  const [userName, setUserName] = useState("");
  const [userAvatar, setUserAvatar] = useState<string>("");

  useEffect(() => {
    setCurrentDate(getRealDate());
    const interval = setInterval(() => setCurrentDate(getRealDate()), 60000);

    const loadUser = () => {
      const user = authService.getCurrentUser();
      if (user) {
        const full = `Dr. ${user.prenom ?? ""} ${user.nom ?? ""}`.trim();
        setUserName(full !== "Dr." ? full : user.email ?? "");
        setUserAvatar(user.avatar_url ?? "");
      }
    };

    loadUser();
    window.addEventListener("avatar-updated", loadUser);

    return () => {
      clearInterval(interval);
      window.removeEventListener("avatar-updated", loadUser);
    };
  }, []);

  const handleLogout = () => {
    authService.logout();
    router.push("/sign-in");
  };

  return (
    <>
      <aside className="w-60 bg-navin-dark flex flex-col fixed h-full z-40">
        <div className="px-6 py-6">
          <div className="text-2xl font-bold text-white">NavinMed</div>
        </div>

        <div className="px-4 mb-6">
          <div className="flex items-center gap-3 bg-white/10 rounded-xl px-3 py-3">
            <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
              {userAvatar ? (
                <img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
              ) : (
                <User size={18} className="text-white" />
              )}
            </div>
            <div>
              <p className="text-white font-semibold text-sm">{userName || "Médecin"}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-4 space-y-1">
          {SIDEBAR_LINKS.map((link: any) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.label}
                href={link.href}
                className={`flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors ${isActive
                  ? "bg-white/20 text-white"
                  : "text-white/60 hover:bg-white/10 hover:text-white"
                  }`}
              >
                <link.icon size={18} />
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-4 mb-4">
          <button onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-white/60 hover:bg-white/10 hover:text-white transition-colors w-full">
            <LogOut size={18} />
            Deconnexion
          </button>
        </div>

        <div className="px-6 py-4 border-t border-white/10 text-center">
          <p className="text-white/60 text-sm font-medium">{currentDate.day}</p>
          <p className="text-white font-bold text-sm">{currentDate.date}</p>
        </div>
      </aside>
    </>
  );
}