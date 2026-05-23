"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  User, LayoutDashboard, FileText, CalendarCheck,
  LogOut, MessageCircle,
} from "lucide-react";
import { authService } from "@/services/auth.service";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const toAbsoluteUrl = (url?: string): string => {
  if (!url) return "";
  if (url.startsWith("blob:") || url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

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

// ⚠️ Notifications supprimées — le panel bell dans le header suffit
const ASSISTANTE_LINKS = [
  { href: "/assistant/profil", label: "Mon profil", icon: User },
  { href: "/assistant/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/assistant/patients", label: "Liste patients", icon: FileText },
  { href: "/assistant/calendrier", label: "Rendez-vous", icon: CalendarCheck },
  { href: "/assistant/messages", label: "Messages", icon: MessageCircle },
];

export default function SidebarAssistante() {
  const pathname = usePathname();
  const router = useRouter();
  const [currentDate, setCurrentDate] = useState({ day: "", date: "" });
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [userName, setUserName] = useState({ prenom: "", nom: "" });
  const [userAvatar, setUserAvatar] = useState<string>("");
  const [avatarKey, setAvatarKey] = useState<number>(0);

  useEffect(() => {
    setCurrentDate(getRealDate());
    const interval = setInterval(() => setCurrentDate(getRealDate()), 60000);

    const loadUser = () => {
      const user = JSON.parse(localStorage.getItem("user") || "{}");

      setUserName({
        prenom: user.prenom || "",
        nom: user.nom || "",
      });

      let newAvatar = user.avatar_url || user.photoUrl || "";
      if (newAvatar) {
        newAvatar = `${newAvatar.split("?")[0]}?t=${Date.now()}`;
      }
      setUserAvatar(newAvatar);
      setAvatarKey((prev) => prev + 1);
    };

    loadUser();
    window.addEventListener("avatar-updated", loadUser);

    return () => {
      clearInterval(interval);
      window.removeEventListener("avatar-updated", loadUser);
    };
  }, []);

  const handleLogout = async () => {
    if (isLoggingOut) return;
    try {
      setIsLoggingOut(true);
      await authService.logout();
      router.replace("/sign-in");
      router.refresh();
    } catch (error) {
      console.error("Erreur lors de la déconnexion :", error);
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");
      router.replace("/sign-in");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <aside className="w-60 bg-navin-dark flex flex-col fixed h-full z-40">
      <div className="px-6 py-6">
        <div className="text-2xl font-bold text-white">NavinMed</div>
      </div>

      <div className="px-4 mb-6">
        <div className="flex items-center gap-3 bg-white/10 rounded-xl px-3 py-3">
          <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
            {userAvatar ? (
              <img
                key={avatarKey}
                src={userAvatar}
                alt="Avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <User size={18} className="text-white" />
            )}
          </div>
          <div>
            <p className="text-white font-semibold text-sm">
              {userName.prenom && userName.nom
                ? `${userName.prenom} ${userName.nom}`
                : "Assistante(e)"}
            </p>
            <p className="text-white/50 text-xs">Assistant médical(e)</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {ASSISTANTE_LINKS.map((link) => {
          const isActive =
            pathname === link.href || pathname.startsWith(link.href + "/");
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
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium text-white/60 hover:bg-white/10 hover:text-white transition-colors w-full disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <LogOut size={18} />
          {isLoggingOut ? "Déconnexion..." : "Déconnexion"}
        </button>
      </div>

      <div className="px-6 py-4 border-t border-white/10 text-center">
        <p className="text-white/60 text-sm font-medium">{currentDate.day}</p>
        <p className="text-white font-bold text-sm">{currentDate.date}</p>
      </div>
    </aside>
  );
}