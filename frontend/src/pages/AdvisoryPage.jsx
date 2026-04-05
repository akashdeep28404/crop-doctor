import { useEffect, useState } from "react";
import { API_BASE_URL } from "../api";

export default function AdvisoryPage() {
  const [data, setData] = useState(null);
  const [crop, setCrop] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    setError("");
    try {
      const q = crop ? `?crop=${encodeURIComponent(crop)}` : "";
      const res = await fetch(`${API_BASE_URL}/api/advisory${q}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail || "Failed to load advisory.");
      setData(json);
    } catch (e) {
      setError(e.message || "Error");
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:py-14">
      <header className="animate-fade-up opacity-0 [animation-fill-mode:forwards]">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-wheat-600">Economy &amp; practice</p>
        <h1 className="font-display text-3xl font-bold text-brand-950 md:text-4xl">Market &amp; farmer advisory</h1>
        <p className="mt-3 text-sm leading-relaxed text-brand-800/75 md:text-base">
          Demo-friendly panel with indicative prices and agronomy tips — polished for hackathon storytelling.
        </p>
      </header>

      <div className="mt-8 flex animate-fade-up flex-wrap items-end gap-4 opacity-0 [animation-delay:0.08s] [animation-fill-mode:forwards]">
        <label className="text-sm font-semibold text-brand-900">
          Filter crop
          <input
            value={crop}
            onChange={(e) => setCrop(e.target.value)}
            placeholder="e.g. Tomato"
            className="mt-2 block w-48 rounded-xl border-2 border-brand-200 bg-white/90 px-4 py-2.5 text-sm shadow-sm transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-400/30"
          />
        </label>
        <button
          type="button"
          onClick={load}
          className="btn-shine rounded-xl bg-gradient-to-r from-wheat-500 to-amber-600 px-6 py-2.5 text-sm font-bold uppercase tracking-wide text-white shadow-md transition hover:scale-[1.02] hover:shadow-lg"
        >
          Apply
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </p>
      )}

      {data && (
        <>
          {data.disclaimer && (
            <p className="mt-6 animate-fade-in rounded-2xl border border-brand-100 bg-cream-50/90 px-4 py-3 text-xs leading-relaxed text-brand-800/80 opacity-0 [animation-fill-mode:forwards]">
              {data.disclaimer}
            </p>
          )}

          <section className="mt-10">
            <h2 className="font-display text-xl font-semibold text-brand-950">
              <span className="mr-2" aria-hidden>
                📊
              </span>
              Indicative market prices
            </h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {(data.market_prices || []).map((p, i) => (
                <div
                  key={p.crop}
                  className="card-interactive animate-fade-up rounded-2xl border border-brand-100/80 bg-gradient-to-br from-white via-cream-50/50 to-brand-50/30 p-6 opacity-0 shadow-card [animation-fill-mode:forwards]"
                  style={{ animationDelay: `${0.06 * i}s` }}
                >
                  <p className="text-sm font-bold uppercase tracking-wide text-brand-700">{p.crop}</p>
                  <p className="mt-3 font-display text-3xl font-bold text-brand-950">
                    ₹{p.price_inr}
                    <span className="text-base font-medium text-brand-700/70"> / {p.unit}</span>
                  </p>
                  <p className="mt-2 text-xs text-brand-800/65">{p.market}</p>
                  <p className="mt-3 inline-flex rounded-full bg-wheat-300/25 px-3 py-1 text-xs font-bold text-wheat-700 ring-1 ring-wheat-400/40">
                    Trend: {p.trend}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-12 animate-fade-up rounded-2xl border border-brand-100/90 bg-white/80 p-6 opacity-0 [animation-delay:0.12s] [animation-fill-mode:forwards] shadow-sm md:p-8">
            <h2 className="font-display text-xl font-semibold text-brand-950">
              <span className="mr-2" aria-hidden>
                🌾
              </span>
              Harvesting tips
            </h2>
            <ul className="mt-4 list-none space-y-3 pl-0 text-sm leading-relaxed text-brand-800/90">
              {(data.harvesting_tips || []).map((t, i) => (
                <li key={i} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                    {i + 1}
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8 animate-fade-up rounded-2xl border-2 border-wheat-400/40 bg-gradient-to-br from-wheat-300/20 via-amber-50/60 to-orange-50/40 p-6 opacity-0 [animation-delay:0.18s] [animation-fill-mode:forwards] shadow-md md:p-8">
            <h2 className="font-display text-xl font-semibold text-amber-950">
              <span className="mr-2" aria-hidden>
                🗓️
              </span>
              Seasonal advice
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-amber-950/90">{data.seasonal_advice}</p>
          </section>
        </>
      )}
    </div>
  );
}
