"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle, MessageSquare, User, Calendar,
  FileText, AlertTriangle, MapPin, Download, Home, Loader2
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

type AppointmentData = {
  id: string;
  patient_nom: string;
  patient_telephone: string;
  patient_email: string;
  patient_date_naissance?: string | null;
  motif: string;
  date_heure: string;
  docteur: {
    id: string;
    nom: string;
    prenom: string;
    specialite: string;
    hopital: string;
    addresse: string;
  } | null;
};

export default function ConfirmationPage() {
  const router = useRouter();
  const [data, setData] = useState<AppointmentData | null>(null);
  const [downloading, setDownloading] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("last_appointment");
    if (!saved) {
      router.push("/");
      return;
    }
    setData(JSON.parse(saved));
  }, []);

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-navin-primary" />
      </div>
    );
  }

  const formattedDate = new Date(data.date_heure).toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
  const formattedTime = new Date(data.date_heure).toLocaleTimeString("fr-FR", {
    hour: "2-digit", minute: "2-digit",
  });

  const formattedBirthDate = data.patient_date_naissance
    ? new Date(data.patient_date_naissance + "T00:00:00").toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
    : "Non renseignée";

  const doctorLocation =
    data.docteur?.addresse ||
    data.docteur?.hopital ||
    "Non renseignée";

  const reference = `NVM-${data.id?.slice(0, 8).toUpperCase() ?? "000000"}`;

  const handleDownloadPDF = async () => {
    if (!pdfRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(pdfRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 20;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const yOffset = imgHeight < pageHeight ? (pageHeight - imgHeight) / 2 : 10;
      pdf.addImage(imgData, "PNG", 10, yOffset, imgWidth, imgHeight);
      pdf.save(`NavinMed-${reference}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">

      {/* Header */}
      <header className="bg-white border-b border-slate-100 shadow-sm">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="text-xl font-extrabold text-navin-dark tracking-tight">
            Navin<span className="text-navin-primary">Med</span>
          </Link>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-navin-light text-navin-primary border border-navin-primary/20">
            Espace Patient
          </span>
        </div>
      </header>

      <div className="container mx-auto px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">

          {/* LEFT — Main confirmation card */}
          <div className="lg:col-span-2 space-y-4">

            {/* Reference pill */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Référence du dossier</span>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-navin-light text-navin-primary border border-navin-primary/20 tracking-widest">
                {reference}
              </span>
            </div>

            {/* ── This div is what gets captured for the PDF ── */}
            <div ref={pdfRef} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

              {/* Green success banner */}
              <div className="bg-green-50 border-b border-green-100 px-8 py-6 flex flex-col items-center text-center">
                <div className="w-14 h-14 rounded-full bg-white border-2 border-green-200 flex items-center justify-center mb-4 shadow-sm">
                  <CheckCircle size={30} className="text-green-500" />
                </div>
                <h1 className="text-xl font-extrabold text-slate-800 mb-1">Demande envoyée !</h1>
                <p className="text-sm text-slate-500 max-w-md">
                  Votre demande de rendez-vous est en attente de confirmation par l'assistant médical.
                </p>
              </div>

              <div className="px-8 py-6 space-y-6">

                {/* Reference inside PDF */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Référence du dossier</span>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-600 tracking-widest">
                    {reference}
                  </span>
                </div>

                {/* SMS notice */}
                <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-blue-50 border border-blue-100">
                  <MessageSquare size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-700 mb-0.5">Vous serez contacté prochainement</p>
                    <p className="text-xs text-slate-500">
                      L'assistant médical vous contactera au{" "}
                      <span className="font-bold text-slate-700">{data.patient_telephone}</span>{" "}
                      pour confirmer ou reprogrammer votre rendez-vous.
                    </p>
                  </div>
                </div>

                {/* Details grid */}
                <div className="grid grid-cols-2 gap-4">

                  {/* Patient card */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50 overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-3 bg-white border-b border-slate-100">
                      <User size={13} className="text-slate-400" />
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">Patient</span>
                    </div>
                    <div className="px-4 py-4 space-y-3">
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Nom complet</p>
                        <p className="text-sm font-semibold text-slate-800">{data.patient_nom}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Date de naissance</p>
                        <p className="text-sm font-semibold text-slate-800">{formattedBirthDate}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Email</p>
                        <p className="text-sm font-semibold text-slate-800">{data.patient_email || "Non renseigné"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Téléphone</p>
                        <p className="text-sm font-semibold text-slate-800">{data.patient_telephone}</p>
                      </div>
                    </div>
                  </div>

                  {/* Appointment card */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50 overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-3 bg-white border-b border-slate-100">
                      <Calendar size={13} className="text-slate-400" />
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">Rendez-vous</span>
                    </div>
                    <div className="px-4 py-4 space-y-3">
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Médecin</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {data.docteur ? `Dr. ${data.docteur.prenom} ${data.docteur.nom}` : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Adresse du cabinet</p>
                        <p className="text-sm font-semibold text-slate-800">{doctorLocation}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Spécialité</p>
                        <p className="text-sm font-semibold text-slate-800">{data.docteur?.specialite ?? "—"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Date et Heure</p>
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-orange-400 flex-shrink-0" />
                          <p className="text-sm font-semibold text-slate-800">
                            {formattedDate} à {formattedTime}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Motif</p>
                        <p className="text-sm font-semibold text-slate-800">{data.motif}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Statut</p>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-600 border border-orange-200">
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                          En attente de confirmation
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer inside PDF */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <p className="text-xs text-slate-300">NavinMed — Plateforme médicale</p>
                  <p className="text-xs text-slate-300">
                    Généré le {new Date().toLocaleDateString("fr-FR")}
                  </p>
                </div>

              </div>
            </div>
            {/* ── End of PDF capture zone ── */}

            {/* Action buttons — OUTSIDE pdfRef so they don't appear in PDF */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/"
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-slate-200 bg-white text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                <Home size={16} />
                Retour à l&apos;accueil
              </Link>
              <button
                onClick={handleDownloadPDF}
                disabled={downloading}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navin-primary text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                {downloading
                  ? <Loader2 size={16} className="animate-spin" />
                  : <Download size={16} />
                }
                {downloading ? "Génération..." : "Télécharger le PDF"}
              </button>
            </div>

          </div>

          {/* RIGHT — Sidebar (unchanged) */}
          <div className="space-y-4 lg:pt-10">
            <div>
              <h2 className="text-base font-extrabold text-slate-800 mb-1">Prochaines étapes</h2>
              <p className="text-xs text-slate-400">
                Préparez votre visite en toute sérénité avec ces informations pratiques.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
                  <FileText size={17} className="text-navin-primary" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-2">Documents à apporter</p>
                  <ul className="space-y-1.5">
                    {["Carte Vitale", "Pièce d'identité", "Derniers résultats d'analyse"].map((doc) => (
                      <li key={doc} className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="w-1.5 h-1.5 rounded-full bg-navin-primary flex-shrink-0" />
                        {doc}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-orange-50 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={17} className="text-orange-400" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 mb-1">En cas d&apos;empêchement</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Merci d&apos;annuler au moins 24h à l&apos;avance pour libérer le créneau pour un autre patient.
                  </p>
                </div>
              </div>
            </div>

            {data.docteur?.addresse && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
                    <MapPin size={17} className="text-navin-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-700 mb-1">Adresse du cabinet</p>
                    <p className="text-xs text-slate-500">{data.docteur.hopital}</p>
                    <p className="text-xs text-slate-500 mb-2">{data.docteur.addresse}</p>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(doctorLocation)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-navin-primary hover:underline"
                    >
                      Voir sur la carte ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}