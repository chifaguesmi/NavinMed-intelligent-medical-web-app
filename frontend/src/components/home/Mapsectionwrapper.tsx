"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const MapSection = dynamic(() => import("./MapSection"), {
  ssr: false,
  loading: () => (
    <div
      className="rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center"
      style={{ height: "560px" }}
    >
      <div className="flex flex-col items-center gap-3 text-slate-400">
        <Loader2 size={28} className="animate-spin" />
        <p className="text-sm">Chargement de la carte…</p>
      </div>
    </div>
  ),
});

export default MapSection;