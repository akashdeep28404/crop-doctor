/** Trim + strip trailing slash so fetch never sees broken URLs like "http://host:8001 /predict". */
function normalizeApiBase(url) {
  return String(url ?? "")
    .trim()
    .replace(/\/+$/, "");
}

const fromEnv = normalizeApiBase(import.meta.env.VITE_API_URL);
export const API_BASE_URL = fromEnv || "http://127.0.0.1:8000";

const SESSION_KEY = "cropdoctor_session_id";

export function getOrCreateSessionId() {
  let sid = localStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = `farmer-${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
    localStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

export function getSessionId() {
  return localStorage.getItem(SESSION_KEY) || getOrCreateSessionId();
}

export function assetUrl(path) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}
