"use client";

import { Search, Bell, Settings } from "lucide-react";

export default function Topbar() {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
      <div className="flex items-center gap-4 px-6 py-4 lg:px-10">
        <div className="hidden w-[260px] lg:block" />

        <div className="flex flex-1 items-center gap-4">
          <div className="relative w-full max-w-[620px]">
            <input
              className="input-navin pr-10"
              placeholder="Rechercher patient, dossier..."
            />
            <Search
              size={18}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
          </div>

          <div className="ml-auto flex items-center gap-3">
            <button className="rounded-lg p-2 hover:bg-slate-100">
              <Bell size={18} />
            </button>
            <button className="rounded-lg p-2 hover:bg-slate-100">
              <Settings size={18} />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
