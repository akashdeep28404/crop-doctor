import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL, getSessionId } from "../api";

function formatDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export default function HistoryPage() {
  const [sessionId, setSessionId] = useState("");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [noteDrafts, setNoteDrafts] = useState({});

  useEffect(() => {
    setSessionId(getSessionId());
  }, []);

  const load = async (sid) => {
    if (!sid) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/api/history?session_id=${encodeURIComponent(sid)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to load history.");
      setEvents(data.events || []);
    } catch (e) {
      setError(e.message || "Error");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (sessionId) load(sessionId);
  }, [sessionId]);

  const timeline = useMemo(() => events, [events]);

  const markTreated = async (id) => {
    const notes = noteDrafts[id] || "Treated — follow-up scouting scheduled.";
    const res = await fetch(`${API_BASE_URL}/api/history/${id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "treated", farmer_notes: notes }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.detail || "Update failed.");
      return;
    }
    load(sessionId);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:py-14">
      <header className="animate-fade-up opacity-0 [animation-fill-mode:forwards]">
        <p className="mb-2 text-xs font-bold uppercase tracking-widest text-brand-600">Your field log</p>
        <h1 className="font-display text-3xl font-bold text-brand-950 md:text-4xl">Field history timeline</h1>
        <p className="mt-3 text-sm leading-relaxed text-brand-800/75 md:text-base">
          Tracks scans for this device session. Use the same browser to see your timeline after multiple field
          visits.
        </p>
      </header>

      <div className="mt-8 flex animate-fade-up flex-col gap-4 opacity-0 [animation-delay:0.08s] [animation-fill-mode:forwards] sm:flex-row sm:items-end">
        <label className="flex-1 text-sm font-semibold text-brand-900">
          Session ID
          <input
            value={sessionId}
            onChange={(e) => setSessionId(e.target.value)}
            className="mt-2 w-full rounded-xl border-2 border-brand-200 bg-white/90 px-4 py-3 text-sm text-brand-900 shadow-sm transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-400/30"
          />
        </label>
        <button
          type="button"
          onClick={() => load(sessionId)}
          className="btn-shine rounded-xl bg-gradient-to-r from-brand-700 to-brand-600 px-6 py-3 text-sm font-bold uppercase tracking-wide text-white shadow-md transition hover:scale-[1.02] hover:shadow-lg"
        >
          Refresh
        </button>
      </div>

      {loading && (
        <p className="mt-6 flex items-center gap-2 text-sm font-medium text-brand-700/80">
          <span className="h-4 w-4 animate-spin-slow rounded-full border-2 border-brand-200 border-t-brand-600" />
          Loading…
        </p>
      )}
      {error && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </p>
      )}

      <ol className="relative mt-10 border-l-2 border-brand-200/80 pl-8">
        {timeline.map((ev, idx) => {
          const healthy = (ev.disease || "").toLowerCase().includes("healthy");
          return (
            <li
              key={ev.id}
              className="animate-fade-up mb-10 ml-0 opacity-0 [animation-fill-mode:forwards]"
              style={{ animationDelay: `${0.06 * idx}s` }}
            >
              <span className="absolute -left-[11px] mt-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-brand-500 to-brand-700 shadow-md ring-4 ring-brand-100" />
              <time className="text-xs font-bold uppercase tracking-widest text-brand-600">
                {formatDate(ev.timestamp)}
              </time>
              <div
                className={`card-interactive mt-3 rounded-2xl border-2 p-5 shadow-sm ${
                  healthy
                    ? "border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/40"
                    : "border-wheat-300/50 bg-gradient-to-br from-amber-50/80 to-orange-50/30"
                }`}
              >
                <p className="font-display text-lg font-semibold text-brand-950">
                  {ev.crop_name} — {ev.disease}{" "}
                  <span className="text-sm font-normal text-brand-700/80">
                    ({(ev.confidence * 100).toFixed(1)}% confidence)
                  </span>
                </p>
                {ev.pest_name && ev.pest_name !== "none" && (
                  <p className="mt-2 text-sm text-brand-800/85">
                    Pest signal: <span className="font-semibold capitalize text-violet-800">{ev.pest_name}</span> (
                    {(ev.pest_confidence * 100).toFixed(0)}%)
                  </p>
                )}
                <p className="mt-2 text-sm text-brand-800/75">
                  Status: <span className="font-semibold capitalize text-brand-900">{ev.status}</span>
                  {ev.farmer_notes ? ` — ${ev.farmer_notes}` : ""}
                </p>
                {ev.risk_level && (
                  <p className="mt-1 text-sm text-brand-800/70">
                    Weather risk at scan: <span className="capitalize font-medium">{ev.risk_level}</span>
                  </p>
                )}
                {ev.status !== "treated" && !healthy && (
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input
                      placeholder="Treatment note (e.g., copper spray applied)"
                      value={noteDrafts[ev.id] ?? ""}
                      onChange={(e) => setNoteDrafts((d) => ({ ...d, [ev.id]: e.target.value }))}
                      className="flex-1 rounded-xl border-2 border-brand-200 bg-white/90 px-4 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-400/25"
                    />
                    <button
                      type="button"
                      onClick={() => markTreated(ev.id)}
                      className="rounded-xl bg-brand-950 px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white shadow-md transition hover:bg-brand-900 active:scale-[0.98]"
                    >
                      Mark treated
                    </button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {!loading && !timeline.length && (
        <p className="mt-10 text-center text-sm italic text-brand-700/55">
          No scans yet. Run a detection from the Scan page.
        </p>
      )}
    </div>
  );
}
