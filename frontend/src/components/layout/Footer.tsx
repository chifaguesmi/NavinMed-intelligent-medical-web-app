import Link from "next/link";
import { NAV_LINKS, LEGAL_LINKS, APP_NAME } from "@/lib/constants";


export default function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 py-12">
      <div className="container mx-auto px-6">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">

          <div>
            <Link href="/" className="text-2xl font-bold text-navin-dark">
              Navin<span className="text-navin-primary">Med</span>
            </Link>
            <p className="text-navin-primary text-sm font-medium mt-1 mb-4">
              Votre plateforme médicale de confiance
            </p>
            <p className="text-slate-500 text-sm leading-relaxed max-w-xs">
              Prenez rendez-vous avec des médecins spécialisés et
              recevez des soins de qualité en toute simplicité.
            </p>
          </div>

          <div>
            <h4 className="text-navin-dark font-semibold mb-4">Navigation</h4>
            <ul className="space-y-2">
              {NAV_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-slate-500 hover:text-navin-primary transition text-sm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-navin-dark font-semibold mb-4">Légal</h4>
            <ul className="space-y-2 mb-8">
              {LEGAL_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-slate-500 hover:text-navin-primary transition text-sm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

        </div>

        <div className="border-t border-slate-200 mt-10 pt-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-slate-400 text-sm">
           © {new Date().getFullYear()} {APP_NAME}. Tous droits réservés.
          </p>
        </div>

      </div>
    </footer>
  );
}