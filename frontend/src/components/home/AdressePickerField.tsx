"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  MapPin, Search, CheckCircle2, Loader2, X,
  Navigation2, AlertCircle, MousePointerClick,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Coords { lat: number; lng: number; }
interface NominatimResult { lat: string; lon: string; display_name: string; }

// ─── Mini Map Modal ───────────────────────────────────────────────────────────
function AdresseMapModal({
  onConfirm,
  onClose,
  initialAddress,
}: {
  onConfirm: (address: string, coords: Coords) => void;
  onClose: () => void;
  initialAddress?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<{
    flyTo: (c: [number, number], z: number, opts?: object) => void;
    on: (event: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => void;
    off: (event: string, cb: unknown) => void;
    remove: () => void;
  } | null>(null);
  const markerRef = useRef<{ remove: () => void; getLatLng: () => { lat: number; lng: number } } | null>(null);

  const [search, setSearch] = useState(initialAddress ?? "");
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSugg, setShowSugg] = useState(false);
  const [selected, setSelected] = useState<{ coords: Coords; address: string } | null>(null);
  const [geocoding, setGeocoding] = useState(false);
  const [locating, setLocating] = useState(false);

  // ✅ Same as MapSection: manual mode + error message
  const [locateError, setLocateError] = useState<string | null>(null);
  const [manualMode, setManualMode] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Init map ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;
    import("leaflet").then((L) => {
      if (!containerRef.current) return;
      containerRef.current.innerHTML = "";
      const mapDiv = document.createElement("div");
      mapDiv.style.height = "100%";
      mapDiv.style.width = "100%";
      containerRef.current.appendChild(mapDiv);
      delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;

      const map = L.map(mapDiv, { zoomControl: false }).setView([36.8065, 10.1815], 12);
      mapRef.current = map as typeof mapRef.current;

      L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
        attribution: "&copy; CARTO", subdomains: "abcd", maxZoom: 20,
      }).addTo(map as never);
      L.control.zoom({ position: "bottomright" }).addTo(map as never);

      // Default click handler (non-manual mode)
      map.on("click", (e: { latlng: { lat: number; lng: number } }) => {
        placePin(L, e.latlng.lat, e.latlng.lng);
      });
    });
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ Manual mode click handler — same pattern as MapSection
  useEffect(() => {
    if (!mapRef.current || !manualMode) return;
    const map = mapRef.current;
    const handler = async (e: { latlng: { lat: number; lng: number } }) => {
      const L = await import("leaflet");
      placePin(L, e.latlng.lat, e.latlng.lng);
      setManualMode(false);
      setLocateError(null);
    };
    map.on("click", handler as never);
    return () => { map.off("click", handler as never); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [manualMode]);

  const makeIcon = (L: typeof import("leaflet")) => L.divIcon({
    className: "",
    html: `
      <div style="
        background:linear-gradient(135deg,#1B3A6B,#2563eb);
        width:40px;height:40px;border-radius:50% 50% 50% 0;
        transform:rotate(-45deg);border:3px solid white;
        box-shadow:0 4px 16px rgba(27,58,107,.5);
        display:flex;align-items:center;justify-content:center;">
        <div style="transform:rotate(45deg);font-size:16px;">🏥</div>
      </div>
    `,
    iconSize: [40, 40], iconAnchor: [20, 40],
  });

  const placePin = useCallback(async (L: typeof import("leaflet"), lat: number, lng: number) => {
    if (!mapRef.current) return;
    markerRef.current?.remove();
    const m = L.marker([lat, lng], { icon: makeIcon(L), draggable: true })
      .addTo(mapRef.current as never);
    markerRef.current = m as unknown as typeof markerRef.current;

    (m as unknown as { on: (e: string, cb: () => void) => void }).on("dragend", () => {
      const pos = (m as unknown as { getLatLng: () => { lat: number; lng: number } }).getLatLng();
      doReverseGeocode(pos.lat, pos.lng);
    });

    doReverseGeocode(lat, lng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doReverseGeocode = async (lat: number, lng: number) => {
    setGeocoding(true);
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { "Accept-Language": "fr" } }
      );
      const d = await r.json();
      const addr = d.display_name ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setSelected({ coords: { lat, lng }, address: addr });
      setSearch(addr.split(",").slice(0, 3).join(", "));
    } catch {
      setSelected({ coords: { lat, lng }, address: `${lat.toFixed(5)}, ${lng.toFixed(5)}` });
    } finally {
      setGeocoding(false);
    }
  };

  // ── Search ──────────────────────────────────────────────────────────────────
  const handleSearchInput = (value: string) => {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.length < 3) { setSuggestions([]); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(value)}&format=json&limit=5`,
          { headers: { "Accept-Language": "fr" } }
        );
        const d: NominatimResult[] = await r.json();
        setSuggestions(d); setShowSugg(true);
      } catch { /**/ } finally { setSearching(false); }
    }, 350);
  };

  const handleSuggClick = async (s: NominatimResult) => {
    const lat = parseFloat(s.lat), lng = parseFloat(s.lon);
    setSuggestions([]); setShowSugg(false);
    setSearch(s.display_name.split(",").slice(0, 2).join(", "));
    mapRef.current?.flyTo([lat, lng], 16, { duration: 1 });
    const L = await import("leaflet");
    placePin(L, lat, lng);
  };

  // ── GPS — ported from MapSection (accuracy check + manual fallback) ─────────
  const handleGPS = useCallback(() => {
    if (!navigator.geolocation) {
      setLocateError("La géolocalisation n'est pas supportée par votre navigateur.");
      setManualMode(true);
      return;
    }
    setLocateError(null);
    setLocating(true);
    setManualMode(false);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setLocating(false);

        // ✅ Same accuracy gate as MapSection: >5km = unreliable GPS
        if (pos.coords.accuracy > 5000) {
          setLocateError(
            "Position GPS imprécise sur cet appareil. Cliquez sur la carte pour indiquer votre position exacte."
          );
          setManualMode(true);
          return;
        }

        const { latitude: lat, longitude: lng } = pos.coords;
        mapRef.current?.flyTo([lat, lng], 16, { duration: 1 });
        const L = await import("leaflet");
        placePin(L, lat, lng);
      },
      () => {
        // ✅ Error shown to user + manual click fallback
        setLocating(false);
        setLocateError(
          "GPS indisponible ou refusé. Cliquez sur la carte pour placer votre cabinet."
        );
        setManualMode(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,       // ✅ 15s like MapSection (was 10s)
        maximumAge: 0,        // ✅ Always fresh — no cached position
      }
    );
  }, [placePin]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(15,36,68,.55)", backdropFilter: "blur(4px)" }}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl overflow-hidden w-full max-w-2xl flex flex-col"
        style={{ height: "min(620px, 90vh)" }}
      >

        {/* Modal header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-navin-primary to-blue-600 flex items-center justify-center">
              <MapPin size={16} className="text-white" />
            </div>
            <div>
              <p className="font-bold text-navin-dark text-sm">Localiser votre cabinet</p>
              <p className="text-xs text-slate-400">Recherchez, utilisez le GPS ou cliquez sur la carte</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Search + GPS bar */}
        <div className="px-4 py-3 border-b border-slate-100 flex-shrink-0 space-y-2">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <div className="flex items-center border border-slate-200 rounded-xl overflow-hidden bg-white focus-within:ring-2 focus-within:ring-navin-primary/25 focus-within:border-navin-primary transition-all">
                <Search size={13} className="ml-3 text-slate-400 flex-shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => handleSearchInput(e.target.value)}
                  onFocus={() => suggestions.length > 0 && setShowSugg(true)}
                  placeholder="Rechercher une adresse…"
                  className="flex-1 px-3 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none"
                />
                {searching && <Loader2 size={13} className="mr-3 animate-spin text-navin-primary" />}
                {search && !searching && (
                  <button onClick={() => { setSearch(""); setSuggestions([]); setShowSugg(false); }} className="mr-2">
                    <X size={13} className="text-slate-400" />
                  </button>
                )}
              </div>

              {showSugg && suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
                  {suggestions.map((s, i) => (
                    <button key={i} onClick={() => handleSuggClick(s)}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-navin-light border-b border-slate-100 last:border-0 flex items-start gap-2 transition-colors">
                      <MapPin size={11} className="text-navin-primary mt-0.5 flex-shrink-0" />
                      <span className="line-clamp-1">{s.display_name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ✅ GPS button */}
            <button
              onClick={handleGPS}
              disabled={locating}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-navin-primary/30 text-navin-primary hover:bg-navin-light transition-colors text-xs font-semibold disabled:opacity-60 flex-shrink-0"
            >
              {locating ? <Loader2 size={13} className="animate-spin" /> : <Navigation2 size={13} />}
              {locating ? "…" : "GPS"}
            </button>
          </div>

          {/* ✅ Error banner with manual mode hint */}
          {locateError && (
            <div className={cn(
              "flex items-start gap-2 rounded-xl px-3 py-2 text-xs border",
              manualMode
                ? "bg-amber-50 border-amber-200 text-amber-800"
                : "bg-red-50 border-red-200 text-red-700"
            )}>
              {manualMode
                ? <MousePointerClick size={13} className="shrink-0 mt-0.5 text-amber-600" />
                : <AlertCircle size={13} className="shrink-0 mt-0.5 text-red-500" />}
              <span className="flex-1 leading-relaxed">{locateError}</span>
              <button onClick={() => { setLocateError(null); setManualMode(false); }}>
                <X size={12} className="text-slate-400 hover:text-slate-600" />
              </button>
            </div>
          )}
        </div>

        {/* Map */}
        <div className="flex-1 relative">
          <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
          <div
            ref={containerRef}
            className="h-full w-full"
            style={{ cursor: manualMode ? "crosshair" : "grab" }}
          />

          {/* ✅ Manual mode overlay */}
          {manualMode && (
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 bg-amber-500 text-white rounded-full px-4 py-2 shadow-lg flex items-center gap-2 text-xs font-semibold pointer-events-none"
              style={{ zIndex: 999 }}
            >
              <MousePointerClick size={12} />
              Cliquez sur la carte pour placer votre cabinet
            </div>
          )}

          {/* Default hint when nothing selected and no manual mode */}
          {!selected && !manualMode && (
            <div
              className="absolute top-3 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-sm border border-slate-200 rounded-full px-4 py-2 shadow-md pointer-events-none"
              style={{ zIndex: 999 }}
            >
              <p className="text-xs font-semibold text-navin-dark flex items-center gap-1.5">
                <MapPin size={12} className="text-navin-primary" />
                Cliquez pour placer votre cabinet
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center gap-3 flex-shrink-0 bg-slate-50">
          {selected && !geocoding ? (
            <div className="flex-1 flex items-center gap-2 min-w-0">
              <CheckCircle2 size={14} className="text-green-500 flex-shrink-0" />
              <span className="text-xs text-green-700 font-medium truncate">{selected.address}</span>
            </div>
          ) : geocoding ? (
            <div className="flex-1 flex items-center gap-2">
              <Loader2 size={13} className="animate-spin text-slate-400" />
              <span className="text-xs text-slate-500">Récupération de l'adresse…</span>
            </div>
          ) : (
            <p className="flex-1 text-xs text-slate-400">Aucun emplacement sélectionné</p>
          )}
          <div className="flex gap-2 flex-shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl border border-slate-200 hover:bg-white transition-colors"
            >
              Annuler
            </button>
            <button
              onClick={() => selected && !geocoding && onConfirm(selected.address, selected.coords)}
              disabled={!selected || geocoding}
              className="px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-navin-primary to-blue-600 rounded-xl hover:from-blue-800 hover:to-blue-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-md"
            >
              Confirmer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── AdressePickerField ────────────────────────────────────────────────────────
export function AdressePickerField({
  value,
  coords,
  error,
  onChange,
}: {
  value: string;
  coords: Coords | null;
  error?: string;
  onChange: (address: string, coords: Coords) => void;
}) {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <div className="auth-input-group">
        <label className="label-navin">Adresse</label>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className={cn(
            "w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all text-left",
            value
              ? "border-green-300 bg-green-50 hover:border-green-400"
              : error
                ? "border-red-300 bg-red-50 hover:border-red-400"
                : "border-dashed border-slate-300 bg-slate-50 hover:border-navin-primary hover:bg-navin-light/30"
          )}
        >
          <div className={cn(
            "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
            value ? "bg-green-500" : "bg-slate-200"
          )}>
            <MapPin size={15} className={value ? "text-white" : "text-slate-500"} />
          </div>

          {value ? (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-green-700">Cabinet localisé ✓</p>
              <p className="text-xs text-green-600 truncate mt-0.5">{value}</p>
              {coords && (
                <p className="text-[10px] text-green-500 font-mono mt-0.5">
                  {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </p>
              )}
            </div>
          ) : (
            <div className="flex-1">
              <p className="text-sm font-semibold text-slate-600">Localiser sur la carte</p>
              <p className="text-xs text-slate-400 mt-0.5">Cliquez pour ouvrir la carte interactive</p>
            </div>
          )}

          <span className="text-xs font-semibold text-navin-primary flex-shrink-0">
            {value ? "Modifier →" : "Ouvrir →"}
          </span>
        </button>

        {error && (
          <p className="text-red-500 text-xs mt-1 flex items-center gap-1">
            <span>⚠</span> {error}
          </p>
        )}
      </div>

      {showModal && (
        <AdresseMapModal
          initialAddress={value}
          onClose={() => setShowModal(false)}
          onConfirm={(addr, c) => {
            onChange(addr, c);
            setShowModal(false);
          }}
        />
      )}
    </>
  );
}