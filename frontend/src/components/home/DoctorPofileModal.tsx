"use client";

import { useEffect, useState } from "react";
import {
  X, Star, Building2, MapPin, Phone, Mail, Clock,
  Award, Calendar, ChevronLeft, ChevronRight, Loader2,
  ExternalLink, Hash, CheckCircle, Bus, Train,
} from "lucide-react";
import api from "@/lib/api";

// ─── Types ────────────────────────────────────────────────────────────────────

type DoctorProfil = {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  telephone?: string;
  specialite: string;
  hopital: string;
  addresse: string;
  experience: number;
  description?: string;
  avatar_url?: string;
  rpps?: string;
  statut: string;
};

type Avis = {
  id: string;
  nom_patient: string;
  note: number;
  created_at?: string;
};

type Disponibilite = {
  id: string;
  jour_semaine: number;
  heure_debut: string;
  heure_fin: string;
  duree_consultation: number;
};

type Creneau = { heure: string; disponible: boolean };

type Props = { docteurId: string | null; onClose: () => void };

// ─── Constants ────────────────────────────────────────────────────────────────

const JOURS       = ["Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi","Dimanche"];
const JOURS_COURT = ["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"];

const pad2 = (n: number) => String(n).padStart(2, "0");
const todayIndex = () => { const d = new Date().getDay(); return d === 0 ? 6 : d - 1; };
const todayDateStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; };

function generateSlots(debut: string, fin: string, duree: number) {
  const slots: string[] = [];
  const [dh,dm] = debut.split(":").map(Number);
  const [fh,fm] = fin.split(":").map(Number);
  let cur = dh*60+dm, end = fh*60+fm;
  while (cur+duree<=end) {
    slots.push(`${Math.floor(cur/60).toString().padStart(2,"0")}:${(cur%60).toString().padStart(2,"0")}`);
    cur+=duree;
  }
  return slots;
}

// ─── Star display ─────────────────────────────────────────────────────────────

function Stars({ note, size=14 }: { note: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(s => {
        const full = s<=Math.floor(note);
        const half = !full && s===Math.ceil(note) && note%1>=0.5;
        return (
          <div key={s} className="relative" style={{width:size,height:size}}>
            <Star size={size} className="text-slate-200 fill-slate-200 absolute inset-0"/>
            {(full||half) && (
              <div className="absolute inset-0 overflow-hidden" style={half?{width:"50%"}:{}}>
                <Star size={size} className="text-yellow-400 fill-yellow-400"/>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Rating bar ──────────────────────────────────────────────────────────────

function RatingBar({ label, count, total }: { label: string; count: number; total: number }) {
  const pct = total > 0 ? Math.round((count/total)*100) : 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="text-slate-500 w-8 flex-shrink-0">{label}★</span>
      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full bg-yellow-400 rounded-full transition-all duration-500" style={{width:`${pct}%`}}/>
      </div>
      <span className="text-slate-400 w-6 text-right">{count}</span>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function DoctorProfileModal({ docteurId, onClose }: Props) {
  const [doctor,        setDoctor]        = useState<DoctorProfil|null>(null);
  const [avis,          setAvis]          = useState<Avis[]>([]);
  const [dispos,        setDispos]        = useState<Disponibilite[]>([]);
  const [todayCreneaux, setTodayCreneaux] = useState<Creneau[]>([]);
  const [loading,       setLoading]       = useState(false);
  const [imgError,      setImgError]      = useState(false);
  const [selectedJour,  setSelectedJour]  = useState<number|null>(null);
  const [activeTab,     setActiveTab]     = useState<"infos"|"horaires"|"avis">("infos");

  useEffect(() => {
    if (!docteurId) return;
    setLoading(true); setImgError(false); setSelectedJour(null);
    setActiveTab("infos"); setTodayCreneaux([]); setAvis([]); setDispos([]);

    const today = todayIndex(), todayStr = todayDateStr();

    Promise.all([
      api.get(`/docteurs/${docteurId}`),
      api.get(`/avis/${docteurId}`).catch(()=>({data:[]})),
      api.get(`/disponibilites/docteur/${docteurId}`).catch(()=>({data:[]})),
      api.get(`/disponibilites/docteur/${docteurId}/creneaux`,{params:{date_rdv:todayStr}}).catch(()=>({data:[]})),
    ]).then(([docRes,avisRes,disposRes,creneauxRes]) => {
      setDoctor(docRes.data);
      setAvis(avisRes.data??[]);
      const disposData: Disponibilite[] = disposRes.data??[];
      setDispos(disposData);
      setTodayCreneaux(creneauxRes.data??[]);
      const hasTodayDispo = disposData.some(d=>d.jour_semaine===today);
      setSelectedJour(hasTodayDispo ? today : disposData.length>0 ? disposData[0].jour_semaine : null);
    }).catch(err=>{
      console.error(err); setDoctor(null);
    }).finally(()=>setLoading(false));
  }, [docteurId]);

  useEffect(() => {
    document.body.style.overflow = docteurId ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [docteurId]);

  if (!docteurId) return null;

  // ── Computed ───────────────────────────────────────────────────────────────
  const today          = todayIndex();
  const noteMoyenne    = avis.length>0 ? avis.reduce((s,a)=>s+a.note,0)/avis.length : 0;
  const disposParJour  = JOURS.map((_,i)=>dispos.find(d=>d.jour_semaine===i)??null);
  const dispoSelected  = selectedJour!==null ? disposParJour[selectedJour] : null;
  const todayDispo     = disposParJour[today];
  const mapsUrl        = doctor?.addresse ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(doctor.addresse)}` : null;
  const initials       = doctor ? `${doctor.prenom?.[0]??''}${doctor.nom?.[0]??''}`.toUpperCase() : '';

  // Rating distribution
  const ratingDist = [5,4,3,2,1].map(star=>({
    star, count: avis.filter(a=>Math.round(a.note)===star).length
  }));

  const handlePrendreRdv = () => {
    onClose();
    if (!doctor) return;
    const url = new URL(window.location.href);
    url.searchParams.set("specialite", doctor.specialite);
    url.searchParams.set("docteurId",  doctor.id);
    url.hash = "appointment";
    window.location.href = url.toString();
  };

  const tabs = [
    { id: "infos",    label: "Informations" },
    { id: "horaires", label: "Horaires" },
    { id: "avis",     label: `Avis${avis.length>0 ? ` (${avis.length})` : ""}` },
  ] as const;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" onClick={onClose}/>

      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-xl bg-white shadow-2xl flex flex-col"
        style={{animation:"slideInRight 0.28s cubic-bezier(.22,.68,0,1.2)"}}>

        {/* ── Top bar ── */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-white flex-shrink-0">
          <span className="text-xs font-bold text-navin-primary uppercase tracking-[0.15em]">Profil médecin</span>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition">
            <X size={15} className="text-slate-500"/>
          </button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 size={32} className="animate-spin text-navin-primary"/>
          </div>
        ) : !doctor ? (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">Médecin introuvable.</div>
        ) : (
          <>
            {/* ── Hero card ── */}
            <div className="flex-shrink-0 bg-gradient-to-br from-navin-light via-white to-white px-5 pt-5 pb-0">
              <div className="flex gap-4">
                {/* Avatar */}
                <div className="flex-shrink-0 w-20 h-20 rounded-2xl shadow-md overflow-hidden bg-navin-primary/10 flex items-center justify-center border-2 border-white">
                  {doctor.avatar_url && !imgError ? (
                    <img src={doctor.avatar_url} alt="" className="w-full h-full object-cover" onError={()=>setImgError(true)}/>
                  ) : (
                    <span className="text-2xl font-bold text-navin-primary">{initials}</span>
                  )}
                </div>

                {/* Identity */}
                <div className="flex-1 min-w-0 pt-1">
                  <h2 className="text-lg font-bold text-navin-dark leading-tight">
                    Dr. {doctor.prenom} {doctor.nom}
                  </h2>
                  <p className="text-navin-primary text-sm font-medium mt-0.5">{doctor.specialite}</p>
                  <p className="text-slate-500 text-xs mt-1 flex items-center gap-1">
                    <Building2 size={11}/> {doctor.hopital}
                  </p>

                  {/* Rating summary */}
                  {avis.length > 0 ? (
                    <div className="flex items-center gap-2 mt-2">
                      <Stars note={noteMoyenne} size={13}/>
                      <span className="text-sm font-bold text-navin-dark">{noteMoyenne.toFixed(1)}</span>
                      <span className="text-xs text-slate-400">/ 5 · {avis.length} avis</span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 mt-2">Aucun avis</p>
                  )}
                </div>
              </div>

              {/* Quick stats row */}
              <div className="grid grid-cols-3 gap-0 mt-4 border-t border-navin-primary/10">
                {[
                  { value: `${doctor.experience} ans`, label: "Expérience" },
                  { value: `${dispos.length}j/sem`, label: "Disponible" },
                  { value: avis.length > 0 ? `${noteMoyenne.toFixed(1)}/5` : "—", label: "Note" },
                ].map((stat, i) => (
                  <div key={i} className={`py-3 text-center ${i<2?"border-r border-navin-primary/10":""}`}>
                    <p className="text-base font-bold text-navin-primary">{stat.value}</p>
                    <p className="text-xs text-slate-400">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-100 -mx-5 px-5 mt-0">
                {tabs.map(tab => (
                  <button key={tab.id} onClick={()=>setActiveTab(tab.id)}
                    className={`flex-1 py-2.5 text-xs font-semibold transition border-b-2 ${
                      activeTab===tab.id
                        ? "border-navin-primary text-navin-primary"
                        : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}>
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Scrollable content ── */}
            <div className="flex-1 overflow-y-auto">

              {/* ════ TAB: INFORMATIONS ════ */}
              {activeTab==="infos" && (
                <div className="px-5 py-5 space-y-6">

                  {/* Description */}
                  {doctor.description && (
                    <div>
                      <h4 className="sec-title">Présentation</h4>
                      <p className="text-slate-600 text-sm leading-relaxed mt-2">{doctor.description}</p>
                    </div>
                  )}

                  {/* Horaires d'aujourd'hui */}
                  <div>
                    <h4 className="sec-title">Aujourd'hui — {JOURS[today]}</h4>
                    <div className="mt-2">
                      {!todayDispo ? (
                        <div className="px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 text-sm">
                          Pas de consultation aujourd'hui.
                        </div>
                      ) : todayCreneaux.length===0 ? (
                        <div className="px-4 py-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 text-sm">
                          Aucun créneau disponible aujourd'hui.
                        </div>
                      ) : (
                        <>
                          <p className="text-xs text-slate-400 mb-2">
                            {todayDispo.heure_debut.slice(0,5)} – {todayDispo.heure_fin.slice(0,5)} · {todayDispo.duree_consultation} min/consultation
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {todayCreneaux.map(c=>(
                              <span key={c.heure} className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                                c.disponible
                                  ? "bg-green-50 border-green-200 text-green-700"
                                  : "bg-slate-100 border-slate-200 text-slate-300 line-through"
                              }`}>{c.heure}</span>
                            ))}
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-400"/>disponible</span>
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-300"/>réservé</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Contact & Accès */}
                  <div>
                    <h4 className="sec-title">Contact & Accès</h4>
                    <div className="mt-3 space-y-3">

                      {/* Email */}
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
                          <Mail size={14} className="text-navin-primary"/>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wide">Email</p>
                          <a href={`mailto:${doctor.email}`} className="text-sm text-navin-primary hover:underline">{doctor.email}</a>
                        </div>
                      </div>

                      {/* Téléphone */}
                      {doctor.telephone && (
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
                            <Phone size={14} className="text-navin-primary"/>
                          </div>
                          <div>
                            <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wide">Téléphone</p>
                            <a href={`tel:${doctor.telephone}`} className="text-sm text-navin-primary hover:underline">{doctor.telephone}</a>
                          </div>
                        </div>
                      )}

                      {/* Adresse */}
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0 mt-0.5">
                          <MapPin size={14} className="text-navin-primary"/>
                        </div>
                        <div className="flex-1">
                          <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wide">Adresse</p>
                          <p className="text-sm text-slate-700">{doctor.addresse}</p>
                          <p className="text-xs text-slate-500">{doctor.hopital}</p>
                          {mapsUrl && (
                            <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 mt-1.5 text-xs text-navin-primary bg-navin-light px-2.5 py-1 rounded-full hover:bg-navin-primary hover:text-white transition">
                              <ExternalLink size={10}/> Voir sur Maps
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Expérience */}
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-navin-light flex items-center justify-center flex-shrink-0">
                          <Award size={14} className="text-navin-primary"/>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400 uppercase font-semibold tracking-wide">Expérience</p>
                          <p className="text-sm text-slate-700">{doctor.experience} ans d'expérience</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Informations légales */}
                  {doctor.rpps && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <h4 className="sec-title mb-2">Informations légales</h4>
                      <div className="flex items-center gap-2 text-sm text-slate-500">
                        <Hash size={13} className="text-slate-400"/>
                        <span>Numéro RPPS :</span>
                        <span className="font-mono text-slate-700 text-xs">{doctor.rpps}</span>
                      </div>
                    </div>
                  )}

                </div>
              )}

              {/* ════ TAB: HORAIRES ════ */}
              {activeTab==="horaires" && (
                <div className="px-5 py-5 space-y-5">
                  <div>
                    <h4 className="sec-title">Horaires d'ouverture</h4>
                    <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 overflow-hidden">
                      {JOURS.map((jour,i)=>{
                        const dispo = disposParJour[i];
                        const isToday = i===today;
                        return (
                          <div key={i} className={`flex items-center justify-between px-4 py-2.5 text-sm ${
                            isToday ? "bg-navin-light" : "bg-white hover:bg-slate-50"
                          }`}>
                            <span className={`font-medium ${isToday?"text-navin-primary":"text-slate-700"}`}>
                              {jour}{isToday && <span className="ml-1.5 text-[10px] bg-navin-primary text-white px-1.5 py-0.5 rounded-full">Aujourd'hui</span>}
                            </span>
                            {dispo ? (
                              <span className={`text-sm ${isToday?"text-navin-primary font-semibold":"text-slate-500"}`}>
                                {dispo.heure_debut.slice(0,5)} – {dispo.heure_fin.slice(0,5)}
                              </span>
                            ) : (
                              <span className="text-slate-300 text-xs italic">Fermé</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Day picker + créneaux */}
                  {dispos.length>0 && (
                    <div>
                      <h4 className="sec-title">Créneaux par jour</h4>
                      <div className="flex gap-1.5 flex-wrap mt-3">
                        {JOURS.map((_,i)=>{
                          const hasDispo=disposParJour[i]!==null;
                          const isSel=selectedJour===i;
                          const isToday=i===today;
                          return (
                            <button key={i} disabled={!hasDispo} onClick={()=>setSelectedJour(i)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border ${
                                isSel ? "bg-navin-primary text-white border-navin-primary shadow-sm"
                                : hasDispo ? "bg-white text-slate-700 border-slate-200 hover:border-navin-primary hover:text-navin-primary"
                                : "bg-slate-50 text-slate-200 border-slate-100 cursor-not-allowed"
                              }`}>
                              {JOURS_COURT[i]}{isToday&&<span className="ml-0.5 opacity-60">•</span>}
                            </button>
                          );
                        })}
                      </div>

                      {dispoSelected && (
                        <div className="mt-4 p-4 rounded-xl bg-navin-light border border-navin-primary/10">
                          <div className="flex items-center gap-2 text-navin-dark text-sm font-semibold mb-1">
                            <Clock size={13} className="text-navin-primary"/>
                            {JOURS[selectedJour!]}
                            {selectedJour===today && <span className="text-xs font-normal text-navin-primary">(aujourd'hui)</span>}
                          </div>
                          <p className="text-xs text-slate-500 mb-3">
                            {dispoSelected.heure_debut.slice(0,5)} – {dispoSelected.heure_fin.slice(0,5)} · {dispoSelected.duree_consultation} min/consultation
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {generateSlots(dispoSelected.heure_debut, dispoSelected.heure_fin, dispoSelected.duree_consultation).map(slot=>(
                              <span key={slot} className="px-2.5 py-1 rounded-lg bg-white border border-navin-primary/20 text-navin-primary text-xs font-medium">{slot}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ════ TAB: AVIS ════ */}
              {activeTab==="avis" && (
                <div className="px-5 py-5">
                  {avis.length===0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-300">
                      <Star size={40} className="mb-3"/>
                      <p className="text-sm font-medium">Aucun avis pour ce médecin</p>
                    </div>
                  ) : (
                    <div className="space-y-5">

                      {/* ── Résumé global ── */}
                      <div className="p-4 rounded-2xl bg-navin-light border border-navin-primary/10 flex gap-5 items-center">
                        {/* Big score */}
                        <div className="text-center flex-shrink-0">
                          <p className="text-4xl font-black text-navin-primary leading-none">{noteMoyenne.toFixed(1)}</p>
                          <Stars note={noteMoyenne} size={14}/>
                          <p className="text-xs text-slate-400 mt-1">{avis.length} avis</p>
                        </div>
                        {/* Distribution bars */}
                        <div className="flex-1 space-y-1.5">
                          {ratingDist.map(({star,count})=>(
                            <RatingBar key={star} label={String(star)} count={count} total={avis.length}/>
                          ))}
                        </div>
                      </div>

                      {/* ── Liste (anonymous) ── */}
                      <div className="space-y-3">
                        {avis.map((a, idx) => (
                          <div key={a.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-semibold text-slate-500">Avis #{idx+1}</span>
                              <Stars note={a.note} size={13}/>
                            </div>
                            {a.created_at && (
                              <p className="text-xs text-slate-400">
                                {new Date(a.created_at).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"})}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>

                    </div>
                  )}
                </div>
              )}

            </div>

            {/* ── Sticky CTA ── */}
            <div className="flex-shrink-0 border-t border-slate-100 px-5 py-4 bg-white">
              <button onClick={handlePrendreRdv}
                className="btn-navin w-full justify-center flex items-center gap-2 text-sm font-semibold">
                <Calendar size={15}/>
                Prendre rendez-vous
              </button>
            </div>
          </>
        )}
      </div>

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(110%); }
          to   { transform: translateX(0); }
        }
        .sec-title {
          font-size: 0.7rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: #94a3b8;
        }
      `}</style>
    </>
  );
}