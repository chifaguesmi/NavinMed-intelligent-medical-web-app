"use client";

import { useState } from "react";
import {
  History, Filter, Check, X, Clock, Calendar,
  Phone, Mail, User, CheckCircle, XCircle, AlertCircle,
} from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────────────
export type Status = "confirmed" | "pending" | "canceled";

export type RdvEvent = {
  id: string;
  dayIndex: number;
  date: Date;
  start: number;
  duration: number;
  title: string;
  subtitle: string;
  status: Status;
  phone?: string;
  email?: string;
  dateCreation?: Date;
  dateConfirmation?: Date;
  dateAnnulation?: Date;
  motifAnnulation?: string;
};

// ── Constants ──────────────────────────────────────────────────────────────────
const MONTHS_FR     = ["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
const DAYS_LONG_FR  = ["dimanche","lundi","mardi","mercredi","jeudi","vendredi","samedi"];
const DAYS_SHORT_FR = ["dim","lun","mar","mer","jeu","ven","sam"];

const STATUS_BADGE_BG: Record<Status, string> = {
  confirmed: "bg-green-100 text-green-700 border-green-200",
  pending:   "bg-orange-100 text-orange-700 border-orange-200",
  canceled:  "bg-red-100 text-red-700 border-red-200",
};
const STATUS_LABEL: Record<Status, string> = {
  confirmed: "Confirmé",
  pending:   "En attente",
  canceled:  "Annulé",
};

// ── Helpers ────────────────────────────────────────────────────────────────────
function format(d: Date, token: string): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = d.getDate(), month = d.getMonth(), year = d.getFullYear(), dow = d.getDay();
  return token
    .replace("EEEE", DAYS_LONG_FR[dow]).replace("EEE", DAYS_SHORT_FR[dow].slice(0, 3))
    .replace("MMMM", MONTHS_FR[month]).replace("MMM", MONTHS_FR[month].slice(0, 3))
    .replace("yyyy", String(year)).replace("MM", pad(month + 1))
    .replace("dd", pad(day)).replace("d", String(day));
}

function parseDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return new Date(dateStr + "T12:00:00");
  if (!dateStr.endsWith("Z") && !dateStr.includes("+")) return new Date(dateStr + "Z");
  return new Date(dateStr);
}

function formatDateTime(dateStr?: string): string {
  if (!dateStr) return "";
  const d = parseDate(dateStr);
  const now = new Date();
  const isToday_ = d.toDateString() === now.toDateString();
  const heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (isToday_) return `Aujourd'hui à ${heure}`;
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) + ` à ${heure}`;
}

// ── Sub-components ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`px-2 py-1 rounded-full text-xs border ${STATUS_BADGE_BG[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

// ── Props ──────────────────────────────────────────────────────────────────────
interface HistoriqueViewProps {
  events: RdvEvent[];
  statusFilter: Status | "all";
  setStatusFilter: (s: Status | "all") => void;
  onStatusChange: (id: string, status: Status) => void;
}

// ── Component ──────────────────────────────────────────────────────────────────
export default function HistoriqueView({
  events,
  statusFilter,
  setStatusFilter,
  onStatusChange,
}: HistoriqueViewProps) {
  const [searchQuery, setSearchQuery] = useState("");


  const filteredHistory = [...events]
    .filter((e) => statusFilter === "all" || e.status === statusFilter)
    .filter((e) => searchQuery.trim() === "" || e.title.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="bg-white rounded-xl shadow-sm p-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="flex items-center gap-2 text-slate-900 text-xl">
            <History className="w-5 h-5" /> Historique des rendez-vous
          </h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Nom du patient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 text-sm w-52"
              />
            </div>
            <Filter className="w-4 h-4 text-slate-500" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 text-sm"
            >
              <option value="all">Tous les statuts</option>
              <option value="confirmed">Confirmés</option>
              <option value="pending">En attente</option>
              <option value="canceled">Annulés</option>
            </select>
          </div>
        </div>

        {/* Liste */}
        <div className="space-y-3">
          {filteredHistory.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Aucun rendez-vous trouvé</p>
            </div>
          ) : (
            filteredHistory.map((evt) => (
              <div key={evt.id} className="border border-slate-200 rounded-lg p-4 hover:border-blue-800 transition-colors">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                      <User className="w-5 h-5 text-blue-800" />
                    </div>
                    <div>
                      <p className="text-slate-900 font-medium">{evt.title}</p>
                      <p className="text-sm text-slate-500 flex items-center gap-1 mt-1">
                        <Calendar className="w-3 h-3" />
                        {format(evt.date, "dd MMMM yyyy")} à {String(Math.floor(evt.start)).padStart(2, "0")}:{evt.start % 1 === 0 ? "00" : "30"}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={evt.status} />
                </div>

                <div className="ml-13 space-y-1">
                  <p className="text-sm text-slate-600"><span className="text-slate-400">Motif : </span>{evt.subtitle}</p>
                  {evt.phone && <p className="text-sm text-slate-600 flex items-center gap-2"><Phone className="w-3 h-3" />{evt.phone}</p>}
                  {evt.email && <p className="text-sm text-slate-600 flex items-center gap-2"><Mail className="w-3 h-3" />{evt.email}</p>}

                  <div className="mt-3 pt-3 border-t border-slate-100 space-y-1.5">
                    {evt.dateCreation && (
                      <p className="text-xs text-slate-500 flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span className="text-slate-400">Reçu le :</span>
                        <span className="font-medium text-slate-600">{formatDateTime(evt.dateCreation.toISOString())}</span>
                      </p>
                    )}
                    {evt.status === "confirmed" && evt.dateConfirmation && (
                      <p className="text-xs flex items-center gap-1.5">
                        <CheckCircle className="w-3 h-3 text-green-500" />
                        <span className="text-slate-400">Confirmé le :</span>
                        <span className="font-medium text-green-600">{formatDateTime(evt.dateConfirmation.toISOString())}</span>
                      </p>
                    )}
                    {evt.status === "canceled" && (
                      <>
                        {evt.dateAnnulation && (
                          <p className="text-xs flex items-center gap-1.5">
                            <XCircle className="w-3 h-3 text-red-400" />
                            <span className="text-slate-400">Annulé le :</span>
                            <span className="font-medium text-red-500">{formatDateTime(evt.dateAnnulation.toISOString())}</span>
                          </p>
                        )}
                        {evt.motifAnnulation && (
                          <div className="flex items-start gap-1.5 px-3 py-2 rounded-lg bg-red-50 border border-red-100">
                            <AlertCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                            <p className="text-xs text-red-600">
                              <span className="font-semibold">Motif d'annulation : </span>{evt.motifAnnulation}
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {evt.status === "pending" && (
                  <div className="flex gap-2 mt-4">
                    <button onClick={() => onStatusChange(evt.id, "confirmed")}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700">
                      <Check className="w-4 h-4" /> Confirmer
                    </button>
                    <button onClick={() => onStatusChange(evt.id, "canceled")}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700">
                      <X className="w-4 h-4" /> Refuser
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Stats footer */}
        <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-slate-200">
          <div className="text-center">
            <div className="text-2xl text-green-600">{events.filter((e) => e.status === "confirmed").length}</div>
            <div className="text-sm text-slate-500 mt-1">Confirmés</div>
          </div>
          <div className="text-center">
            <div className="text-2xl text-orange-600">{events.filter((e) => e.status === "pending").length}</div>
            <div className="text-sm text-slate-500 mt-1">En attente</div>
          </div>
          <div className="text-center">
            <div className="text-2xl text-red-600">{events.filter((e) => e.status === "canceled").length}</div>
            <div className="text-sm text-slate-500 mt-1">Annulés</div>
          </div>
        </div>
      </div>
    </div>
  );
}