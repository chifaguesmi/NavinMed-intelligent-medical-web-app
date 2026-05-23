"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle,
  Download,
  FileText,
  Home,
  Loader2,
  MapPin,
  MessageSquare,
  User,
  XCircle,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import api from "@/lib/api";

type AppointmentStatus = "EN_ATTENTE" | "CONFIRME" | "ANNULE" | string;

type AppointmentData = {
  id: string;
  patient_nom: string;
  patient_telephone?: string | null;
  patient_email?: string | null;
  patient_date_naissance?: string | null;
  docteur_nom: string;
  docteur_id?: string;
  date_heure: string;
  motif?: string | null;
  statut?: AppointmentStatus;
  telephone_assistante?: string | null;
  adresse?: string | null;
  message_annulation?: string | null;
};

function getAppointmentStatus(statut?: string) {
  const normalized = (statut || "EN_ATTENTE").toUpperCase();

  if (normalized === "CONFIRME" || normalized === "APPROUVE" || normalized === "APPROUVÉ") {
    return {
      title: "Rendez-vous confirmé",
      description:
        "Votre rendez-vous a été confirmé. Veuillez imprimer cette confirmation et la présenter le jour de votre visite.",
      pill: "Confirmé",
      bannerClass: "bg-green-50 border-green-100",
      iconClass: "text-green-500 border-green-200",
      dotClass: "bg-green-500",
      pillClass: "bg-green-50 text-green-600 border-green-200",
      dateDotClass: "bg-green-500",
      noticeTitle: "Confirmation envoyée",
      noticeText: "Les informations de confirmation ont été envoyées par SMS.",
      icon: "success",
    };
  }

  if (normalized === "ANNULE" || normalized === "ANNULÉ") {
    return {
      title: "Rendez-vous annulé",
      description:
        "Ce rendez-vous a été annulé. Pour plus d'informations, veuillez contacter l'assistante médicale.",
      pill: "Annulé",
      bannerClass: "bg-red-50 border-red-100",
      iconClass: "text-red-500 border-red-200",
      dotClass: "bg-red-500",
      pillClass: "bg-red-50 text-red-600 border-red-200",
      dateDotClass: "bg-red-500",
      noticeTitle: "Rendez-vous annulé",
      noticeText: "Ce rendez-vous n'est plus actif. Contactez l'assistante si vous souhaitez le reprogrammer.",
      icon: "error",
    };
  }

  return {
    title: "Demande envoyée !",
    description:
      "Votre demande de rendez-vous est en attente de confirmation par l'assistant médical.",
    pill: "En attente de confirmation",
    bannerClass: "bg-green-50 border-green-100",
    iconClass: "text-green-500 border-green-200",
    dotClass: "bg-orange-400",
    pillClass: "bg-orange-50 text-orange-600 border-orange-200",
    dateDotClass: "bg-orange-400",
    noticeTitle: "Vous serez contacté prochainement",
    noticeText:
      "L'assistant médical vous contactera pour confirmer ou reprogrammer votre rendez-vous.",
    icon: "success",
  };
}

export default function ConfirmationRdvPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token;

  const [data, setData] = useState<AppointmentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [downloading, setDownloading] = useState(false);
  const pdfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchAppointment = async () => {
      if (!token) return;

      setLoading(true);
      setErrorMessage("");

      try {
        const response = await api.get(`/rendez-vous/info-token/${token}`);
        setData(response.data);
      } catch (error: any) {
        const detail = error?.response?.data?.detail;
        setErrorMessage(
          typeof detail === "string"
            ? detail
            : "Lien de confirmation invalide ou rendez-vous introuvable."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAppointment();
  }, [token]);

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

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-navin-primary" />
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-100 shadow-sm">
          <div className="container mx-auto px-6 h-16 flex items-center justify-between">
            <Link href="/" className="text-xl font-extrabold text-navin-dark tracking-tight">
              Navin<span className="text-navin-primary">Med</span>
            </Link>
            <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-red-50 text-red-600 border border-red-100">
              Lien invalide
            </span>
          </div>
        </header>

        <div className="container mx-auto px-6 py-20 flex justify-center">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8 max-w-lg text-center">
            <div className="w-14 h-14 rounded-full bg-red-50 border border-red-100 flex items-center justify-center mx-auto mb-4">
              <XCircle size={28} className="text-red-500" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-800 mb-2">
              Confirmation introuvable
            </h1>
            <p className="text-sm text-slate-500 mb-6">{errorMessage}</p>
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navin-primary text-white text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              <Home size={16} />
              Retour à l'accueil
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const formattedDate = new Date(data.date_heure).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const formattedTime = new Date(data.date_heure).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const formattedBirthDate = data.patient_date_naissance
    ? new Date(data.patient_date_naissance).toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "Non renseignée";

  const reference = `NVM-${data.id?.slice(0, 8).toUpperCase() ?? "000000"}`;
  const statusUi = getAppointmentStatus(data.statut);
  const assistantPhone = data.telephone_assistante || "Non renseigné";
  const doctorLocation = data.adresse || "Non renseignée";

  return (
    <div className="min-h-screen bg-slate-50">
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
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Référence du dossier</span>
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-navin-light text-navin-primary border border-navin-primary/20 tracking-widest">
                {reference}
              </span>
            </div>

            <div ref={pdfRef} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className={`${statusUi.bannerClass} border-b px-8 py-6 flex flex-col items-center text-center`}>
                <div className={`w-14 h-14 rounded-full bg-white border-2 ${statusUi.iconClass} flex items-center justify-center mb-4 shadow-sm`}>
                  {statusUi.icon === "error" ? (
                    <XCircle size={30} className="text-red-500" />
                  ) : (
                    <CheckCircle size={30} className="text-green-500" />
                  )}
                </div>
                <h1 className="text-xl font-extrabold text-slate-800 mb-1">{statusUi.title}</h1>
                <p className="text-sm text-slate-500 max-w-md">{statusUi.description}</p>
              </div>

              <div className="px-8 py-6 space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400">Référence du dossier</span>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-600 tracking-widest">
                    {reference}
                  </span>
                </div>

                <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-blue-50 border border-blue-100">
                  <MessageSquare size={16} className="text-blue-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-700 mb-0.5">
                      {statusUi.noticeTitle}
                    </p>
                    <p className="text-xs text-slate-500">
                      {statusUi.noticeText} Pour annuler ou modifier le rendez-vous, appelez l'assistante au{" "}
                      <span className="font-bold text-slate-700">{assistantPhone}</span>.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-3 bg-white border-b border-slate-100">
                      <User size={13} className="text-slate-400" />
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                        Patient
                      </span>
                    </div>
                    <div className="px-4 py-4 space-y-3">
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Nom complet</p>
                        <p className="text-sm font-semibold text-slate-800">{data.patient_nom || "—"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Date de naissance</p>
                        <p className="text-sm font-semibold text-slate-800">{formattedBirthDate}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Email</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {data.patient_email || "Non renseigné"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Téléphone</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {data.patient_telephone || "Non renseigné"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-slate-50 overflow-hidden">
                    <div className="flex items-center gap-2 px-4 py-3 bg-white border-b border-slate-100">
                      <Calendar size={13} className="text-slate-400" />
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                        Rendez-vous
                      </span>
                    </div>
                    <div className="px-4 py-4 space-y-3">
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Médecin</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {data.docteur_nom || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Adresse du cabinet</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {doctorLocation}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Date et Heure</p>
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${statusUi.dateDotClass} flex-shrink-0`} />
                          <p className="text-sm font-semibold text-slate-800">
                            {formattedDate} à {formattedTime}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Motif</p>
                        <p className="text-sm font-semibold text-slate-800">
                          {data.motif || "Consultation"}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-400 mb-0.5">Statut</p>
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusUi.pillClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusUi.dotClass}`} />
                          {statusUi.pill}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <p className="text-xs text-slate-300">NavinMed — Plateforme médicale</p>
                  <p className="text-xs text-slate-300">
                    Généré le {new Date().toLocaleDateString("fr-FR")}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/"
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-slate-200 bg-white text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                <Home size={16} />
                Retour à l'accueil
              </Link>
              <button
                onClick={handleDownloadPDF}
                disabled={downloading}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-navin-primary text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                {downloading ? "Génération..." : "Télécharger le PDF"}
              </button>
            </div>
          </div>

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
                    {["Pièce d'identité", "Anciennes ordonnances", "Derniers résultats d'analyse"].map((doc) => (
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
                  <p className="text-sm font-bold text-slate-700 mb-1">En cas d'empêchement</p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Pour annuler ou modifier ce rendez-vous, veuillez appeler l'assistante au{" "}
                    <span className="font-bold text-slate-700">{assistantPhone}</span>.
                  </p>
                </div>
              </div>
            </div>

            {data.adresse && (
              <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
                    <MapPin size={17} className="text-navin-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-700 mb-1">Adresse du cabinet</p>
                    <p className="text-xs text-slate-500 mb-2">{data.adresse}</p>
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
