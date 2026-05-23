import { APP_NAME } from "@/lib/constants";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function ConfidentialitePage() {
    return (
        <main className="container mx-auto px-6 py-24 max-w-3xl">
            <h1 className="text-3xl font-bold text-navin-dark mb-2">
                Politique de Confidentialité & RGPD
            </h1>
            <p className="text-slate-400 text-sm mb-10">
                Dernière mise à jour : Avril 2026
            </p>

            <section className="space-y-8 text-slate-600 text-sm leading-relaxed">

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        1. Responsable du traitement
                    </h2>
                    <p>
                        {APP_NAME} est responsable du traitement de vos données personnelles.
                        Nous nous engageons à protéger votre vie privée conformément au
                        Règlement Général sur la Protection des Données (RGPD).
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        2. Données collectées
                    </h2>
                    <p>Nous collectons les données suivantes :</p>
                    <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>Nom, prénom, adresse e-mail, numéro de téléphone</li>
                        <li>Informations de santé liées à vos rendez-vous médicaux</li>
                        <li>Données de connexion et d'utilisation de la plateforme</li>
                    </ul>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        3. Finalité du traitement
                    </h2>
                    <p>Vos données sont utilisées pour :</p>
                    <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>Gérer vos rendez-vous médicaux</li>
                        <li>Vous envoyer des confirmations et rappels de rendez-vous</li>
                        <li>Assurer la communication entre patients et médecins</li>
                        <li>Améliorer nos services</li>
                    </ul>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        4. Durée de conservation
                    </h2>
                    <p>
                        Vos données sont conservées pendant une durée de <strong>3 ans</strong> après
                        votre dernière activité sur la plateforme, conformément aux obligations légales
                        applicables aux données de santé.
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        5. Vos droits
                    </h2>
                    <p>Conformément au RGPD, vous disposez des droits suivants :</p>
                    <ul className="list-disc list-inside mt-2 space-y-1">
                        <li>Droit d'accès à vos données</li>
                        <li>Droit de rectification</li>
                        <li>Droit à l'effacement (droit à l'oubli)</li>
                        <li>Droit à la portabilité de vos données</li>
                        <li>Droit d'opposition au traitement</li>
                    </ul>
                    <p className="mt-2">
                        Pour exercer ces droits, contactez-nous à :{" "}
                        <span className="text-navin-primary font-medium">
                            navinmed2026@gmail.com
                        </span>
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        6. Sécurité des données
                    </h2>
                    <p>
                        Nous mettons en œuvre des mesures techniques et organisationnelles
                        appropriées pour protéger vos données contre tout accès non autorisé,
                        perte ou divulgation.
                    </p>
                </div>

            </section>
            <div className="mt-12">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-navin-primary hover:text-navin-secondary transition text-sm font-medium"
                >
                    <ArrowLeft size={16} />
                    Retour à l'accueil
                </Link>
            </div>
        </main>
    );
}