"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { User, Building2, ArrowRight, Loader2, Star, X, ChevronLeft, ChevronRight } from "lucide-react";
import api from "@/lib/api";
import DoctorProfileModal from "@/components/home/DoctorPofileModal"; // ← adjust path

type Doctor = {
  id: string;
  nom: string;
  prenom: string;
  specialite: string;
  hopital: string;
  avatar_url?: string;
  statut?: string;
  note_moyenne?: number;
  nombre_avis?: number;
};

type AvisModal = {
  docteurId: string;
  nomDocteur: string;
} | null;

export default function DoctorsSection() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [avisModal, setAvisModal] = useState<AvisModal>(null);
  const [nomPatient, setNomPatient] = useState("");
  const [noteSelectionnee, setNoteSelectionnee] = useState(0);
  const [noteHover, setNoteHover] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // ── NEW: profile modal state ─────────────────────────────────────────────
  const [profileDocteurId, setProfileDocteurId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);

  const updateScrollButtons = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };

  const scrollLeft = () => scrollRef.current?.scrollBy({ left: -440, behavior: "smooth" });
  const scrollRight = () => scrollRef.current?.scrollBy({ left: 440, behavior: "smooth" });

  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const response = await api.get("/docteurs");
        const accepted = (response.data as Doctor[]).filter(
          (doc) => !doc.statut || doc.statut === "ACCEPTE"
        );
        const doctorsWithAvis = await Promise.all(
          accepted.map(async (doc) => {
            try {
              const avisRes = await api.get(`/avis/${doc.id}`);
              const avis = avisRes.data;
              const note_moyenne = avis.length > 0
                ? avis.reduce((sum: number, a: any) => sum + a.note, 0) / avis.length
                : 0;
              return { ...doc, note_moyenne, nombre_avis: avis.length };
            } catch {
              return { ...doc, note_moyenne: 0, nombre_avis: 0 };
            }
          })
        );
        doctorsWithAvis.sort((a, b) => {
          const noteDiff = (b.note_moyenne ?? 0) - (a.note_moyenne ?? 0);
          if (noteDiff !== 0) return noteDiff;
          return (b.nombre_avis ?? 0) - (a.nombre_avis ?? 0);
        });
        setDoctors(doctorsWithAvis);
      } catch (err) {
        console.error("Failed to fetch doctors:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDoctors();
  }, []);

  useEffect(() => {
    if (!loading) setTimeout(updateScrollButtons, 100);
  }, [loading, doctors]);

  const handleSubmitAvis = async () => {
    if (!nomPatient.trim() || noteSelectionnee === 0 || !avisModal) return;
    setSubmitting(true);
    try {
      await api.post("/avis", {
        docteur_id: avisModal.docteurId,
        nom_patient: nomPatient,
        note: noteSelectionnee,
      });
      setSuccessMsg("Merci pour votre avis !");
      setTimeout(() => {
        setAvisModal(null);
        setNomPatient("");
        setNoteSelectionnee(0);
        setSuccessMsg("");
      }, 2000);
    } catch {
      setSuccessMsg("Erreur lors de l'envoi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="doctor" className="bg-white py-20">
      <div className="container mx-auto px-6">

        {/* Header */}
        <div className="flex items-end justify-between mb-12">
          <div>
            <span className="text-navin-primary text-sm font-semibold uppercase tracking-wider">
              Notre équipe
            </span>
            <h2 className="text-3xl font-bold text-navin-dark mt-2">
              Nos médecins spécialisés
            </h2>
            <p className="text-slate-500 mt-2 max-w-lg">
              Des professionnels de santé certifiés et expérimentés à votre service.
            </p>
          </div>
          <Link href="/medecins"
            className="btn-navin-outline px-5 py-2.5 items-center gap-2 hidden md:flex">
            Voir tous les médecins
            <ArrowRight size={16} />
          </Link>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="flex justify-center items-center py-16">
            <Loader2 size={32} className="animate-spin text-navin-primary" />
          </div>
        )}

        {/* Carousel */}
        {!loading && doctors.length > 0 && (
          <div className="relative">

            {canScrollLeft && (
              <button
                onClick={scrollLeft}
                className="absolute -left-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-navin-primary hover:bg-navin-light transition"
              >
                <ChevronLeft size={20} />
              </button>
            )}

            {canScrollRight && (
              <button
                onClick={scrollRight}
                className="absolute -right-5 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-navin-primary hover:bg-navin-light transition"
              >
                <ChevronRight size={20} />
              </button>
            )}

            <div
              ref={scrollRef}
              onScroll={updateScrollButtons}
              className="flex gap-6 overflow-x-auto pb-4 cursor-grab active:cursor-grabbing select-none scrollbar-hide"
              onMouseDown={(e) => {
                const el = scrollRef.current;
                if (!el) return;
                let startX = e.pageX - el.offsetLeft;
                let scrollLeftPos = el.scrollLeft;
                const onMove = (e: MouseEvent) => {
                  el.scrollLeft = scrollLeftPos - (e.pageX - el.offsetLeft - startX) * 1.5;
                };
                const onUp = () => {
                  window.removeEventListener("mousemove", onMove);
                  window.removeEventListener("mouseup", onUp);
                  updateScrollButtons();
                };
                window.addEventListener("mousemove", onMove);
                window.addEventListener("mouseup", onUp);
              }}
            >
              {doctors.map((doctor) => (
                <div key={doctor.id} className="card-navin flex flex-col flex-shrink-0 w-[410px]">

                  {/* ── Avatar — cliquable pour ouvrir le profil ── */}
                  <div
                    className="flex justify-center mb-4 cursor-pointer group"
                    onClick={() => setProfileDocteurId(doctor.id)}
                  >
                    <div className="w-24 h-24 rounded-full border-4 border-white shadow-md overflow-hidden bg-navin-light flex items-center justify-center ring-2 ring-transparent group-hover:ring-navin-primary transition">
                      {doctor.avatar_url ? (
                        <img
                          src={doctor.avatar_url}
                          alt={`Dr. ${doctor.prenom} ${doctor.nom}`}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                            const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                            if (fallback) fallback.style.display = "flex";
                          }}
                        />
                      ) : null}
                      <span
                        className="text-2xl font-bold text-navin-primary"
                        style={{ display: doctor.avatar_url ? "none" : "flex" }}
                      >
                        {doctor.prenom?.[0]}{doctor.nom?.[0]}
                      </span>
                    </div>
                  </div>

                  {/* Info — nom cliquable aussi */}
                  <div className="text-center flex-1">
                    <h3
                      className="font-bold text-navin-dark text-lg cursor-pointer hover:text-navin-primary transition"
                      onClick={() => setProfileDocteurId(doctor.id)}
                    >
                      Dr. {doctor.prenom} {doctor.nom}
                    </h3>
                    <span className="inline-block mt-2 px-3 py-1 rounded-full bg-navin-light text-navin-primary text-xs font-medium">
                      {doctor.specialite}
                    </span>
                    <div className="flex items-center justify-center gap-2 mt-3 text-slate-500 text-sm">
                      <Building2 size={14} className="text-navin-primary flex-shrink-0" />
                      <span>{doctor.hopital}</span>
                    </div>

                    {/* Étoiles */}
                    <div className="flex items-center justify-center gap-1 mt-3">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const note = doctor.note_moyenne ?? 0;
                        const full = star <= Math.floor(note);
                        const half = !full && star === Math.ceil(note) && note % 1 >= 0.5;
                        return (
                          <div key={star} className="relative w-4 h-4">
                            <Star size={16} className="text-slate-200 fill-slate-200 absolute inset-0" />
                            {(full || half) && (
                              <div className={half ? "overflow-hidden w-1/2 absolute inset-0" : "absolute inset-0"}>
                                <Star size={16} className="text-yellow-400 fill-yellow-400" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <span className="text-xs text-slate-400 ml-1">
                        {doctor.note_moyenne && doctor.note_moyenne > 0
                          ? doctor.note_moyenne.toFixed(1)
                          : "Aucun avis"}
                      </span>
                    </div>
                  </div>

                  {/* Buttons */}
                  <button
                    onClick={() => setProfileDocteurId(doctor.id)}
                    className="btn-navin-outline w-full justify-center mt-4 text-sm"
                  >
                    Voir le profil
                  </button>

                  <button
                    onClick={() => {
                      localStorage.setItem("rdv_gouvernorat", doctor.ordre || "");
                      window.location.href = `/?specialite=${encodeURIComponent(doctor.specialite)}&docteurId=${doctor.id}#appointment`;
                    }}
                    className="btn-navin w-full justify-center mt-2 text-sm">
                    Prendre rendez-vous
                  </button>

                  <button
                    onClick={() => setAvisModal({ docteurId: doctor.id, nomDocteur: `Dr. ${doctor.prenom} ${doctor.nom}` })}
                    className="btn-navin-outline w-full justify-center mt-2 text-sm">
                    Laisser un avis
                  </button>

                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!loading && doctors.length === 0 && (
          <div className="text-center py-16 text-slate-400">
            <User size={40} className="mx-auto mb-3 text-slate-300" />
            <p className="font-medium">Aucun médecin disponible pour le moment.</p>
          </div>
        )}

        {/* Mobile see all */}
        <div className="flex justify-center mt-8 md:hidden">
          <Link href="/medecins" className="btn-navin-outline px-6 py-2.5 flex items-center gap-2">
            Voir tous les médecins
            <ArrowRight size={16} />
          </Link>
        </div>

      </div>

      {/* ── Avis Modal ── */}
      {avisModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-navin-dark">
                Noter {avisModal.nomDocteur}
              </h3>
              <button onClick={() => { setAvisModal(null); setNomPatient(""); setNoteSelectionnee(0); setSuccessMsg(""); }}>
                <X size={20} className="text-slate-400 hover:text-slate-600" />
              </button>
            </div>
            {successMsg ? (
              <p className="text-center text-green-600 font-medium py-4">{successMsg}</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1 block">Votre prénom</label>
                  <input
                    type="text"
                    placeholder="Ex: Sarah"
                    value={nomPatient}
                    onChange={(e) => setNomPatient(e.target.value)}
                    className="input-navin w-full"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-2 block">Votre note</label>
                  <div className="flex gap-2 justify-center">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={32}
                        className={`cursor-pointer transition-colors ${star <= (noteHover || noteSelectionnee)
                          ? "text-yellow-400 fill-yellow-400"
                          : "text-slate-200 fill-slate-200"
                          }`}
                        onMouseEnter={() => setNoteHover(star)}
                        onMouseLeave={() => setNoteHover(0)}
                        onClick={() => setNoteSelectionnee(star)}
                      />
                    ))}
                  </div>
                </div>
                <button
                  onClick={handleSubmitAvis}
                  disabled={!nomPatient.trim() || noteSelectionnee === 0 || submitting}
                  className="btn-navin w-full justify-center mt-2 disabled:opacity-40">
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : "Envoyer mon avis"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Doctor Profile Modal ── */}
      <DoctorProfileModal
        docteurId={profileDocteurId}
        onClose={() => setProfileDocteurId(null)}
      />

    </section>
  );
}