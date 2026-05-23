import type { DoctorProfile } from "@/types/patient";

export function pickFirst(...values: Array<string | number | null | undefined>) {
  return values.find(
    (value) => value !== undefined && value !== null && `${value}`.trim() !== ""
  );
}

export function calculateAge(dateNaissance?: string) {
  if (!dateNaissance) return null;

  const birthDate = new Date(dateNaissance);

  if (Number.isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return age;
}

export function buildDoctorProfile(data: any): DoctorProfile {
  const docteur = data?.docteur || data?.doctor || data;

  return {
    id:
      data?.user_id ||
      data?.id ||
      data?.docteur_id ||
      docteur?.id ||
      data?.utilisateur?.id,

    nom: data?.nom || docteur?.nom || data?.utilisateur?.nom,
    prenom: data?.prenom || docteur?.prenom || data?.utilisateur?.prenom,
    email: data?.email || docteur?.email || data?.utilisateur?.email,

    specialite: data?.specialite || docteur?.specialite,

    rpps:
      data?.rpps ||
      data?.numero_rpps ||
      docteur?.rpps ||
      docteur?.numero_rpps,

    ville:
      data?.ville ||
      data?.region ||
      docteur?.ville ||
      docteur?.region,

    adresse:
      data?.adresse ||
      data?.addresse ||
      docteur?.adresse ||
      docteur?.addresse,

    etablissement:
      data?.etablissement ||
      data?.cabinet ||
      docteur?.etablissement ||
      docteur?.cabinet,

    signature_url:
      data?.signature_url ||
      data?.signature ||
      data?.signature_path ||
      data?.signature_medecin ||
      docteur?.signature_url ||
      docteur?.signature ||
      docteur?.signature_path ||
      docteur?.signature_medecin,

    cachet_url:
      data?.cachet_url ||
      data?.cachet ||
      data?.cachet_path ||
      data?.cachet_medecin ||
      docteur?.cachet_url ||
      docteur?.cachet ||
      docteur?.cachet_path ||
      docteur?.cachet_medecin,
  };
}

export function mergeDefinedDoctorProfile(
  base: DoctorProfile,
  extra: DoctorProfile
) {
  const merged: DoctorProfile = { ...base };

  Object.entries(extra).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      (merged as any)[key] = value;
    }
  });

  return merged;
}

export function EmptyValue({ text = "Non renseigné" }: { text?: string }) {
  return <span className="text-slate-300 italic text-xs">{text}</span>;
}