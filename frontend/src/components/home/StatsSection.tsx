export default function StatsSection() {
  return (
    <section id="stats" className="bg-navin-light py-20">
      <div className="container mx-auto px-6">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center">

          <div>
            <h3 className="text-4xl md:text-5xl font-bold text-navin-dark mb-3">
              15K+
            </h3>
            <p className="text-slate-600 text-lg">
              Patients Satisfaits
            </p>
          </div>

          <div>
            <h3 className="text-4xl md:text-5xl font-bold text-navin-dark mb-3">
              150K+
            </h3>
            <p className="text-slate-600 text-lg">
              Consultations Réalisées
            </p>
          </div>

          <div>
            <h3 className="text-4xl md:text-5xl font-bold text-navin-dark mb-3">
              98%
            </h3>
            <p className="text-slate-600 text-lg">
              Taux de Satisfaction
            </p>
          </div>

        </div>

      </div>
    </section>
  );
}
