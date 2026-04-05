import { NavLink } from "react-router-dom";

const linkClass = ({ isActive }) =>
  `relative rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-300 ${
    isActive
      ? "bg-gradient-to-br from-brand-700 to-brand-800 text-white shadow-md shadow-brand-800/25"
      : "text-brand-800/80 hover:bg-brand-50 hover:text-brand-900"
  }`;

export default function NavBar() {
  return (
    <nav className="sticky top-0 z-50 glass-nav">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <NavLink
          to="/"
          className="group flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-brand-900"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-brand-800 text-lg text-white shadow-md transition-transform duration-300 group-hover:scale-105 group-hover:shadow-glow">
            🌿
          </span>
          <span className="bg-gradient-to-r from-brand-900 to-brand-700 bg-clip-text text-transparent">
            CropDoctor
          </span>
          <span className="hidden font-sans text-sm font-medium text-wheat-500 sm:inline">AI</span>
        </NavLink>
        <div className="flex flex-wrap gap-1.5">
          <NavLink to="/" className={linkClass} end>
            Scan
          </NavLink>
          <NavLink to="/map" className={linkClass}>
            Disease Map
          </NavLink>
          <NavLink to="/history" className={linkClass}>
            Field History
          </NavLink>
          <NavLink to="/metrics" className={linkClass}>
            Model Metrics
          </NavLink>
          <NavLink to="/advisory" className={linkClass}>
            Market
          </NavLink>
        </div>
      </div>
    </nav>
  );
}
