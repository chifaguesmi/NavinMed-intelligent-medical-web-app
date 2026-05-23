"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import HeroSection from "@/components/home/HeroSection";
import WhySection from "@/components/home/WhySection";
import StatsSection from "@/components/home/StatsSection";
import AppointmentSection from "@/components/home/AppointmentSection";
import MapSection from "@/components/home/MapSection";
import DoctorsSection from "@/components/home/DoctorsSection";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const sections = document.querySelectorAll("section[id]");

    const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        router.replace(`/#${entry.target.id}`, { scroll: false });
      }
    });
  },
  {
    threshold: 0,
    rootMargin: "-50% 0px -50% 0px", // only triggers when section crosses the middle of the screen
  }
);
    sections.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, [router]);

  return (
    <>
      <Header />
      <main className="pt-[72px]">
        <HeroSection />
        <WhySection />
        <StatsSection />
        <DoctorsSection />
        <AppointmentSection />
        <MapSection />
      </main>
      <Footer />
    </>
  );
}
