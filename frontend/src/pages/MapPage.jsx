import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, Tooltip } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { API_BASE_URL } from "../api";

const defaultCenter = [20.5937, 78.9629];

export default function MapPage() {
  const [cells, setCells] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/map/aggregates`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Failed to load map data.");
        if (!cancelled) setCells(data.cells || []);
      } catch (e) {
        if (!cancelled) setError(e.message || "Map load failed.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const center = useMemo(() => {
    if (!cells.length) return defaultCenter;
    const lat = cells.reduce((s, c) => s + c.lat, 0) / cells.length;
    const lng = cells.reduce((s, c) => s + c.lng, 0) / cells.length;
    return [lat, lng];
  }, [cells]);

  const colorFor = (band) => {
    if (band === "high") return "#be123c";
    if (band === "moderate") return "#d97706";
    return "#0d9488";
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
      <header className="mb-8 animate-fade-up opacity-0 [animation-fill-mode:forwards]">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-600">Regional view</p>
        <h1 className="font-display text-3xl font-bold text-brand-950 md:text-4xl">Disease heatmap</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-brand-800/75 md:text-base">
          Aggregated scan locations from farmers who shared GPS. Warm tones = higher diseased ratio; teal =
          mostly healthy reports.
        </p>
      </header>

      {loading && (
        <div className="flex items-center gap-3 text-sm font-medium text-brand-700/80">
          <span className="h-5 w-5 animate-spin-slow rounded-full border-2 border-brand-200 border-t-brand-600" />
          Loading map layers…
        </div>
      )}
      {error && (
        <p className="animate-fade-in rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 opacity-0 [animation-fill-mode:forwards]">
          {error}
        </p>
      )}

      <div className="animate-fade-up overflow-hidden rounded-3xl border border-brand-100/90 bg-white/90 shadow-card opacity-0 [animation-delay:0.1s] [animation-fill-mode:forwards]">
        <div className="h-[480px] w-full">
          <MapContainer center={center} zoom={cells.length ? 6 : 5} scrollWheelZoom className="h-full w-full">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {cells.map((c) => (
              <CircleMarker
                key={`${c.lat}-${c.lng}`}
                center={[c.lat, c.lng]}
                radius={14 + Math.min(c.total_scans, 20)}
                pathOptions={{
                  color: colorFor(c.risk_band),
                  fillColor: colorFor(c.risk_band),
                  fillOpacity: 0.58,
                  weight: 2,
                }}
              >
                <Tooltip direction="top" opacity={1}>
                  {c.risk_band.toUpperCase()} risk · {c.total_scans} scans
                </Tooltip>
                <Popup>
                  <div className="font-sans text-sm text-brand-900">
                    <p className="font-semibold">Grid ({c.lat}, {c.lng})</p>
                    <p>Total scans: {c.total_scans}</p>
                    <p>Diseased ratio: {(c.disease_ratio * 100).toFixed(1)}%</p>
                    <p>Dominant label: {c.dominant_disease || "—"}</p>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      </div>

      <div className="mt-6 flex animate-fade-up flex-wrap gap-6 text-xs font-medium text-brand-800/80 opacity-0 [animation-delay:0.18s] [animation-fill-mode:forwards]">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 animate-pulse-soft rounded-full bg-rose-600 shadow-sm" /> High concentration
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-wheat-500 shadow-sm" /> Moderate
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-brand-600 shadow-sm" /> Mostly healthy
        </span>
      </div>
    </div>
  );
}
