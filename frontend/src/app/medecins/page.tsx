"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import api from "@/lib/api";
import {
  User, Building2, Loader2, ArrowLeft, Star, MapPin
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
};

const REGIONS = [
  "Tunis", "Ariana", "Ben Arous", "Manouba", "Nabeul", "Zaghouan",
  "Bizerte", "Béja", "Jendouba", "Le Kef", "Siliana", "Sousse",
  "Monastir", "Mahdia", "Sfax", "Kairouan", "Kasserine", "Sidi Bouzid",
  "Gabès", "Médenine", "Tataouine", "Gafsa", "Tozeur", "Kébili",
];

type SortKey = "nom" | "avis" | "experience";
type SortOrder = "asc" | "desc";

/* 🔥 NORMALISATION (clé pour corriger recherche + filtres) */
const normalize = (str: string = "") =>
  str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // enlève accents
    .trim();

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
          className={
            i <= Math.round(value)
              ? "text-amber-400 fill-amber-400"
              : "text-slate-300"
          }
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

  /* 🔥 FILTRAGE + RECHERCHE + TRI CORRIGÉS */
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
          (selectedRegion ? region === normalize(selectedRegion) : true)
        );
      })
      .sort((a, b) => {
        let A: number | string = "";
        let B: number | string = "";

        if (sortKey === "nom") {
          A = normalize(`${a.nom} ${a.prenom}`);
          B = normalize(`${b.nom} ${b.prenom}`);
        }

        if (sortKey === "avis") {
          A = a.moyenne_avis ?? 0;
          B = b.moyenne_avis ?? 0;
        }

        if (sortKey === "experience") {
          A = a.experience ?? 0;
          B = b.experience ?? 0;
        }

        if (typeof A === "string") {
          return sortOrder === "asc"
            ? A.localeCompare(B as string)
            : (B as string).localeCompare(A);
        }

        return sortOrder === "asc"
          ? (A as number) - (B as number)
          : (B as number) - (A as number);
      });

  }, [doctors, search, selectedSpecialite, selectedRegion, sortKey, sortOrder]);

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
              {specialites.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>

            <select
              value={selectedRegion}
              onChange={(e) => setSelectedRegion(e.target.value)}
              className="select-navin min-w-[160px]"
            >
              <option value="">Région</option>
              {REGIONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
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
            <p className="text-sm text-slate-500 mb-4">
              {filtered.length} médecin(s) trouvé(s)
            </p>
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

                <div className="flex justify-center mb-4 cursor-pointer"
                  onClick={() => setProfileId(doc.id)}>
                  <DoctorAvatar doctor={doc} />
                </div>

                <div className="text-center flex-1">
                  <h3 className="font-bold text-navin-dark text-lg">
                    Dr. {doc.prenom} {doc.nom}
                  </h3>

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

                  <p className="text-xs text-slate-400 mt-1">
                    {doc.experience} ans d'expérience
                  </p>

                  <StarRating value={doc.moyenne_avis} />
                </div>

                <button
                  onClick={() => setProfileId(doc.id)}
                  className="btn-navin-outline mt-4"
                >
                  Voir profil
                </button>

                <Link href="/#appointment" className="btn-navin mt-2 text-center">
                  Prendre rendez-vous
                </Link>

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

      <DoctorProfileModal
        docteurId={profileId}
        onClose={() => setProfileId(null)}
      />
    </>
  );
}