"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import api from "@/lib/api";
import {
  User, Building2, Loader2, ArrowLeft, Star, MapPin, X
} from "lucide-react";
import DoctorProfileModal from "@/components/home/DoctorPofileModal";

type Doctor = {
  id: string;
  nom: string;
  prenom: string;
  specialite: string;
  hopital: string;
  experience: number;
  moyenne_avis?: number;
  region?: string;
  avatar_url?: string;
  ordre?: string;
};

type AvisModal = {
  docteurId: string;
  nomDocteur: string;
} | null;

const REGIONS = [
  "Tunis", "Ariana", "Ben Arous", "Manouba", "Nabeul", "Zaghouan",
  "Bizerte", "Béja", "Jendouba", "Le Kef", "Siliana", "Sousse",
  "Monastir", "Mahdia", "Sfax", "Kairouan", "Kasserine", "Sidi Bouzid",
  "Gabès", "Médenine", "Tataouine", "Gafsa", "Tozeur", "Kébili",
];

type SortKey = "nom" | "avis" | "experience";
type SortOrder = "asc" | "desc";

const normalize = (str: string = "") =>
  str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

function DoctorAvatar({ doctor }: { doctor: Doctor }) {
  const [imgError, setImgError] = useState(false);
  const initials = `${doctor.prenom?.[0] ?? ""}${doctor.nom?.[0] ?? ""}`.toUpperCase();

  return (
    <div className="w-24 h-24 rounded-full border-4 border-white shadow-md overflow-hidden bg-navin-light flex items-center justify-center">
      {doctor.avatar_url && !imgError ? (
        <img
          src={doctor.avatar_url}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <span className="text-2xl font-bold text-navin-primary">{initials}</span>
      )}
    </div>
  );
}

function StarRating({ value }: { value?: number }) {
  if (!value) return <span className="text-xs text-slate-400">Pas encore d'avis</span>;

  return (
    <div className="flex items-center gap-1 justify-center mt-2">
      {[1, 2, 3, 4, 5].map(i => (
        <Star
          key={i}
          size={13}
          className={i <= Math.round(value) ? "text-amber-400 fill-amber-400" : "text-slate-300"}
        />
      ))}
      <span className="text-xs text-slate-500 ml-1">{value.toFixed(1)}</span>
    </div>
  );
}

export default function MedecinsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedSpecialite, setSelectedSpecialite] = useState("");
  const [selectedRegion, setSelectedRegion] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("nom");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [profileId, setProfileId] = useState<string | null>(null);
  const [specialites, setSpecialites] = useState<string[]>([]);

  // ── Avis Modal state ──
  const [avisModal, setAvisModal] = useState<AvisModal>(null);
  const [nomPatient, setNomPatient] = useState("");
  const [noteSelectionnee, setNoteSelectionnee] = useState(0);
  const [noteHover, setNoteHover] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    api.get("/docteurs")
      .then(res => {
        setDoctors(res.data);
        const unique = [...new Set<string>(
          res.data.map((d: Doctor) => d.specialite).filter(Boolean)
        )].sort();
        setSpecialites(unique);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const searchNorm = normalize(search);
    return doctors
      .filter(doc => {
        const fullName = normalize(`${doc.prenom} ${doc.nom}`);
        const specialite = normalize(doc.specialite);
        const region = normalize(doc.region || "");
        return (
          (searchNorm === "" ||
            fullName.includes(searchNorm) ||
            specialite.includes(searchNorm) ||
            doc.hopital?.toLowerCase().includes(search.toLowerCase())
          ) &&
          (selectedSpecialite ? doc.specialite === selectedSpecialite : true) &&
          (selectedRegion ? normalize(doc.ordre || "") === normalize(selectedRegion) : true)
        );
      })
      .sort((a, b) => {
        let A: number | string = "";
        let B: number | string = "";
        if (sortKey === "nom") { A = normalize(`${a.nom} ${a.prenom}`); B = normalize(`${b.nom} ${b.prenom}`); }
        if (sortKey === "avis") { A = a.moyenne_avis ?? 0; B = b.moyenne_avis ?? 0; }
        if (sortKey === "experience") { A = a.experience ?? 0; B = b.experience ?? 0; }
        if (typeof A === "string") return sortOrder === "asc" ? A.localeCompare(B as string) : (B as string).localeCompare(A);
        return sortOrder === "asc" ? (A as number) - (B as number) : (B as number) - (A as number);
      });
  }, [doctors, search, selectedSpecialite, selectedRegion, sortKey, sortOrder]);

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
    <>
      <Header />

      <main className="pt-[72px] bg-slate-50 min-h-screen">

        {/* HERO */}
        <div className="bg-navin-light py-16 text-center">
          <h1 className="text-4xl font-bold text-navin-dark mb-2">Nos Médecins</h1>
          <p className="text-slate-500">Trouvez facilement votre spécialiste</p>
        </div>

        <div className="container mx-auto px-6 py-10">

          {/* FILTRES */}
          <div className="flex flex-wrap gap-3 mb-6 items-center">
            <input
              type="text"
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-navin min-w-[220px]"
            />
            <select
              value={selectedSpecialite}
              onChange={(e) => setSelectedSpecialite(e.target.value)}
              className="select-navin min-w-[180px]"
            >
              <option value="">Spécialité</option>
              {specialites.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="select-navin min-w-[160px]"
            >
              <option value="">Région</option>
              {REGIONS.map((r) => <option key={r}>{r}</option>)}
            </select>
            <select
              value={`${sortKey}-${sortOrder}`}
              onChange={(e) => {
                const [key, order] = e.target.value.split("-");
                setSortKey(key as SortKey);
                setSortOrder(order as SortOrder);
              }}
              className="select-navin min-w-[180px]"
            >
              <option value="nom-asc">Nom A→Z</option>
              <option value="nom-desc">Nom Z→A</option>
              <option value="avis-desc">Meilleurs avis</option>
              <option value="experience-desc">Plus expérimentés</option>
            </select>
          </div>

          {/* RESULT */}
          {!loading && (
            <p className="text-sm text-slate-500 mb-4">{filtered.length} médecin(s) trouvé(s)</p>
          )}

          {/* LOADING */}
          {loading && (
            <div className="flex justify-center py-20">
              <Loader2 className="animate-spin text-navin-primary" />
            </div>
          )}

          {/* EMPTY */}
          {!loading && filtered.length === 0 && (
            <div className="text-center py-20 text-slate-400">
              <User size={40} className="mx-auto mb-3" />
              Aucun résultat
            </div>
          )}

          {/* GRID */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map(doc => (
              <div key={doc.id} className="card-navin flex flex-col hover:shadow-xl hover:-translate-y-1 transition">

                <div className="flex justify-center mb-4 cursor-pointer" onClick={() => setProfileId(doc.id)}>
                  <DoctorAvatar doctor={doc} />
                </div>

                <div className="text-center flex-1">
                  <h3 className="font-bold text-navin-dark text-lg">Dr. {doc.prenom} {doc.nom}</h3>
                  <span className="inline-block mt-2 px-3 py-1 rounded-full bg-navin-light text-navin-primary text-xs">
                    {doc.specialite}
                  </span>
                  <div className="flex justify-center gap-2 text-sm text-slate-500 mt-3">
                    <Building2 size={14} /> {doc.hopital}
                  </div>
                  {doc.region && (
                    <div className="flex justify-center text-xs text-slate-400 mt-1">
                      <MapPin size={12} /> {doc.region}
                    </div>
                  )}
                  <p className="text-xs text-slate-400 mt-1">{doc.experience} ans d'expérience</p>
                  <StarRating value={doc.moyenne_avis} />
                </div>

                <button onClick={() => setProfileId(doc.id)} className="btn-navin-outline mt-4 w-full">
                  Voir profil
                </button>

                <button
                  onClick={() => {
                    localStorage.setItem("rdv_gouvernorat", doc.ordre || "");
                    window.location.href = `/?specialite=${encodeURIComponent(doc.specialite)}&docteurId=${doc.id}#appointment`;
                  }}
                  className="btn-navin mt-2 w-full text-center"
                >
                  Prendre rendez-vous
                </button>

                <button
                  onClick={() => setAvisModal({ docteurId: doc.id, nomDocteur: `Dr. ${doc.prenom} ${doc.nom}` })}
                  className="btn-navin-outline mt-2 w-full text-center"
                >
                  Laisser un avis
                </button>

              </div>
            ))}
          </div>

          <div className="text-center mt-10">
            <Link href="/" className="flex justify-center items-center gap-2 text-navin-primary">
              <ArrowLeft size={16} /> Retour
            </Link>
          </div>

        </div>
      </main>

      <Footer />

      <DoctorProfileModal docteurId={profileId} onClose={() => setProfileId(null)} />

      {/* ── Avis Modal ── */}
      {avisModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md mx-4">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-navin-dark">Noter {avisModal.nomDocteur}</h3>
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
                        className={`cursor-pointer transition-colors ${star <= (noteHover || noteSelectionnee) ? "text-yellow-400 fill-yellow-400" : "text-slate-200 fill-slate-200"}`}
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
                  className="btn-navin w-full justify-center mt-2 disabled:opacity-40"
                >
                  {submitting ? <Loader2 size={16} className="animate-spin" /> : "Envoyer mon avis"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

    </>
  );
}

