import { APP_NAME } from "@/lib/constants";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CguPage() {
    return (
        <main className="container mx-auto px-6 py-24 max-w-3xl">
            <h1 className="text-3xl font-bold text-navin-dark mb-2">
                Conditions Générales d'Utilisation
            </h1>
            <p className="text-slate-400 text-sm mb-10">
                Dernière mise à jour : Avril 2026
            </p>

            <section className="space-y-8 text-slate-600 text-sm leading-relaxed">

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        1. Présentation de la plateforme
                    </h2>
                    <p>
                        {APP_NAME} est une plateforme numérique permettant aux patients de
                        prendre rendez-vous avec des médecins spécialisés. L'utilisation de
                        la plateforme implique l'acceptation pleine et entière des présentes CGU.
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        2. Accès à la plateforme
                    </h2>
                    <p>
                        L'accès à {APP_NAME} est réservé aux personnes majeures. Pour utiliser
                        l'ensemble des fonctionnalités, vous devez créer un compte avec des
                        informations exactes et à jour.
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        3. Prise de rendez-vous
                    </h2>
                    <p>
                        {APP_NAME} facilite la mise en relation entre patients et médecins.
                        Nous ne sommes pas responsables des actes médicaux réalisés lors des
                        consultations. En cas d'annulation, veuillez prévenir au moins
                        <strong> 24 heures à l'avance</strong>.
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        4. Responsabilités
                    </h2>
                    <p>
                        {APP_NAME} s'engage à assurer la disponibilité de la plateforme.
                        Cependant, nous ne pouvons être tenus responsables en cas
                        d'interruption de service, d'erreurs techniques ou de force majeure.
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        5. Propriété intellectuelle
                    </h2>
                    <p>
                        Tous les éléments de la plateforme {APP_NAME} (logo, design, contenu)
                        sont protégés par le droit de la propriété intellectuelle. Toute
                        reproduction sans autorisation est interdite.
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        6. Modification des CGU
                    </h2>
                    <p>
                        {APP_NAME} se réserve le droit de modifier les présentes CGU à tout
                        moment. Les utilisateurs seront informés de tout changement significatif
                        par e-mail ou via la plateforme.
                    </p>
                </div>

                <div>
                    <h2 className="text-lg font-semibold text-navin-dark mb-2">
                        7. Contact
                    </h2>
                    <p>
                        Pour toute question relative aux présentes CGU, contactez-nous à :{" "}
                        <span className="text-navin-primary font-medium">
                            navinmed2026@gmail.com
                        </span>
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