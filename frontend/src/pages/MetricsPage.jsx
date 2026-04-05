import { useEffect, useState } from "react";
import { API_BASE_URL } from "../api";

export default function MetricsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/metrics/evaluation`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.detail || "Failed to load metrics.");
        setData(json);
      } catch (e) {
        setError(e.message || "Error");
      }
    })();
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-medium text-rose-800">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-16 text-brand-700/80">
        <span className="h-6 w-6 animate-spin-slow rounded-full border-2 border-brand-200 border-t-brand-600" />
        Loading evaluation dashboard…
      </div>
    );
  }

  const names = data.class_names || [];
  const matrix = data.confusion_matrix || [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:py-14">
      <header className="animate-fade-up opacity-0 [animation-fill-mode:forwards]">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-600">Model quality</p>
        <h1 className="font-display text-3xl font-bold text-brand-950 md:text-4xl">Evaluation dashboard</h1>
        <p className="mt-3 text-sm leading-relaxed text-brand-800/75 md:text-base">
          Loaded from{" "}
          <code className="rounded-lg bg-brand-100/80 px-2 py-0.5 font-mono text-xs text-brand-900">
            model/artifacts/evaluation_metrics.json
          </code>
        </p>
      </header>

      {data.generated_note && (
        <p className="mt-6 animate-fade-up rounded-2xl border border-wheat-300/60 bg-gradient-to-r from-wheat-300/15 to-amber-50/50 px-4 py-3 text-xs leading-relaxed text-amber-950 opacity-0 [animation-delay:0.06s] [animation-fill-mode:forwards]">
          {data.generated_note}
        </p>
      )}

      <div className="mt-8 grid animate-fade-up gap-4 opacity-0 [animation-delay:0.1s] [animation-fill-mode:forwards] sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Accuracy" value={data.accuracy} delay="0s" />
        <MetricCard label="Macro precision" value={data.macro_precision} delay="0.05s" />
        <MetricCard label="Macro recall" value={data.macro_recall} delay="0.1s" />
        <MetricCard label="Macro F1" value={data.macro_f1} delay="0.15s" />
      </div>

      {data.per_class && (
        <section className="mt-12 animate-fade-up opacity-0 [animation-delay:0.14s] [animation-fill-mode:forwards]">
          <h2 className="font-display text-xl font-semibold text-brand-950">Per-class metrics</h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-brand-100/90 bg-white/90 shadow-sm">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gradient-to-r from-brand-800 to-brand-700 text-xs font-bold uppercase tracking-wider text-white">
                <tr>
                  <th className="px-4 py-3">Class</th>
                  <th className="px-4 py-3">Precision</th>
                  <th className="px-4 py-3">Recall</th>
                  <th className="px-4 py-3">F1</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.per_class).map(([cls, m], i) => (
                  <tr
                    key={cls}
                    className="border-t border-brand-100/80 transition-colors hover:bg-brand-50/50"
                  >
                    <td className="px-4 py-3 font-mono text-xs font-medium text-brand-900">{cls}</td>
                    <td className="px-4 py-3 text-brand-800">{m.precision?.toFixed?.(3) ?? m.precision}</td>
                    <td className="px-4 py-3 text-brand-800">{m.recall?.toFixed?.(3) ?? m.recall}</td>
                    <td className="px-4 py-3 font-semibold text-brand-800">{m.f1?.toFixed?.(3) ?? m.f1}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {matrix.length > 0 && (
        <section className="mt-12 animate-fade-up opacity-0 [animation-delay:0.2s] [animation-fill-mode:forwards]">
          <h2 className="font-display text-xl font-semibold text-brand-950">Confusion matrix</h2>
          <p className="mt-1 text-xs text-brand-700/70">Rows = actual, columns = predicted</p>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-brand-100/90 bg-cream-50/50 p-3 shadow-inner">
            <table className="border-collapse text-xs">
              <thead>
                <tr>
                  <th className="border border-brand-200/60 bg-brand-800/90 p-1.5 text-white" />
                  {names.map((n, i) => (
                    <th
                      key={i}
                      className="max-w-[120px] border border-brand-200/60 bg-brand-700/90 p-1.5 text-[10px] font-medium text-white/95"
                      title={n}
                    >
                      {n.replace("___", " ")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((row, ri) => (
                  <tr key={ri}>
                    <th
                      className="max-w-[140px] border border-brand-200/60 bg-brand-100/90 p-1.5 text-left text-[10px] font-semibold text-brand-900"
                      title={names[ri]}
                    >
                      {(names[ri] || ri).toString().replace("___", " ")}
                    </th>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className="border border-brand-100 p-1.5 text-center font-medium text-brand-900 transition hover:ring-2 hover:ring-brand-400/40"
                        style={{ background: heatColor(cell) }}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function MetricCard({ label, value, delay }) {
  let display = value ?? "—";
  if (typeof value === "number") {
    display = value <= 1 ? `${(value * 100).toFixed(2)}%` : `${value.toFixed(2)}%`;
  }
  return (
    <div
      className="card-interactive animate-fade-up rounded-2xl border border-brand-100/90 bg-gradient-to-br from-white to-brand-50/40 p-5 opacity-0 shadow-sm [animation-fill-mode:forwards]"
      style={{ animationDelay: delay }}
    >
      <p className="text-xs font-bold uppercase tracking-widest text-brand-600/80">{label}</p>
      <p className="mt-2 font-display text-3xl font-bold text-gradient-brand">{display}</p>
    </div>
  );
}

function heatColor(v) {
  const max = 50;
  const t = Math.min(1, v / max);
  const r = Math.round(200 + 55 * t);
  const g = Math.round(230 - 80 * t);
  const b = Math.round(220 - 40 * t);
  return `rgb(${r},${g},${b})`;
}
