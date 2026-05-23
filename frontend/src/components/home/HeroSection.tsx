import Image from "next/image";
import Link from "next/link";

export default function HeroSection() {
  return (
    <section className="bg-navin-light pt-24 pb-20">
      <div className="container mx-auto px-6 grid md:grid-cols-2 gap-12 items-center">

        <div>
          <h1 className="text-4xl md:text-5xl font-bold leading-tight mb-6">
            <span className="text-navin-dark">
              Connectez-vous à votre
            </span>{" "}
            <span className="text-navin-primary">
              bien-être
            </span>
          </h1>

          <p className="text-slate-600 text-lg mb-8 max-w-lg">
            Prenez rendez-vous avec des médecins spécialisés et recevez
            des soins de qualité en toute simplicité.
          </p>

          <div className="flex flex-wrap gap-4">
            <Link href="#appointment" className="btn-navin px-6 py-3">
              Prendre un rendez-vous
            </Link>

            <Link href="/sign-in" className="btn-navin-outline px-6 py-3">
              Espace Médecin
            </Link>
          </div>
        </div>

        <div className="relative w-full h-[350px] md:h-[450px]">
          <Image
            src="/images/picture.jpg"
            alt="Consultation médicale"
            fill
            className="object-cover rounded-3xl shadow-xl"
            priority
          />
        </div>

      </div>
    </section>
  );
}
