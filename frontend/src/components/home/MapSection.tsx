"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  MapPin, Loader2, X, Search, ZoomIn, ZoomOut,
  Layers, Navigation2, AlertCircle,
} from "lucide-react";
import type { Map as LeafletMap, Marker, Circle } from "leaflet";
import api from "@/lib/api";

interface Doctor {
  id: string;
  nom: string;
  prenom: string;
  specialite: string;
  note_moyenne?: number;
  avatar_url?: string | null;
  adresse?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
}

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

const MAP_STYLES = {
  voyager: {
    label: "Carte",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attr: '&copy; <a href="https://carto.com/">CARTO</a>',
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attr: "Tiles &copy; Esri",
  },
  topo: {
    label: "Topo",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attr: '&copy; <a href="https://opentopomap.org/">OpenTopoMap</a>',
  },
};

const buildPopupHTML = (doc: Doctor) => {
  const stars = doc.note_moyenne ? Math.round(doc.note_moyenne) : 0;
  const starStr = "★".repeat(stars) + "☆".repeat(5 - stars);
  const initials = `${doc.prenom?.[0] ?? ""}${doc.nom?.[0] ?? ""}`;

  const avatar = doc.avatar_url
    ? `<img src="${doc.avatar_url}" style="width:52px;height:52px;border-radius:14px;object-fit:cover;border:2px solid #e2e8f0;"/>`
    : `<div style="width:52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#1B3A6B,#2563eb);display:flex;align-items:center;justify-content:center;color:white;font-size:18px;font-weight:800;flex-shrink:0;">${initials}</div>`;

  return `
    <div style="font-family:'Segoe UI',system-ui,sans-serif;width:240px;padding:2px 0;">
      <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:12px;">
        ${avatar}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;color:#0f2444;font-size:13.5px;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Dr. ${doc.prenom} ${doc.nom}</div>
          <div style="font-size:11px;color:#6366f1;font-weight:600;margin-top:2px;background:#ede9fe;display:inline-block;padding:1px 7px;border-radius:20px;">${doc.specialite ?? ""}</div>
          ${doc.note_moyenne
            ? `<div style="color:#f59e0b;font-size:12px;margin-top:4px;">${starStr} <span style="color:#64748b;font-size:10px;">(${doc.note_moyenne.toFixed(1)})</span></div>`
            : ""}
        </div>
      </div>
      ${doc.adresse
        ? `<div style="font-size:11px;color:#94a3b8;margin-bottom:10px;display:flex;gap:5px;"><span>📍</span><span style="line-height:1.4;">${doc.adresse}</span></div>`
        : ""}
      <a href="/medecins?highlight=${doc.id}" style="display:flex;align-items:center;justify-content:center;gap:6px;background:linear-gradient(135deg,#1B3A6B,#2563eb);color:white;padding:9px 12px;border-radius:10px;font-size:12px;text-decoration:none;font-weight:700;">
        Prendre rendez-vous →
      </a>
    </div>
  `;
};

const makeDoctorIcon = (
  L: typeof import("leaflet"),
  isHighlighted: boolean,
  specialite?: string
) => {
  const colors: Record<string, string> = {
    Cardiologie: "#ef4444", Cardiologue: "#ef4444",
    Dermatologie: "#f59e0b", Dermatologue: "#f59e0b",
    Généraliste: "#10b981",
    Pédiatrie: "#3b82f6", Pédiatre: "#3b82f6",
    Ophtalmologie: "#8b5cf6", Ophtalmologue: "#8b5cf6",
    Neurologie: "#ec4899", Neurologue: "#ec4899",
  };

  const bg = isHighlighted ? "#2563eb" : (colors[specialite ?? ""] ?? "#1B3A6B");
  const size = isHighlighted ? 44 : 38;

  return L.divIcon({
    className: "",
    html: `
      <div style="position:relative;">
        <div style="background:${bg};width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:${
          isHighlighted
            ? "0 4px 20px rgba(37,99,235,.55)"
            : "0 2px 10px rgba(0,0,0,.22)"
        };display:flex;align-items:center;justify-content:center;">
          <div style="transform:rotate(45deg);color:white;font-size:${isHighlighted ? 17 : 14}px;font-weight:800;margin-top:-4px;margin-left:1px;">${isHighlighted ? "★" : "+"}</div>
        </div>
        ${isHighlighted
          ? `<div style="position:absolute;inset:-4px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid rgba(37,99,235,.3);animation:ripple 1.8s ease-out infinite;pointer-events:none;"></div>`
          : ""}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size - 4],
  });
};

export default function MapSection() {
  const mapDomRef = useRef<HTMLDivElement>(null);

  const [lat, setLat] = useState<string | null>(null);
  const [lng, setLng] = useState<string | null>(null);

  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);

  // ── Médecins sur la carte (avec GPS) ──────────────────────────────────────
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  // ── Toutes les spécialités (depuis /docteurs, avec ou sans GPS) ───────────
  const [allSpecialites, setAllSpecialites] = useState<string[]>([]);
  const [loadingSpecialites, setLoadingSpecialites] = useState(true);

  const [mapStyle, setMapStyle] = useState<keyof typeof MAP_STYLES>("voyager");
  const [showStylePicker, setShowStylePicker] = useState(false);
  const [activeSpecialite, setActiveSpecialite] = useState<string>("Tous");
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const userMarkerRef = useRef<Marker | null>(null);
  const accuracyCircleRef = useRef<Circle | null>(null);
  const leafletMapRef = useRef<LeafletMap | null>(null);
  const doctorMarkersRef = useRef<Marker[]>([]);
  const tileLayerRef = useRef<{ setUrl: (url: string) => void } | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watchIdRef = useRef<number | null>(null);

  // ── URL params ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setLat(params.get("lat"));
    setLng(params.get("lng"));
  }, []);

  // ── 1. Fetch TOUTES les spécialités depuis /docteurs ───────────────────────
  //    (inclut les médecins sans GPS → tous les filtres apparaissent)
  useEffect(() => {
    setLoadingSpecialites(true);
    api
      .get("/docteurs")
      .then((res) => {
        const specialites = [
          ...new Set(
            (res.data as Doctor[])
              .map((d) => d.specialite)
              .filter(Boolean)
          ),
        ].sort() as string[];
        setAllSpecialites(specialites);
      })
      .catch(() => setAllSpecialites([]))
      .finally(() => setLoadingSpecialites(false));
  }, []);

  // ── 2. Fetch médecins AVEC GPS depuis /docteurs/nearby ────────────────────
  useEffect(() => {
    api
      .get("/docteurs/nearby")
      .then((res) => {
        const withLocation = (res.data as Doctor[]).filter((d) => {
          const dLat = Number(d.latitude);
          const dLng = Number(d.longitude);
          return Number.isFinite(dLat) && Number.isFinite(dLng);
        });
        setDoctors(withLocation);
      })
      .catch(() => setDoctors([]));
  }, []);

  // ── Filtrer les médecins affichés sur la carte ────────────────────────────
  const filteredDoctors =
    activeSpecialite === "Tous"
      ? doctors
      : doctors.filter((d) => d.specialite === activeSpecialite);

  // ── Liste des filtres : "Tous" + toutes les spécialités de la DB ──────────
  const specialiteFilters = ["Tous", ...allSpecialites];

  const placeUserMarker = useCallback(
    async (userLat: number, userLng: number, accuracy: number) => {
      const L = await import("leaflet");
      if (!leafletMapRef.current) return;

      userMarkerRef.current?.remove();
      accuracyCircleRef.current?.remove();

      accuracyCircleRef.current = L.circle([userLat, userLng], {
        radius: accuracy, color: "#4285F4", fillColor: "#4285F4",
        fillOpacity: 0.1, weight: 1.5,
      }).addTo(leafletMapRef.current);

      const dotIcon = L.divIcon({
        className: "",
        html: `
          <div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
            <div style="position:absolute;width:40px;height:40px;border-radius:50%;background:rgba(66,133,244,0.15);animation:gmpulse 2s ease-out infinite;top:-10px;left:-10px;"></div>
            <div style="position:absolute;width:20px;height:20px;border-radius:50%;background:white;box-shadow:0 2px 6px rgba(0,0,0,0.3);top:0;left:0;"></div>
            <div style="position:absolute;width:14px;height:14px;border-radius:50%;background:#4285F4;top:3px;left:3px;"></div>
          </div>
        `,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      userMarkerRef.current = L.marker([userLat, userLng], { icon: dotIcon, zIndexOffset: 1000 })
        .addTo(leafletMapRef.current);

      const zoom = accuracy < 100 ? 17 : accuracy < 500 ? 15 : accuracy < 2000 ? 14
        : accuracy < 10000 ? 13 : accuracy < 50000 ? 11 : 10;

      leafletMapRef.current.flyTo([userLat, userLng], zoom, { duration: 1.5 });
    },
    []
  );

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation || !leafletMapRef.current) return;
    setLocateError(null);
    setLocating(true);

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocating(false);
        await placeUserMarker(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      },
      (err) => {
        setLocating(false);
        setLocateError(
          err.code === err.PERMISSION_DENIED
            ? "Permission GPS refusée. Autorisez la localisation dans votre navigateur."
            : "Localisation indisponible."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, [placeUserMarker]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null)
        navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, []);

  const handleSearchInput = useCallback((value: string) => {
    setSearchQuery(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (value.length < 3) { setSuggestions([]); return; }

    searchDebounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(value)}&format=json&limit=5`,
          { headers: { "Accept-Language": "fr" } }
        );
        const data: NominatimResult[] = await res.json();
        setSuggestions(data);
        setShowSuggestions(true);
      } catch { setSuggestions([]); }
      finally { setSearching(false); }
    }, 400);
  }, []);

  const handleSuggestionClick = (result: NominatimResult) => {
    setSearchQuery(result.display_name.split(",").slice(0, 2).join(", "));
    setSuggestions([]);
    setShowSuggestions(false);
    leafletMapRef.current?.flyTo(
      [parseFloat(result.lat), parseFloat(result.lon)], 15, { duration: 1.2 }
    );
  };

  useEffect(() => { tileLayerRef.current?.setUrl(MAP_STYLES[mapStyle].url); }, [mapStyle]);

  useEffect(() => {
    if (!mapDomRef.current || leafletMapRef.current) return;

    import("leaflet").then((L) => {
      if (!mapDomRef.current || leafletMapRef.current) return;

      delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;

      const center: [number, number] =
        lat && lng ? [parseFloat(lat), parseFloat(lng)] : [36.8065, 10.1815];

      const map = L.map(mapDomRef.current, {
        zoomControl: false, attributionControl: true,
      }).setView(center, lat && lng ? 16 : 12);

      leafletMapRef.current = map;

      const tile = L.tileLayer(MAP_STYLES.voyager.url, {
        attribution: MAP_STYLES.voyager.attr,
        subdomains: "abcd",
        maxZoom: 20,
      }).addTo(map);

      tileLayerRef.current = tile as unknown as { setUrl: (url: string) => void };

      L.control.scale({ position: "bottomleft", imperial: false }).addTo(map);

      [100, 300, 600].forEach((t) => setTimeout(() => map.invalidateSize({ animate: false }), t));
    });

    return () => {
      doctorMarkersRef.current.forEach((m) => m.remove());
      doctorMarkersRef.current = [];
      userMarkerRef.current?.remove();
      accuracyCircleRef.current?.remove();
      leafletMapRef.current?.remove();
      leafletMapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!leafletMapRef.current) return;

    import("leaflet").then((L) => {
      if (!leafletMapRef.current) return;

      doctorMarkersRef.current.forEach((m) => m.remove());
      doctorMarkersRef.current = [];

      const valid = filteredDoctors.filter((doc) => {
        const dLat = Number(doc.latitude);
        const dLng = Number(doc.longitude);
        return Number.isFinite(dLat) && Number.isFinite(dLng);
      });

      valid.forEach((doc) => {
        const dLat = Number(doc.latitude);
        const dLng = Number(doc.longitude);

        const isHighlighted = !!(
          lat && lng &&
          Math.abs(dLat - parseFloat(lat)) < 0.001 &&
          Math.abs(dLng - parseFloat(lng)) < 0.001
        );

        const icon = makeDoctorIcon(L, isHighlighted, doc.specialite);

        const marker = L.marker([dLat, dLng], { icon })
          .addTo(leafletMapRef.current!)
          .bindPopup(L.popup({ maxWidth: 260, className: "navinmed-popup" }).setContent(buildPopupHTML(doc)));

        doctorMarkersRef.current.push(marker);

        if (isHighlighted) setTimeout(() => marker.openPopup(), 600);
      });

      if (valid.length > 0 && !lat && !lng) {
        leafletMapRef.current.flyTo(
          [Number(valid[0].latitude), Number(valid[0].longitude)], 11, { duration: 1.0 }
        );
      }
    });
  }, [filteredDoctors, lat, lng]);

  const handleZoom = (dir: "in" | "out") => {
    if (!leafletMapRef.current) return;
    leafletMapRef.current.flyTo(
      leafletMapRef.current.getCenter(),
      leafletMapRef.current.getZoom() + (dir === "in" ? 1 : -1),
      { duration: 0.3 }
    );
  };

  return (
    <section id="map" className="bg-gradient-to-b from-slate-50 to-white py-20 relative" style={{ zIndex: 0 }}>
      <div className="container mx-auto px-6">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-1.5 text-navin-primary text-sm font-semibold uppercase tracking-wider bg-navin-light px-3 py-1 rounded-full">
            <MapPin size={13} /> Localisation
          </span>
          <h2 className="text-3xl font-bold text-navin-dark mt-3">
            Trouver le médecin le plus proche
          </h2>
          <p className="text-slate-500 mt-3 text-sm max-w-md mx-auto leading-relaxed">
            Utilisez la carte interactive pour localiser un médecin près de chez vous.
          </p>
        </div>

        {locateError && (
          <div className="mb-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-3">
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-500" />
            <span className="flex-1 text-xs text-red-700 leading-relaxed">{locateError}</span>
            <button type="button" onClick={() => setLocateError(null)}>
              <X size={14} className="text-slate-400 hover:text-slate-600" />
            </button>
          </div>
        )}



        <div
          className="relative rounded-2xl overflow-hidden shadow-2xl border border-slate-200"
          style={{ height: "580px", width: "100%", isolation: "isolate", zIndex: 0 }}
        >
          <style>{`
            @keyframes gmpulse {
              0%   { transform: scale(1);   opacity: 0.6; }
              70%  { transform: scale(2.2); opacity: 0.1; }
              100% { transform: scale(2.5); opacity: 0;   }
            }
            @keyframes ripple {
              0%   { opacity:.6; transform:rotate(-45deg) scale(1); }
              100% { opacity:0;  transform:rotate(-45deg) scale(2); }
            }
            .navinmed-popup .leaflet-popup-content-wrapper {
              border-radius: 16px !important;
              box-shadow: 0 12px 40px rgba(0,0,0,.18) !important;
              padding: 6px !important;
              border: 1px solid #e2e8f0;
            }
            .navinmed-popup .leaflet-popup-tip { background: white !important; }
            .navinmed-popup .leaflet-popup-content { margin: 0 !important; }
            .leaflet-control-attribution { font-size: 9px !important; opacity: .6; }
          `}</style>

          <div
            ref={mapDomRef}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", cursor: "grab" }}
          />

          {/* Barre de recherche + filtre spécialité intégré */}
          <div className="absolute top-3 left-1/2 -translate-x-1/2 w-[92%] max-w-xl" style={{ zIndex: 999 }}>
            <div className="relative">
              <div className="flex items-center bg-white/95 backdrop-blur-sm rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
                <Search size={15} className="ml-3 text-slate-400 flex-shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  placeholder="Rechercher un lieu, une adresse…"
                  className="flex-1 px-3 py-2.5 text-sm bg-transparent text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
                {searching && <Loader2 size={14} className="animate-spin text-navin-primary mr-1" />}
                {searchQuery && !searching && (
                  <button
                    type="button"
                    onClick={() => { setSearchQuery(""); setSuggestions([]); setShowSuggestions(false); }}
                    className="text-slate-400 hover:text-slate-600 mr-1"
                  >
                    <X size={14} />
                  </button>
                )}

                {/* Séparateur vertical */}
                <div className="w-px h-5 bg-slate-200 mx-1 flex-shrink-0" />

                {/* Dropdown spécialité */}
                <div className="relative flex-shrink-0">
                  <select
                    value={activeSpecialite}
                    onChange={(e) => setActiveSpecialite(e.target.value)}
                    disabled={loadingSpecialites}
                    className="appearance-none bg-transparent text-xs font-semibold text-navin-primary pl-2 pr-6 py-2.5 focus:outline-none cursor-pointer disabled:text-slate-300"
                  >
                    <option value="Tous">Toutes spécialités</option>
                    {allSpecialites.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  {/* Flèche custom */}
                  <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">
                    <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
                      <path d="M1 1l4 4 4-4" stroke="#1B3A6B" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </div>
              </div>

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
                  {suggestions.map((s, i) => (
                    <button
                      key={`${s.lat}-${s.lon}-${i}`}
                      type="button"
                      onClick={() => handleSuggestionClick(s)}
                      className="w-full text-left px-4 py-3 text-sm text-slate-700 hover:bg-slate-50 border-b border-slate-100 last:border-0 flex items-start gap-3"
                    >
                      <MapPin size={13} className="text-navin-primary mt-0.5 flex-shrink-0" />
                      <span className="leading-relaxed line-clamp-2">{s.display_name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Contrôles */}
          <div className="absolute right-3 bottom-16 flex flex-col gap-2" style={{ zIndex: 1000 }}>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowStylePicker((v) => !v)}
                className="bg-white border border-slate-200 rounded-xl shadow-lg p-2.5 hover:bg-slate-50 transition-all"
              >
                <Layers size={16} className="text-navin-dark" />
              </button>
              {showStylePicker && (
                <div className="absolute bottom-full right-0 mb-2 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden w-32">
                  {(Object.entries(MAP_STYLES) as [keyof typeof MAP_STYLES, { label: string }][]).map(([key, val]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => { setMapStyle(key); setShowStylePicker(false); }}
                      className={`w-full text-left px-4 py-2.5 text-xs font-semibold transition-colors ${
                        mapStyle === key ? "bg-navin-primary text-white" : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {val.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button type="button" onClick={() => handleZoom("in")}
              className="bg-white border border-slate-200 rounded-xl shadow-lg p-2.5 hover:bg-slate-50 transition-all">
              <ZoomIn size={16} className="text-navin-dark" />
            </button>
            <button type="button" onClick={() => handleZoom("out")}
              className="bg-white border border-slate-200 rounded-xl shadow-lg p-2.5 hover:bg-slate-50 transition-all">
              <ZoomOut size={16} className="text-navin-dark" />
            </button>
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={locating}
              className={`rounded-xl shadow-lg p-2.5 transition-all border ${
                locating ? "bg-blue-50 border-blue-200" : "bg-white border-slate-200 hover:bg-blue-50 hover:border-blue-300"
              }`}
            >
              {locating
                ? <Loader2 size={18} className="animate-spin text-blue-500" />
                : <Navigation2 size={18} className="text-blue-500" />}
            </button>
          </div>

          {/* Compteur */}
          {filteredDoctors.length > 0 && (
            <div
              className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-sm border border-slate-200 rounded-full px-3 py-1.5 shadow-md"
              style={{ zIndex: 999 }}
            >
              <span className="text-xs font-semibold text-navin-dark">
                {filteredDoctors.length} médecin{filteredDoctors.length > 1 ? "s" : ""} sur la carte
              </span>
            </div>
          )}

          {/* Message si spécialité filtrée sans GPS */}
          {activeSpecialite !== "Tous" && filteredDoctors.length === 0 && !loadingSpecialites && (
            <div
              className="absolute bottom-3 left-3 bg-orange-50 border border-orange-200 rounded-full px-3 py-1.5 shadow-md"
              style={{ zIndex: 999 }}
            >
              <span className="text-xs font-semibold text-orange-600">
                Aucun médecin localisé pour cette spécialité
              </span>
            </div>
          )}

          {locating && (
            <div
              className="absolute top-16 left-1/2 -translate-x-1/2 bg-white border border-slate-200 rounded-full px-4 py-2 shadow-lg flex items-center gap-2 text-xs text-slate-700 font-medium"
              style={{ zIndex: 999 }}
            >
              <Loader2 size={13} className="animate-spin text-blue-500" />
              Localisation en cours…
            </div>
          )}
        </div>
      </div>
    </section>
  );
}