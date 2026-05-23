import Link from "next/link";

export default function Navbar() {

  return (
    <header className="bg-white shadow-sm fixed w-full z-50">
      <div className="container mx-auto px-6 py-4 flex justify-between items-center">

        <Link href="/" className="text-2xl font-bold text-navin-dark">
          Navin<span className="text-navin-primary">Med</span>
        </Link>

        <div className="hidden md:flex items-center gap-8">
          <Link href="/sign-in" className="btn-navin px-5 py-2">
            Se connecter
          </Link>
        </div>
      </div>
    </header>
  );
}