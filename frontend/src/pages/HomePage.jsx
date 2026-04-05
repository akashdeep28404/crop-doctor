import { useMemo, useState } from "react";
import { API_BASE_URL, getOrCreateSessionId } from "../api";

const LANGUAGES = [
  { code: "en", label: "English", voiceCode: "en-IN" },
  { code: "hi", label: "Hindi", voiceCode: "hi-IN" },
  { code: "pa", label: "Punjabi", voiceCode: "pa-IN" },
];

const EMPTY_DASHBOARD_TEXT = {
  title: "Result Dashboard",
  crop_label: "Crop Name",
  disease_label: "Detected Disease",
  confidence_label: "Confidence",
  treatment_label: "Treatment",
  pesticide_label: "Pesticide Recommendation",
  prevention_label: "Prevention Tips",
};

function getSeverity(result) {
  const d = (result?.disease_prediction?.disease_name || result?.detected_disease || "").toLowerCase();
  const conf = result?.disease_prediction?.confidence ?? result?.confidence ?? 0;
  if (d.includes("healthy")) {
    return {
      band: "healthy",
      chip: "Healthy",
      ring: "ring-emerald-400/80 shadow-[0_0_24px_-4px_rgba(52,211,153,0.5)]",
      bar: "bg-gradient-to-r from-emerald-500 to-teal-400",
      text: "text-emerald-900",
      chipBg: "bg-emerald-100 text-emerald-900 ring-emerald-200/80",
    };
  }
  if (conf >= 0.82) {
    return {
      band: "severe",
      chip: "Severe / high confidence",
      ring: "ring-rose-400/90 shadow-[0_0_28px_-4px_rgba(244,63,94,0.45)]",
      bar: "bg-gradient-to-r from-rose-600 to-orange-500",
      text: "text-rose-900",
      chipBg: "bg-rose-100 text-rose-900 ring-rose-200/80",
    };
  }
  return {
    band: "warning",
    chip: "Warning — verify in field",
    ring: "ring-amber-400/80 shadow-[0_0_24px_-4px_rgba(245,158,11,0.4)]",
    bar: "bg-gradient-to-r from-amber-500 to-wheat-400",
    text: "text-amber-950",
    chipBg: "bg-amber-100 text-amber-950 ring-amber-200/80",
  };
}

export default function HomePage() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [result, setResult] = useState(null);
  const [language, setLanguage] = useState("en");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [voiceMatches, setVoiceMatches] = useState([]);
  const [listening, setListening] = useState(false);
  const [geoNote, setGeoNote] = useState("");

  const activeLanguage = useMemo(
    () => LANGUAGES.find((item) => item.code === language) ?? LANGUAGES[0],
    [language],
  );

  const localized = result?.localized?.[language] ?? null;
  const labels = localized ?? EMPTY_DASHBOARD_TEXT;
  const severity = result ? getSeverity(result) : null;

  const onFileSelected = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError("");
  };

  const requestLocation = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGeoNote("Geolocation not available — map points optional.");
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGeoNote("GPS attached to this scan.");
          resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          setGeoNote("Location permission denied — continuing without GPS.");
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 8000 },
      );
    });

  const onAnalyze = async (event) => {
    event.preventDefault();
    if (!selectedFile) {
      setError("Please upload or capture a leaf image first.");
      return;
    }
    setIsLoading(true);
    setError("");
    const coords = await requestLocation();
    try {
      const payload = new FormData();
      payload.append("image", selectedFile);
      payload.append("session_id", getOrCreateSessionId());
      if (coords) {
        payload.append("latitude", String(coords.lat));
        payload.append("longitude", String(coords.lng));
      }

      const response = await fetch(`${API_BASE_URL}/predict`, {
        method: "POST",
        body: payload,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Prediction failed.");
      setResult(data);
    } catch (requestError) {
      setError(requestError.message || "Something went wrong during prediction.");
      setResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  const onSpeak = () => {
    if (!localized?.tts_text || !window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(localized.tts_text);
    utterance.lang = activeLanguage.voiceCode;
    utterance.rate = 1;
    utterance.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const startVoice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }
    const rec = new SR();
    rec.lang = activeLanguage.voiceCode;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.onresult = async (ev) => {
      const text = ev.results[0][0].transcript;
      setVoiceText(text);
      try {
        const res = await fetch(`${API_BASE_URL}/api/voice/suggest`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });
        const data = await res.json();
        if (res.ok) setVoiceMatches(data.matches || []);
      } catch {
        /* ignore */
      }
    };
    rec.start();
  };

  const confPct = result
    ? Math.round((result.disease_prediction?.confidence ?? result.confidence ?? 0) * 1000) / 10
    : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
      <header className="mb-10 animate-fade-up text-center opacity-0 [animation-delay:0.05s]">
        <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-brand-100/80 px-4 py-1 text-xs font-semibold uppercase tracking-widest text-brand-800 ring-1 ring-brand-200/60">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-500 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-600" />
          </span>
          Smart crop care
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight text-brand-950 md:text-5xl">
          <span className="text-gradient-brand">CropDoctor</span>{" "}
          <span className="text-brand-900">AI</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-brand-800/75 md:text-lg">
          Upload a leaf photo for disease and pest signals, live weather risk, and an explainability heatmap
          — built for demos that feel as good as they look.
        </p>
      </header>

      <section className="grid gap-8 lg:grid-cols-2">
        <form
          onSubmit={onAnalyze}
          className="card-interactive animate-fade-up rounded-3xl border border-brand-100/90 bg-white/90 p-6 shadow-card opacity-0 backdrop-blur-sm [animation-delay:0.12s] md:p-8"
        >
          <h2 className="font-display text-2xl font-semibold text-brand-950">1. Capture leaf image</h2>
          <p className="mt-2 text-sm leading-relaxed text-brand-800/70">
            Clear, shaded daylight photos work best. Any JPEG or PNG leaf close-up runs the pipeline.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <label
              htmlFor="upload-image"
              className="btn-shine cursor-pointer rounded-xl bg-gradient-to-r from-brand-700 to-brand-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:scale-[1.02] hover:shadow-lg hover:shadow-brand-600/30 active:scale-[0.98]"
            >
              Upload image
            </label>
            <input id="upload-image" type="file" accept="image/*" className="hidden" onChange={onFileSelected} />
            <label
              htmlFor="capture-image"
              className="cursor-pointer rounded-xl border-2 border-brand-300 bg-cream-50/80 px-5 py-2.5 text-sm font-semibold text-brand-800 transition hover:border-brand-500 hover:bg-brand-50"
            >
              Use camera
            </label>
            <input
              id="capture-image"
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={onFileSelected}
            />
          </div>

          <div className="mt-8 rounded-2xl border border-wheat-300/40 bg-gradient-to-br from-wheat-300/10 via-cream-50 to-brand-50/40 p-5 shadow-inner">
            <h3 className="font-display text-base font-semibold text-brand-950">Voice problem description</h3>
            <p className="mt-1 text-xs leading-relaxed text-brand-800/65">
              Example: “My tomato leaves have yellow spots.” We map phrases to likely conditions (demo
              rules).
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startVoice}
                disabled={listening}
                className={`rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white shadow-md transition ${
                  listening
                    ? "animate-pulse-soft bg-gradient-to-r from-rose-600 to-orange-500"
                    : "bg-gradient-to-r from-brand-900 to-brand-700 hover:scale-[1.02] hover:shadow-lg"
                } disabled:opacity-70`}
              >
                {listening ? "● Listening…" : "🎤 Start voice"}
              </button>
              {voiceText && (
                <span className="animate-fade-in text-xs text-brand-800/80 opacity-0 [animation-fill-mode:forwards]">
                  Heard: <em className="font-medium not-italic text-brand-900">“{voiceText}”</em>
                </span>
              )}
            </div>
            {voiceMatches.length > 0 && (
              <ul className="mt-4 space-y-2">
                {voiceMatches.map((m, i) => (
                  <li
                    key={i}
                    className="animate-fade-up rounded-xl border border-brand-100 bg-white/90 p-3 text-xs text-brand-800 opacity-0 shadow-sm [animation-fill-mode:forwards]"
                    style={{ animationDelay: `${0.08 * i}s` }}
                  >
                    <span className="font-semibold text-brand-900">{m.likely_disease}</span> on{" "}
                    {m.crop_name} — {m.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {selectedFile && (
            <p className="mt-5 animate-fade-in text-sm text-brand-800/70 opacity-0 [animation-fill-mode:forwards]">
              File: <span className="font-semibold text-brand-900">{selectedFile.name}</span>
            </p>
          )}
          {previewUrl && (
            <div className="group mt-5 overflow-hidden rounded-2xl border-2 border-brand-100 shadow-soft ring-1 ring-brand-900/5">
              <img
                src={previewUrl}
                alt="Leaf preview"
                className="h-72 w-full object-cover transition duration-700 ease-out group-hover:scale-105"
              />
            </div>
          )}
          {geoNote && (
            <p className="mt-4 flex items-center gap-2 text-xs font-medium text-brand-700/80">
              <span className="text-wheat-500">📍</span> {geoNote}
            </p>
          )}
          {error && (
            <p className="mt-4 animate-fade-in rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800 opacity-0 [animation-fill-mode:forwards]">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isLoading}
            className="btn-shine relative mt-8 flex w-full items-center justify-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-r from-brand-800 via-brand-700 to-brand-600 py-4 text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-brand-900/20 transition hover:shadow-xl hover:shadow-brand-700/25 disabled:cursor-not-allowed disabled:opacity-55"
          >
            {isLoading && (
              <span
                className="h-5 w-5 animate-spin-slow rounded-full border-2 border-white/30 border-t-white"
                aria-hidden
              />
            )}
            {isLoading ? "Running AI pipeline…" : "Run full analysis"}
          </button>
        </form>

        <div className="animate-fade-up space-y-4 opacity-0 [animation-delay:0.18s] [animation-fill-mode:forwards]">
          <div
            className={`rounded-3xl border border-brand-100/80 bg-white/95 p-6 shadow-card ring-2 transition-shadow duration-500 md:p-8 ${
              severity?.ring || "ring-transparent"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-brand-950">{labels.title}</h2>
                {severity && (
                  <span
                    className={`mt-2 inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ring-1 ${severity.chipBg}`}
                  >
                    {severity.chip}
                  </span>
                )}
              </div>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="cursor-pointer rounded-xl border-2 border-brand-200 bg-cream-50 px-4 py-2.5 text-sm font-medium text-brand-900 shadow-sm transition hover:border-brand-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-400/40"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            {result && (
              <div className="mt-6 animate-fade-up opacity-0 [animation-fill-mode:forwards]">
                <p className="text-xs font-bold uppercase tracking-widest text-brand-600/80">
                  {labels.confidence_label}
                </p>
                <div className="mt-2 h-4 w-full overflow-hidden rounded-full bg-brand-100 shadow-inner">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${severity?.bar || "bg-brand-500"}`}
                    style={{ width: `${Math.min(100, confPct)}%` }}
                  />
                </div>
                <p className="mt-2 text-right font-display text-lg font-bold text-brand-900">{confPct}%</p>
              </div>
            )}

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <ResultCard
                icon="🌱"
                label={labels.crop_label}
                value={localized?.crop_name ?? result?.crop_name ?? "—"}
                tone="slate"
                delay="0s"
              />
              <ResultCard
                icon="🦠"
                label={labels.disease_label}
                value={localized?.disease_name ?? result?.detected_disease ?? "—"}
                tone={severity?.band === "healthy" ? "green" : severity?.band === "severe" ? "red" : "amber"}
                delay="0.06s"
              />
            </div>

            <div className="mt-4 grid gap-4">
              <ResultCard
                icon="💊"
                label={labels.treatment_label}
                value={localized?.treatment ?? result?.recommendation?.treatment ?? "—"}
                tone="slate"
                delay="0.1s"
              />
              <ResultCard
                icon="🧪"
                label={labels.pesticide_label}
                value={localized?.pesticide ?? result?.recommendation?.pesticide ?? "—"}
                tone="slate"
                delay="0.14s"
              />
              <ResultCard
                icon="🛡️"
                label={labels.prevention_label}
                value={localized?.prevention ?? result?.recommendation?.prevention ?? "—"}
                tone="slate"
                delay="0.18s"
              />
            </div>

            {result?.pest_prediction && result.pest_prediction.pest_name !== "none" && (
              <div className="animate-fade-up rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50 to-fuchsia-50/50 p-5 opacity-0 shadow-sm [animation-delay:0.2s] [animation-fill-mode:forwards]">
                <p className="text-xs font-bold uppercase tracking-widest text-violet-800">Pest signal</p>
                <p className="mt-2 font-display text-lg font-semibold capitalize text-violet-950">
                  {result.pest_prediction.pest_name}{" "}
                  <span className="text-base font-normal text-violet-700">
                    ({(result.pest_prediction.confidence * 100).toFixed(1)}%)
                  </span>
                </p>
                <p className="mt-3 text-sm text-violet-900/90">
                  <span className="font-semibold">Treatment:</span>{" "}
                  {result.pest_prediction.recommendation?.treatment}
                </p>
                <p className="mt-1 text-sm text-violet-900/90">
                  <span className="font-semibold">Pesticide:</span>{" "}
                  {result.pest_prediction.recommendation?.pesticide}
                </p>
              </div>
            )}

            {result?.weather_risk && (
              <div className="animate-fade-up rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 to-cyan-50/40 p-5 opacity-0 shadow-sm [animation-delay:0.24s] [animation-fill-mode:forwards]">
                <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Weather risk</p>
                <p className="mt-2 font-display text-lg font-semibold capitalize text-sky-950">
                  {result.weather_risk.risk_level}{" "}
                  <span className="text-wheat-600">({result.weather_risk.risk_score}/100)</span>
                </p>
                <p className="mt-3 text-sm leading-relaxed text-sky-900/90">{result.weather_risk.summary}</p>
                <ul className="mt-3 list-none space-y-2 pl-0 text-sm text-sky-900/85">
                  {(result.weather_risk.factors || []).map((f, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="text-sky-500">▸</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 rounded-xl bg-white/60 px-3 py-2 text-xs text-sky-800/90 ring-1 ring-sky-100">
                  Humidity {result.weather_risk.weather?.humidity_pct}% · Temp{" "}
                  {result.weather_risk.weather?.temperature_c}°C · Rain ~24h{" "}
                  {result.weather_risk.weather?.rain_next_24h_mm} mm
                  {result.weather_risk.weather?.source === "mock" && (
                    <span className="mt-1 block text-[10px] text-sky-700/80">
                      Mock weather — set OPENWEATHER_API_KEY for live data
                    </span>
                  )}
                </p>
              </div>
            )}

            {result?.gradcam?.image && (
              <div className="animate-fade-up rounded-2xl border border-brand-100 bg-gradient-to-b from-cream-50 to-white p-5 opacity-0 [animation-delay:0.28s] [animation-fill-mode:forwards]">
                <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
                  Explainability (Grad-CAM)
                </p>
                <p className="text-xs text-brand-600/70">Mode: {result.gradcam.mode}</p>
                <img
                  src={result.gradcam.image}
                  alt="Grad-CAM overlay"
                  className="mt-3 max-h-64 w-full rounded-xl object-contain shadow-md ring-1 ring-brand-900/10 transition duration-500 hover:ring-brand-500/30"
                />
              </div>
            )}

            {result && (
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-brand-100 pt-6">
                <p className="w-full text-xs text-brand-700/70">
                  Inference <span className="font-semibold capitalize text-brand-900">{result.inference_mode}</span>{" "}
                  · Record #{result.record_id}
                </p>
                <button
                  onClick={onSpeak}
                  type="button"
                  className="rounded-xl border-2 border-brand-200 bg-cream-50 px-5 py-2.5 text-sm font-semibold text-brand-900 transition hover:border-brand-400 hover:bg-brand-50 active:scale-[0.98]"
                >
                  🔊 Speak result
                </button>
              </div>
            )}

            {!result && (
              <p className="mt-10 text-center text-sm italic text-brand-700/50">
                Run an analysis to populate this dashboard with AI insights.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

function ResultCard({ icon, label, value, tone, delay }) {
  const tones = {
    slate: "border-brand-100/90 bg-gradient-to-br from-white to-cream-50/80 hover:border-brand-200",
    green: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-teal-50/50 hover:border-emerald-300",
    amber: "border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-orange-50/40 hover:border-amber-300",
    red: "border-rose-200/80 bg-gradient-to-br from-rose-50/90 to-orange-50/40 hover:border-rose-300",
  };
  return (
    <div
      className={`card-interactive animate-fade-up rounded-2xl border p-4 opacity-0 shadow-sm [animation-fill-mode:forwards] ${tones[tone] || tones.slate}`}
      style={{ animationDelay: delay }}
    >
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-brand-600/75">
        <span className="text-base">{icon}</span>
        {label}
      </p>
      <p className="mt-2 text-sm font-medium leading-relaxed text-brand-950">{value}</p>
    </div>
  );
}
