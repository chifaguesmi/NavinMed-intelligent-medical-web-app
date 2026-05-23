"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  MapPin, Search, CheckCircle2, Loader2,
  ChevronRight, AlertCircle, Navigation2,
  ZoomIn, ZoomOut, Layers, X, Crosshair,
} from "lucide-react";
import api from "@/lib/api";

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
}

const MAP_STYLES = {
  voyager: {
    label: "🗺️ Carte",
    url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
  },
  satellite: {
    label: "🛰️ Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  },
};

// ─── Inner page content (always client, no SSR) ────────────────────────────────
function LocationPageContent() {
  const router = useRouter();

  const mapDomRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<{
    flyTo: (c: [number, number], z: number, opts?: object) => void;
    getZoom: () => number;
    getCenter: () => { lat: number; lng: number };
    remove: () => void;
    on: (event: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => void;
    invalidateSize: (opts?: object) => void;
  } | null>(null);
  const markerRef = useRef<{
    remove: () => void;
    getLatLng: () => { lat: number; lng: number };
  } | null>(null);
  const tileRef = useRef<{ setUrl: (url: string) => void } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedAddress, setSelectedAddress] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [mapStyle, setMapStyle] = useState<keyof typeof MAP_STYLES>("voyager");
  const [showStylePicker, setShowStylePicker] = useState(false);
  const [locating, setLocating] = useState(false);

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Place marker ────────────────────────────────────────────────────────────
  const placeMarker = useCallback(async (L: typeof import("leaflet"), lat: number, lng: number) => {
    if (!leafletMapRef.current) return;
    markerRef.current?.remove();

    const icon = L.divIcon({
      className: "",
      html: `
        <div style="position:relative;">
          <div style="background:linear-gradient(135deg,#1B3A6B,#2563eb);width:44px;height:44px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:3px solid white;box-shadow:0 6px 20px rgba(27,58,107,.45);display:flex;align-items:center;justify-content:center;">
            <div style="transform:rotate(45deg);color:white;font-size:18px;">🏥</div>
          </div>
          <div style="position:absolute;inset:-6px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid rgba(37,99,235,.25);animation:markerRipple 2s ease-out infinite;pointer-events:none;"></div>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 44],
    });

    const marker = L.marker([lat, lng], { icon, draggable: true }).addTo(leafletMapRef.current as never);
    markerRef.current = marker as unknown as typeof markerRef.current;

    (marker as unknown as { on: (e: string, cb: () => void) => void }).on("dragend", () => {
      const pos = (marker as unknown as { getLatLng: () => { lat: number; lng: number } }).getLatLng();
      setSelectedCoords({ lat: pos.lat, lng: pos.lng });
      reverseGeocode(pos.lat, pos.lng);
    });

    setSelectedCoords({ lat, lng });
    reverseGeocode(lat, lng);
  }, []);

  // ── Reverse geocode ─────────────────────────────────────────────────────────
  const reverseGeocode = async (lat: number, lng: number) => {
    setGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { "Accept-Language": "fr" } }
      );
      const data = await res.json();
      setSelectedAddress(data.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    } catch {
      setSelectedAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    } finally {
      setGeocoding(false);
    }
  };

  // ── Search ──────────────────────────────────────────────────────────────────
  const handleSearchInput = useCallback((value: string) => {
    setSearchQuery(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (value.length < 3) { setSuggestions([]); return; }
    searchDebounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(value)}&format=json&limit=6`,
          { headers: { "Accept-Language": "fr" } }
        );
        const data: NominatimResult[] = await res.json();
        setSuggestions(data);
        setShowSuggestions(true);
      } catch { /**/ } finally { setSearching(false); }
    }, 350);
  }, []);

  const handleSuggestionClick = async (result: NominatimResult) => {
    const lat = parseFloat(result.lat);
    const lng = parseFloat(result.lon);
    setSuggestions([]);
    setShowSuggestions(false);
    setSearchQuery(result.display_name.split(",").slice(0, 2).join(", "));
    leafletMapRef.current?.flyTo([lat, lng], 17, { duration: 1.2 });
    const L = await import("leaflet");
    placeMarker(L, lat, lng);
  };

  // ── GPS ─────────────────────────────────────────────────────────────────────
  const handleLocateMe = async () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocating(false);
        const { latitude: lat, longitude: lng } = pos.coords;
        leafletMapRef.current?.flyTo([lat, lng], 16, { duration: 1.2 });
        const L = await import("leaflet");
        placeMarker(L, lat, lng);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // ── Zoom ────────────────────────────────────────────────────────────────────
  const handleZoom = (dir: "in" | "out") => {
    if (!leafletMapRef.current) return;
    const z = leafletMapRef.current.getZoom();
    const c = leafletMapRef.current.getCenter();
    leafletMapRef.current.flyTo([c.lat, c.lng], dir === "in" ? z + 1 : z - 1, { duration: 0.25 });
  };

  // ── Map style ───────────────────────────────────────────────────────────────
  useEffect(() => {
    tileRef.current?.setUrl(MAP_STYLES[mapStyle].url);
  }, [mapStyle]);

  // ── INIT MAP ────────────────────────────────────────────────────────────────
  // No SSR means window/document always exist here — safe to init immediately
  useEffect(() => {
    if (!mapDomRef.current || leafletMapRef.current) return;

    import("leaflet").then((L) => {
      if (!mapDomRef.current || leafletMapRef.current) return;

      delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;

      const map = L.map(mapDomRef.current, { zoomControl: false })
        .setView([36.8065, 10.1815], 12);

      leafletMapRef.current = map as typeof leafletMapRef.current;

      const tile = L.tileLayer(MAP_STYLES.voyager.url, {
        attribution: '&copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 20,
      }).addTo(map as never);

      tileRef.current = tile as unknown as { setUrl: (url: string) => void };
      L.control.scale({ position: "bottomleft", imperial: false }).addTo(map as never);

      map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
        placeMarker(L, e.latlng.lat, e.latlng.lng);
      });

      // Staggered invalidateSize — ensures tiles fill container on all devices
      map.invalidateSize({ animate: false });
      setTimeout(() => map?.invalidateSize({ animate: false }), 100);
      setTimeout(() => map?.invalidateSize({ animate: false }), 300);
      setTimeout(() => map?.invalidateSize({ animate: false }), 600);
    });

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [placeMarker]);

  // ── Save ────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!selectedCoords) return;
    setSaving(true);
    setError("");
    try {
      const docteurId = localStorage.getItem("pending_docteur_id");
      if (!docteurId) throw new Error("ID introuvable");
      await api.patch(`/docteurs/${docteurId}/location`, {
        latitude: selectedCoords.lat,
        longitude: selectedCoords.lng,
        adresse: selectedAddress,
      });
      setSaved(true);
      localStorage.removeItem("pending_docteur_id");
      setTimeout(() => router.push("/sign-in"), 2000);
    } catch {
      setError("Impossible d'enregistrer. Réessayez.");
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = () => router.push("/medecin/tableau-de-bord");

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <style>{`
        @keyframes markerRipple {
          0%   { opacity:.5; transform:rotate(-45deg) scale(1); }
          100% { opacity:0;  transform:rotate(-45deg) scale(1.9); }
        }
        .leaflet-control-scale-line { font-size:10px!important; }
        .leaflet-control-attribution { font-size:9px!important; opacity:.5; }
      `}</style>

      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shadow-sm" style={{ flexShrink: 0 }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-navin-primary to-blue-600 flex items-center justify-center shadow-md">
            <MapPin size={18} className="text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold text-navin-dark leading-none">Localiser votre cabinet</h1>
            <p className="text-xs text-slate-400 mt-0.5">Étape 2 sur 2 — Configuration du profil</p>
          </div>
        </div>
        <button onClick={handleSkip} className="text-xs text-slate-400 hover:text-slate-600 transition-colors px-3 py-1.5 rounded-lg hover:bg-slate-100">
          Passer cette étape →
        </button>
      </div>

      {/* Progress bar */}
      <div style={{ height: "4px", background: "#f1f5f9", flexShrink: 0 }}>
        <div style={{ height: "100%", background: "linear-gradient(to right, #1B3A6B, #2563eb)", width: selectedCoords ? "100%" : "60%", transition: "width .7s ease" }} />
      </div>

      {/* Body */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden", minHeight: 0 }}>

        {/* Left panel */}
        <div style={{ width: "320px", flexShrink: 0, background: "white", borderRight: "1px solid #e2e8f0", display: "flex", flexDirection: "column", padding: "20px", gap: "16px", overflowY: "auto" }}>

          {/* Instruction */}
          <div className="rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 p-4">
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-blue-500 flex items-center justify-center flex-shrink-0">
                <MapPin size={14} className="text-white" />
              </div>
              <p className="text-xs text-blue-800 leading-relaxed">
                Indiquez l'emplacement de votre cabinet. Les patients pourront vous trouver facilement sur la carte.
              </p>
            </div>
          </div>

          {/* Search */}
          <div>
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 block">Rechercher une adresse</label>
            <div style={{ position: "relative" }}>
              <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-blue-200 focus-within:border-navin-primary transition-all">
                <Search size={14} className="ml-3 text-slate-400 flex-shrink-0" />
                <input type="text" value={searchQuery}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                  onKeyDown={(e) => e.key === "Escape" && setShowSuggestions(false)}
                  placeholder="Ex: 12 Rue de la Paix, Tunis"
                  className="flex-1 px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none" />
                {searching && <Loader2 size={13} className="mr-3 animate-spin text-navin-primary" />}
                {searchQuery && !searching && (
                  <button onClick={() => { setSearchQuery(""); setSuggestions([]); setShowSuggestions(false); }} className="mr-2">
                    <X size={13} className="text-slate-400 hover:text-slate-600" />
                  </button>
                )}
              </div>
              {showSuggestions && suggestions.length > 0 && (
                <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 50, marginTop: "6px" }} className="bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
                  {suggestions.map((s, i) => (
                    <button key={i} onClick={() => handleSuggestionClick(s)}
                      className="w-full text-left px-4 py-3 text-xs text-slate-700 hover:bg-blue-50 border-b border-slate-100 last:border-0 transition-colors flex items-start gap-2">
                      <MapPin size={12} className="text-navin-primary mt-0.5 flex-shrink-0" />
                      <span className="leading-relaxed line-clamp-2">{s.display_name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-100" />
            <span className="text-xs text-slate-400 font-medium">ou</span>
            <div className="flex-1 h-px bg-slate-100" />
          </div>

          {/* GPS */}
          <button onClick={handleLocateMe} disabled={locating}
            className="flex items-center gap-2.5 px-4 py-3 rounded-xl border-2 border-dashed border-blue-200 text-navin-primary hover:bg-blue-50 hover:border-navin-primary transition-all text-sm font-semibold disabled:opacity-60">
            {locating ? <Loader2 size={15} className="animate-spin" /> : <Navigation2 size={15} />}
            Utiliser ma position GPS
          </button>

          <p className="text-xs text-slate-400 text-center">ou cliquez directement sur la carte</p>

          {/* Selected location */}
          {selectedCoords && (
            <div className="rounded-2xl border border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 p-4">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-green-500 flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 size={14} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-green-800 mb-1">Cabinet localisé ✓</p>
                  {geocoding ? (
                    <div className="flex items-center gap-1.5">
                      <Loader2 size={11} className="animate-spin text-green-500" />
                      <span className="text-xs text-green-600">Récupération de l'adresse…</span>
                    </div>
                  ) : (
                    <p className="text-xs text-green-700 leading-relaxed break-words">{selectedAddress}</p>
                  )}
                  <p className="text-[10px] text-green-500 font-mono mt-2">{selectedCoords.lat.toFixed(5)}, {selectedCoords.lng.toFixed(5)}</p>
                  <p className="text-[10px] text-green-500 mt-1 flex items-center gap-1"><Crosshair size={9} /> Glissez le marqueur 🏥 pour ajuster</p>
                </div>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-center gap-2">
              <AlertCircle size={14} className="text-red-500 flex-shrink-0" />
              <p className="text-xs text-red-700">{error}</p>
            </div>
          )}

          {/* Save button */}
          <div style={{ marginTop: "auto", paddingTop: "8px" }}>
            {saved ? (
              <div className="rounded-2xl text-white flex items-center justify-center gap-2 py-3.5 font-bold text-sm shadow-lg" style={{ background: "linear-gradient(to right, #16a34a, #059669)" }}>
                <CheckCircle2 size={16} /> Enregistré ! Redirection…
              </div>
            ) : (
              <button onClick={handleSave} disabled={!selectedCoords || saving || geocoding}
                className="w-full text-white rounded-2xl py-3.5 font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
                style={{ background: "linear-gradient(to right, #1B3A6B, #2563eb)" }}>
                {saving ? <><Loader2 size={16} className="animate-spin" /> Enregistrement…</> : <>Confirmer cet emplacement <ChevronRight size={16} /></>}
              </button>
            )}
          </div>
        </div>

        {/* Map panel */}
        <div style={{ flex: 1, position: "relative", minWidth: 0 }}>
          {/* Leaflet container — position absolute fills parent exactly */}
          <div
            ref={mapDomRef}
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }}
          />

          {/* Hint overlay */}
          {!selectedCoords && (
            <div style={{ position: "absolute", top: "16px", left: "50%", transform: "translateX(-50%)", zIndex: 999, pointerEvents: "none" }}
              className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-full px-5 py-2.5 shadow-lg">
              <p className="text-xs font-semibold text-navin-dark flex items-center gap-2">
                <MapPin size={13} className="text-navin-primary" /> Cliquez sur la carte pour placer votre cabinet
              </p>
            </div>
          )}

          {/* Map controls */}
          <div style={{ position: "absolute", right: "12px", bottom: "32px", zIndex: 1000, display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ position: "relative" }}>
              <button onClick={() => setShowStylePicker((v) => !v)} className="bg-white border border-slate-200 rounded-xl shadow-md p-2.5 hover:bg-slate-50 transition-all">
                <Layers size={15} className="text-navin-dark" />
              </button>
              {showStylePicker && (
                <div style={{ position: "absolute", bottom: "100%", right: 0, marginBottom: "8px" }} className="bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden w-36">
                  {(Object.entries(MAP_STYLES) as [keyof typeof MAP_STYLES, { label: string }][]).map(([key, val]) => (
                    <button key={key} onClick={() => { setMapStyle(key); setShowStylePicker(false); }}
                      className={`w-full text-left px-3 py-2.5 text-xs font-semibold transition-colors ${mapStyle === key ? "bg-navin-primary text-white" : "text-slate-700 hover:bg-slate-50"}`}>
                      {val.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => handleZoom("in")} className="bg-white border border-slate-200 rounded-xl shadow-md p-2.5 hover:bg-slate-50 transition-all"><ZoomIn size={15} className="text-navin-dark" /></button>
            <button onClick={() => handleZoom("out")} className="bg-white border border-slate-200 rounded-xl shadow-md p-2.5 hover:bg-slate-50 transition-all"><ZoomOut size={15} className="text-navin-dark" /></button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Default export: dynamic no-SSR wrapper ────────────────────────────────────
import dynamic from "next/dynamic";

const DoctorLocationSetupPage = dynamic(() => Promise.resolve(LocationPageContent), {
  ssr: false,
});

export default DoctorLocationSetupPage;