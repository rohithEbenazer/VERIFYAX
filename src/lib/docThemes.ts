import type { CheckMode } from "../types";

export interface DocColorTheme {
  /** Subtle icon square bg + rich icon stroke */
  iconBox: string;
  /** Solid saturated accent dot / badge color */
  dot: string;
  /** Clean active card border + soft whisper tint */
  activeCard: string;
  /** Subtle hover border on inactive white cards */
  hoverBorder: string;
  /** Refined accent text (meets AA contrast on white) */
  accentText: string;
  /** Solid confident primary button / badge bg */
  solidBtn: string;
  /** Hover/drag wash inside the upload drop zone */
  dropActive: string;
  /** Soft border on drop zone when hovering/dragging */
  dropHoverBorder: string;
  /** Focus ring utility */
  focusRing: string;
  /** Hex accent for custom styling */
  hex: string;
}

export const AUTO_THEME: DocColorTheme = {
  iconBox: "bg-slate-100 text-slate-700",
  dot: "bg-blue-600",
  activeCard: "border-blue-600 bg-blue-50/40 ring-1 ring-blue-600/20",
  hoverBorder: "hover:border-slate-300",
  accentText: "text-blue-700",
  solidBtn: "bg-slate-900 hover:bg-slate-800 text-white",
  dropActive: "border-blue-500 bg-blue-50/40",
  dropHoverBorder: "hover:border-blue-400 hover:bg-blue-50/25",
  focusRing: "focus:ring-blue-600/30 focus:border-blue-600",
  hex: "#2563EB",
};

export const DOC_THEMES: Record<CheckMode, DocColorTheme> = {
  auto: AUTO_THEME,

  // 1. Aadhaar Card — Calibrated Saffron
  aadhaar: {
    iconBox: "bg-orange-50 text-orange-700 ring-1 ring-orange-200/70",
    dot: "bg-orange-600",
    activeCard: "border-orange-500 bg-orange-50/45 ring-1 ring-orange-500/20",
    hoverBorder: "hover:border-orange-300",
    accentText: "text-orange-700",
    solidBtn: "bg-orange-600 hover:bg-orange-700 text-white",
    dropActive: "border-orange-500 bg-orange-50/45",
    dropHoverBorder: "hover:border-orange-300 hover:bg-orange-50/25",
    focusRing: "focus:ring-orange-500/25 focus:border-orange-500",
    hex: "#EA580C",
  },

  // 2. e-Aadhaar — Deep Crimson
  "e-aadhaar": {
    iconBox: "bg-red-50 text-red-700 ring-1 ring-red-200/70",
    dot: "bg-red-600",
    activeCard: "border-red-500 bg-red-50/40 ring-1 ring-red-500/20",
    hoverBorder: "hover:border-red-300",
    accentText: "text-red-700",
    solidBtn: "bg-red-600 hover:bg-red-700 text-white",
    dropActive: "border-red-500 bg-red-50/40",
    dropHoverBorder: "hover:border-red-300 hover:bg-red-50/25",
    focusRing: "focus:ring-red-500/25 focus:border-red-500",
    hex: "#DC2626",
  },

  // 3. PAN Card — Classic Cerulean Sky
  pan: {
    iconBox: "bg-sky-50 text-sky-700 ring-1 ring-sky-200/70",
    dot: "bg-sky-600",
    activeCard: "border-sky-500 bg-sky-50/45 ring-1 ring-sky-500/20",
    hoverBorder: "hover:border-sky-300",
    accentText: "text-sky-700",
    solidBtn: "bg-sky-700 hover:bg-sky-800 text-white",
    dropActive: "border-sky-500 bg-sky-50/45",
    dropHoverBorder: "hover:border-sky-300 hover:bg-sky-50/25",
    focusRing: "focus:ring-sky-600/25 focus:border-sky-600",
    hex: "#0284C7",
  },

  // 4. PAN e-Card — Crisp Cyan
  "pan-ecard": {
    iconBox: "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200/70",
    dot: "bg-cyan-600",
    activeCard: "border-cyan-600 bg-cyan-50/45 ring-1 ring-cyan-600/20",
    hoverBorder: "hover:border-cyan-300",
    accentText: "text-cyan-800",
    solidBtn: "bg-cyan-700 hover:bg-cyan-800 text-white",
    dropActive: "border-cyan-600 bg-cyan-50/45",
    dropHoverBorder: "hover:border-cyan-300 hover:bg-cyan-50/25",
    focusRing: "focus:ring-cyan-600/25 focus:border-cyan-600",
    hex: "#0891B2",
  },

  // 5. Indian Passport — Diplomatic Indigo
  passport: {
    iconBox: "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200/70",
    dot: "bg-indigo-700",
    activeCard: "border-indigo-600 bg-indigo-50/45 ring-1 ring-indigo-600/20",
    hoverBorder: "hover:border-indigo-300",
    accentText: "text-indigo-700",
    solidBtn: "bg-indigo-700 hover:bg-indigo-800 text-white",
    dropActive: "border-indigo-600 bg-indigo-50/45",
    dropHoverBorder: "hover:border-indigo-300 hover:bg-indigo-50/25",
    focusRing: "focus:ring-indigo-600/25 focus:border-indigo-600",
    hex: "#4338CA",
  },

  // 6. Driving Licence — Authority Cobalt
  "driving-licence": {
    iconBox: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/70",
    dot: "bg-blue-600",
    activeCard: "border-blue-600 bg-blue-50/45 ring-1 ring-blue-600/20",
    hoverBorder: "hover:border-blue-300",
    accentText: "text-blue-700",
    solidBtn: "bg-blue-700 hover:bg-blue-800 text-white",
    dropActive: "border-blue-600 bg-blue-50/45",
    dropHoverBorder: "hover:border-blue-300 hover:bg-blue-50/25",
    focusRing: "focus:ring-blue-600/25 focus:border-blue-600",
    hex: "#1D4ED8",
  },

  // 7. Voter ID (EPIC) — Imperial Violet
  "voter-id": {
    iconBox: "bg-violet-50 text-violet-700 ring-1 ring-violet-200/70",
    dot: "bg-violet-600",
    activeCard: "border-violet-600 bg-violet-50/45 ring-1 ring-violet-600/20",
    hoverBorder: "hover:border-violet-300",
    accentText: "text-violet-700",
    solidBtn: "bg-violet-700 hover:bg-violet-800 text-white",
    dropActive: "border-violet-600 bg-violet-50/45",
    dropHoverBorder: "hover:border-violet-300 hover:bg-violet-50/25",
    focusRing: "focus:ring-violet-600/25 focus:border-violet-600",
    hex: "#6D28D9",
  },

  // 8. Ration Card — Warm Amber
  "ration-card": {
    iconBox: "bg-amber-50 text-amber-800 ring-1 ring-amber-200/70",
    dot: "bg-amber-600",
    activeCard: "border-amber-500 bg-amber-50/45 ring-1 ring-amber-500/20",
    hoverBorder: "hover:border-amber-300",
    accentText: "text-amber-800",
    solidBtn: "bg-amber-600 hover:bg-amber-700 text-white",
    dropActive: "border-amber-500 bg-amber-50/45",
    dropHoverBorder: "hover:border-amber-300 hover:bg-amber-50/25",
    focusRing: "focus:ring-amber-500/25 focus:border-amber-500",
    hex: "#D97706",
  },

  // 9. DigiLocker Document — Trust Purple
  digilocker: {
    iconBox: "bg-purple-50 text-purple-700 ring-1 ring-purple-200/70",
    dot: "bg-purple-600",
    activeCard: "border-purple-600 bg-purple-50/45 ring-1 ring-purple-600/20",
    hoverBorder: "hover:border-purple-300",
    accentText: "text-purple-700",
    solidBtn: "bg-purple-700 hover:bg-purple-800 text-white",
    dropActive: "border-purple-600 bg-purple-50/45",
    dropHoverBorder: "hover:border-purple-300 hover:bg-purple-50/25",
    focusRing: "focus:ring-purple-600/25 focus:border-purple-600",
    hex: "#7E22CE",
  },

  // 10. Ayushman Bharat — Healthcare Emerald
  "ayushman-bharat": {
    iconBox: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70",
    dot: "bg-emerald-600",
    activeCard: "border-emerald-600 bg-emerald-50/45 ring-1 ring-emerald-600/20",
    hoverBorder: "hover:border-emerald-300",
    accentText: "text-emerald-700",
    solidBtn: "bg-emerald-700 hover:bg-emerald-800 text-white",
    dropActive: "border-emerald-600 bg-emerald-50/45",
    dropHoverBorder: "hover:border-emerald-300 hover:bg-emerald-50/25",
    focusRing: "focus:ring-emerald-600/25 focus:border-emerald-600",
    hex: "#059669",
  },

  // 11. ABHA Health ID — Clinical Teal
  abha: {
    iconBox: "bg-teal-50 text-teal-700 ring-1 ring-teal-200/70",
    dot: "bg-teal-600",
    activeCard: "border-teal-600 bg-teal-50/45 ring-1 ring-teal-600/20",
    hoverBorder: "hover:border-teal-300",
    accentText: "text-teal-700",
    solidBtn: "bg-teal-700 hover:bg-teal-800 text-white",
    dropActive: "border-teal-600 bg-teal-50/45",
    dropHoverBorder: "hover:border-teal-300 hover:bg-teal-50/25",
    focusRing: "focus:ring-teal-600/25 focus:border-teal-600",
    hex: "#0D9488",
  },

  // 12. e-Shram Card — Warm Rose-Magenta
  "e-shram": {
    iconBox: "bg-pink-50 text-pink-700 ring-1 ring-pink-200/70",
    dot: "bg-pink-600",
    activeCard: "border-pink-600 bg-pink-50/45 ring-1 ring-pink-600/20",
    hoverBorder: "hover:border-pink-300",
    accentText: "text-pink-700",
    solidBtn: "bg-pink-700 hover:bg-pink-800 text-white",
    dropActive: "border-pink-600 bg-pink-50/45",
    dropHoverBorder: "hover:border-pink-300 hover:bg-pink-50/25",
    focusRing: "focus:ring-pink-600/25 focus:border-pink-600",
    hex: "#BE185D",
  },

  // 13. Senior Citizen ID — Dignified Plum
  "senior-citizen": {
    iconBox: "bg-fuchsia-50 text-fuchsia-800 ring-1 ring-fuchsia-200/70",
    dot: "bg-fuchsia-700",
    activeCard: "border-fuchsia-600 bg-fuchsia-50/45 ring-1 ring-fuchsia-600/20",
    hoverBorder: "hover:border-fuchsia-300",
    accentText: "text-fuchsia-800",
    solidBtn: "bg-fuchsia-700 hover:bg-fuchsia-800 text-white",
    dropActive: "border-fuchsia-600 bg-fuchsia-50/45",
    dropHoverBorder: "hover:border-fuchsia-300 hover:bg-fuchsia-50/25",
    focusRing: "focus:ring-fuchsia-600/25 focus:border-fuchsia-600",
    hex: "#A21CAF",
  },

  // 14. Bank Passbook — Reserve Forest Green
  "bank-passbook": {
    iconBox: "bg-green-50 text-green-800 ring-1 ring-green-200/70",
    dot: "bg-green-700",
    activeCard: "border-green-600 bg-green-50/45 ring-1 ring-green-600/20",
    hoverBorder: "hover:border-green-300",
    accentText: "text-green-800",
    solidBtn: "bg-green-700 hover:bg-green-800 text-white",
    dropActive: "border-green-600 bg-green-50/45",
    dropHoverBorder: "hover:border-green-300 hover:bg-green-50/25",
    focusRing: "focus:ring-green-600/25 focus:border-green-600",
    hex: "#15803D",
  },

  // 15. Landing Page / General Doc — Editorial Rose
  document: {
    iconBox: "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70",
    dot: "bg-rose-600",
    activeCard: "border-rose-500 bg-rose-50/45 ring-1 ring-rose-500/20",
    hoverBorder: "hover:border-rose-300",
    accentText: "text-rose-700",
    solidBtn: "bg-rose-700 hover:bg-rose-800 text-white",
    dropActive: "border-rose-500 bg-rose-50/45",
    dropHoverBorder: "hover:border-rose-300 hover:bg-rose-50/25",
    focusRing: "focus:ring-rose-500/25 focus:border-rose-500",
    hex: "#BE123C",
  },
};

export function getDocTheme(mode: CheckMode): DocColorTheme {
  return DOC_THEMES[mode] ?? AUTO_THEME;
}
