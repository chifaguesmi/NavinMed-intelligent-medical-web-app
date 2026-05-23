"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import SidebarAssistante from "@/components/layout/SidebarAssistante";
import NotificationPanel from "@/components/ui/NotificationPanel";
import {
  User, Phone, Mail, MapPin, Briefcase, Camera,
  Save, ArrowLeft, CheckCircle2, XCircle,
  Eye, EyeOff, Lock
} from "lucide-react";
import MessagesPanel from "@/components/ui/MessagesPanel";
import { assistantService } from "@/services/assistant.service";
import api from "@/lib/api";

type Profile = {
  prenom: string; nom: string; email: string;
  specialite: string; telephone: string; adresse: string;
  motDePasseActuel: string; motDePasse: string; confirmMotDePasse: string;
  photoUrl: string;
};

const EMPTY: Profile = {
  prenom: "", nom: "", email: "", specialite: "",
  telephone: "", adresse: "", motDePasseActuel: "",
  motDePasse: "", confirmMotDePasse: "", photoUrl: "",
};

export default function AssistantModifierProfilePage() {
  const router = useRouter();
  const [form, setForm] = useState<Profile>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Profile, string>>>({});
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showCPwd, setShowCPwd] = useState(false);
  const [assistantId, setAssistantId] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");

  const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

  const toAbsolutePhotoUrl = (url?: string): string => {
    if (!url) return "";
    if (url.startsWith("blob:")) return url;
    if (url.startsWith("http://") || url.startsWith("https://")) return url;
    return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
  };

  useEffect(() => {
    const fetchProfil = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
        if (!storedUser?.user_id) return;
        setAssistantId(storedUser.user_id);

        const data = await assistantService.getProfil(storedUser.user_id);
        setForm((prev) => ({
          ...prev,
          prenom: data.prenom || "",
          nom: data.nom || "",
          email: data.email || "",
          specialite: data.specialite || "",
          telephone: data.telephone || "",
          adresse: data.adresse || "",
        }));

        const rawPhotoUrl = data?.avatar_url || data?.photo_url || data?.photoUrl || "";
        const absolutePhotoUrl = toAbsolutePhotoUrl(rawPhotoUrl);
        const withCache = absolutePhotoUrl ? `${absolutePhotoUrl}?t=${Date.now()}` : "";
        setForm((prev) => ({ ...prev, photoUrl: withCache }));
        setPhotoPreview(withCache);
      } catch (error) {
        console.error("Erreur chargement profil:", error);
      }
    };
    fetchProfil();
  }, []);

  useEffect(() => {
    return () => {
      if (photoPreview && photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
    };
  }, [photoPreview]);

  const set = (key: keyof Profile, val: string) => {
    setForm((p) => ({ ...p, [key]: val }));
    setErrors((p) => ({ ...p, [key]: "" }));
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrors((p) => ({ ...p, photoUrl: "Veuillez sélectionner une image valide." }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrors((p) => ({ ...p, photoUrl: "La taille maximale autorisée est 2 Mo." }));
      return;
    }
    if (photoPreview && photoPreview.startsWith("blob:")) URL.revokeObjectURL(photoPreview);
    const previewUrl = URL.createObjectURL(file);
    setPhotoFile(file);
    setPhotoPreview(previewUrl);
    setErrors((p) => ({ ...p, photoUrl: "" }));
  };

  const validate = () => {
    const e: Partial<Record<keyof Profile, string>> = {};
    if (!form.prenom.trim()) e.prenom = "Le prénom est requis.";
    if (!form.nom.trim()) e.nom = "Le nom est requis.";
    if (!form.email.trim()) e.email = "L'email est requis.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = "Format invalide.";
    if (form.motDePasse) {
      if (!form.motDePasseActuel.trim()) e.motDePasseActuel = "Veuillez entrer votre mot de passe actuel.";
      if (form.motDePasse.length < 8) e.motDePasse = "Minimum 8 caractères.";
      if (form.motDePasse !== form.confirmMotDePasse) e.confirmMotDePasse = "Les mots de passe ne correspondent pas.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const convertToJpeg = (file: File): Promise<File> => {
    return new Promise((resolve) => {
      const img = document.createElement("img");
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        canvas.getContext("2d")?.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (blob) {
            resolve(new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }));
          } else {
            resolve(file);
          }
        }, "image/jpeg", 0.9);
      };
      img.src = url;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      setSaving(true);
      let finalPhotoUrl = form.photoUrl;

      // 1. Mise à jour infos profil
      await assistantService.updateProfil(assistantId, {
        nom: form.nom,
        prenom: form.prenom,
        specialite: form.specialite,
        telephone: form.telephone,
        adresse: form.adresse,
      });

      // 2. Mise à jour email
      if (form.email) {
        await api.put("/auth/me", { email: form.email });
      }

      // 3. Upload photo
      if (photoFile) {
        const formData = new FormData();
        const convertedPhoto = await convertToJpeg(photoFile);
        formData.append("photo", convertedPhoto);

        const photoResponse = await api.post(
          `/assistants/${assistantId}/photo`,
          formData,
          { headers: { "Content-Type": "multipart/form-data" } }
        );

        const rawPhotoUrl = photoResponse?.data?.avatar_url || photoResponse?.data?.photo_url || photoResponse?.data?.photoUrl || "";
        if (rawPhotoUrl) {
          const bust = Date.now();
          finalPhotoUrl = `${toAbsolutePhotoUrl(rawPhotoUrl)}?t=${bust}`;
        }

        setPhotoPreview(finalPhotoUrl);
        setForm((prev) => ({ ...prev, photoUrl: finalPhotoUrl }));
        setPhotoFile(null);
      }

      // 4. Changement mot de passe
      if (form.motDePasse) {
        await api.post("/auth/change-password", {
          ancien_mot_de_passe: form.motDePasseActuel,
          nouveau_mot_de_passe: form.motDePasse,
          confirmation: form.confirmMotDePasse,
        });
      }

      // 5. Mettre à jour localStorage
      const storedUser = JSON.parse(localStorage.getItem("user") || "{}");
      const updatedUser = {
        ...storedUser,
        nom: form.nom,
        prenom: form.prenom,
        email: form.email,
        photoUrl: finalPhotoUrl || storedUser.avatar_url || storedUser.photoUrl,
        avatar_url: finalPhotoUrl || storedUser.avatar_url || storedUser.photoUrl,
      };
      localStorage.setItem("user", JSON.stringify(updatedUser));

      // Dispatch après écriture localStorage
      setTimeout(() => {
        window.dispatchEvent(new Event("avatar-updated"));
      }, 50);

      setSaved(true);
      setTimeout(() => {
        setSaved(false);
        router.push("/assistant/profil");
      }, 1800);

    } catch (error: any) {
      console.error("Erreur mise à jour profil:", error);
      const detail = error?.response?.data?.detail;
      const status = error?.response?.status;
      const url = error?.config?.url || "";

      if (detail === "Ancien mot de passe incorrect" || (status === 401 && url.includes("/auth/change-password"))) {
        setErrors((p) => ({ ...p, motDePasseActuel: "Mot de passe actuel incorrect." }));
        return;
      }
      if (url.includes("/photo")) {
        setErrors((p) => ({ ...p, photoUrl: "Impossible de mettre à jour la photo de profil." }));
      }
    } finally {
      setSaving(false);
    }
  };

  const passwordStrength = [
    form.motDePasse.length >= 8,
    /[A-Z]/.test(form.motDePasse),
    /[0-9]/.test(form.motDePasse),
    /[^A-Za-z0-9]/.test(form.motDePasse),
  ].filter(Boolean).length;

  const initials = `${form.prenom[0] || ""}${form.nom[0] || ""}`.toUpperCase();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <SidebarAssistante />

      {saved && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-xl shadow-lg border bg-green-50 border-green-200 text-green-800">
          <CheckCircle2 size={18} className="text-green-500 flex-shrink-0" />
          <p className="text-sm font-medium">Profil mis à jour ! Redirection...</p>
        </div>
      )}

      <main className="ml-60 flex-1 p-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push("/assistant/profil")}
              className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors">
              <ArrowLeft size={16} className="text-slate-500" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-navin-dark">Modifier le profil</h1>
              <p className="text-slate-400 text-sm mt-0.5">Mettez à jour vos informations</p>
            </div>
          </div>
          <NotificationPanel />
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-3 gap-6">

            {/* Colonne 1 — Photo + Identité */}
            <div className="space-y-6">
              <div className="card-navin flex flex-col items-center gap-4 py-8">
                <div className="relative">
                  <div className="w-24 h-24 rounded-2xl bg-navin-light overflow-hidden flex items-center justify-center border border-slate-200">
                    {photoPreview ? (
                      <img
                        key={photoPreview}
                        src={photoPreview}
                        alt="Photo de profil"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = "none";
                        }}
                      />
                    ) : (
                      <span className="text-3xl font-bold text-navin-primary">{initials}</span>
                    )}
                  </div>
                  <label className="absolute -bottom-2 -right-2 w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center cursor-pointer hover:bg-slate-50 transition-colors shadow-sm">
                    <Camera size={16} className="text-slate-500" />
                    <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
                  </label>
                </div>

                {errors.photoUrl && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1">
                    <XCircle size={11} /> {errors.photoUrl}
                  </p>
                )}
                {photoFile && (
                  <p className="text-xs text-blue-500 mt-1 flex items-center gap-1">
                    <CheckCircle2 size={11} /> Nouvelle photo sélectionnée
                  </p>
                )}

                <div className="text-center">
                  <p className="font-bold text-slate-700">{form.prenom} {form.nom}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Assistant médical · {form.specialite}</p>
                </div>
              </div>

              <div className="card-navin">
                <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                  <User size={15} className="text-navin-primary" /> Identité
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="label-navin">Prénom</label>
                    <div className="relative">
                      <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input type="text" value={form.prenom} placeholder="Votre prénom"
                        onChange={(e) => set("prenom", e.target.value)}
                        className={`input-navin pl-9 ${errors.prenom ? "border-red-400" : ""}`} />
                    </div>
                    {errors.prenom && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><XCircle size={11} /> {errors.prenom}</p>}
                  </div>
                  <div>
                    <label className="label-navin">Nom</label>
                    <div className="relative">
                      <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input type="text" value={form.nom} placeholder="Votre nom"
                        onChange={(e) => set("nom", e.target.value)}
                        className={`input-navin pl-9 ${errors.nom ? "border-red-400" : ""}`} />
                    </div>
                    {errors.nom && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><XCircle size={11} /> {errors.nom}</p>}
                  </div>
                </div>
              </div>
            </div>

            {/* Colonne 2 — Contact + MDP */}
            <div className="space-y-6">
              <div className="card-navin">
                <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                  <Phone size={15} className="text-navin-primary" /> Informations de contact
                </h3>
                <div className="space-y-4">
                  {[
                    { key: "email" as keyof Profile, label: "Email", icon: Mail, type: "email", placeholder: "votre@email.com" },
                    { key: "telephone" as keyof Profile, label: "Téléphone", icon: Phone, type: "text", placeholder: "Ex: 0612345678" },
                    { key: "adresse" as keyof Profile, label: "Adresse", icon: MapPin, type: "text", placeholder: "Votre adresse" },
                    { key: "specialite" as keyof Profile, label: "Spécialité", icon: Briefcase, type: "text", placeholder: "Ex: Cardiologie" },
                  ].map(({ key, label, icon: Icon, type, placeholder }) => (
                    <div key={key}>
                      <label className="label-navin">{label}</label>
                      <div className="relative">
                        <Icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input type={type} value={form[key]} placeholder={placeholder}
                          onChange={(e) => set(key, e.target.value)}
                          className={`input-navin pl-9 ${errors[key] ? "border-red-400" : ""}`} />
                      </div>
                      {errors[key] && <p className="text-xs text-red-500 mt-1 flex items-center gap-1"><XCircle size={11} /> {errors[key]}</p>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="card-navin">
                <h3 className="font-bold text-navin-dark text-sm mb-4 flex items-center gap-2">
                  <Lock size={15} className="text-navin-primary" /> Changer le mot de passe
                  <span className="text-slate-400 font-normal text-xs ml-1">(optionnel)</span>
                </h3>
                <div className="space-y-4">
                  {[
                    { key: "motDePasseActuel" as keyof Profile, label: "Mot de passe actuel", show: showPwd, toggle: () => setShowPwd(!showPwd), placeholder: "Votre mot de passe actuel" },
                    { key: "motDePasse" as keyof Profile, label: "Nouveau mot de passe", show: showNew, toggle: () => setShowNew(!showNew), placeholder: "Minimum 8 caractères" },
                    { key: "confirmMotDePasse" as keyof Profile, label: "Confirmer le mot de passe", show: showCPwd, toggle: () => setShowCPwd(!showCPwd), placeholder: "Répétez le mot de passe" },
                  ].map(({ key, label, show, toggle, placeholder }) => (
                    <div key={key}>
                      <label className="label-navin">{label}</label>
                      <div className="relative">
                        <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input type={show ? "text" : "password"} placeholder={placeholder}
                          value={form[key]} onChange={(e) => set(key, e.target.value)}
                          className={`input-navin pl-9 pr-10 ${errors[key] ? "border-red-400" : ""}`} />
                        <button type="button" onClick={toggle} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                          {show ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                      {key === "motDePasse" && form.motDePasse.length > 0 && (
                        <div className="flex gap-1 mt-2">
                          {[...Array(4)].map((_, i) => (
                            <div key={i} className={`h-1 flex-1 rounded-full ${i < passwordStrength
                              ? passwordStrength < 2 ? "bg-red-400" : passwordStrength < 4 ? "bg-orange-400" : "bg-green-500"
                              : "bg-slate-100"}`} />
                          ))}
                        </div>
                      )}
                      {errors[key] && <p className="text-xs text-red-500 mt-1">{errors[key]}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Colonne 3 — Actions */}
            <div className="space-y-6">
              <div className="card-navin bg-navin-light border-0">
                <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                  Vérifiez vos informations avant d'enregistrer.
                </p>
                <div className="space-y-2">
                  <button type="submit" disabled={saving}
                    className="btn-navin w-full flex items-center gap-2 justify-center">
                    <Save size={15} />
                    {saving ? "Enregistrement..." : "Enregistrer les modifications"}
                  </button>
                  <button type="button" onClick={() => router.push("/assistant/profil")}
                    className="btn-navin-outline w-full flex items-center gap-2 justify-center text-sm">
                    Annuler
                  </button>
                </div>
              </div>
            </div>

          </div>
        </form>
      </main>
      <MessagesPanel />
    </div>
  );
}










