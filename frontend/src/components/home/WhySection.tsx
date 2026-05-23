import { ShieldCheck, UserCheck, Clock } from "lucide-react";

export default function WhySection() {
  return (
    <section id="why" className="bg-white py-24">
      <div className="container mx-auto px-6 text-center">

        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-16">
          Pourquoi <span className="text-navin-primary">NavinMed</span> ?
        </h2>

        <div className="grid md:grid-cols-3 gap-12">

          <div className="card-navin flex flex-col items-center">
            <div className="bg-navin-light text-navin-primary p-4 rounded-full mb-6">
              <ShieldCheck size={32} />
            </div>

            <h3 className="text-xl font-semibold mb-3 text-navin-dark">
              100% Sécurisé
            </h3>

            <p className="text-slate-600 max-w-xs">
              Vos données et consultations sont totalement confidentielles
              et protégées selon les normes médicales.
            </p>
          </div>

          <div className="card-navin flex flex-col items-center">
            <div className="bg-navin-light text-navin-primary p-4 rounded-full mb-6">
              <UserCheck size={32} />
            </div>

            <h3 className="text-xl font-semibold mb-3 text-navin-dark">
              Médecins Certifiés
            </h3>

            <p className="text-slate-600 max-w-xs">
              Tous nos médecins sont qualifiés et expérimentés
              dans leurs domaines de spécialité.
            </p>
          </div>

          <div className="card-navin flex flex-col items-center">
            <div className="bg-navin-light text-navin-primary p-4 rounded-full mb-6">
              <Clock size={32} />
            </div>

            <h3 className="text-xl font-semibold mb-3 text-navin-dark">
              Accès 24/7
            </h3>

            <p className="text-slate-600 max-w-xs">
              Consultez quand vous le souhaitez, où que vous soyez,
              en toute flexibilité.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
}
