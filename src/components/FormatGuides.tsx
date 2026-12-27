import { useState, type ComponentType } from "react";
import {
  Activity,
  Briefcase,
  Car,
  Check,
  CreditCard,
  FileCheck2,
  FileText,
  Fingerprint,
  Globe,
  HeartPulse,
  Landmark,
  QrCode,
  Shield,
  ShoppingBag,
  UserCheck,
  Vote,
} from "lucide-react";
import { DOC_CATALOG, DOC_GROUPS, type DocGroup } from "../lib/docCatalog";
import { DOC_THEMES } from "../lib/docThemes";
import type { CheckMode } from "../types";

interface FormatGuidesProps {
  selectedMode: CheckMode;
  onSelectMode: (mode: CheckMode) => void;
}

const DOC_ICONS: Record<Exclude<CheckMode, "auto">, ComponentType<{ className?: string }>> = {
  aadhaar: Fingerprint,
  "e-aadhaar": FileCheck2,
  pan: CreditCard,
  "pan-ecard": QrCode,
  passport: Globe,
  "driving-licence": Car,
  "voter-id": Vote,
  "ration-card": ShoppingBag,
  digilocker: Shield,
  "ayushman-bharat": HeartPulse,
  abha: Activity,
  "e-shram": Briefcase,
  "senior-citizen": UserCheck,
  "bank-passbook": Landmark,
  document: FileText,
};

export function FormatGuides({ selectedMode, onSelectMode }: FormatGuidesProps) {
  const [group, setGroup] = useState<DocGroup>("all");

  const filtered =
    group === "all" ? DOC_CATALOG : DOC_CATALOG.filter((item) => item.group === group);

  return (
    <section id="formats" className="scroll-mt-20 max-w-5xl mx-auto px-5 pb-16 md:pb-20">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-5">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            Supported formats
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select a document type to pre-configure the checker above.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-0.5 p-1 bg-slate-100 rounded-lg border border-slate-200/70 self-start sm:self-auto"
          role="tablist"
          aria-label="Filter formats"
        >
          {DOC_GROUPS.map((g) => {
            const active = group === g.id;
            return (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGroup(g.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Crisp white document specimen cards with surgical per-document color identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((doc) => {
          const active = selectedMode === doc.id;
          const theme = DOC_THEMES[doc.id];
          const Icon = DOC_ICONS[doc.id];
          return (
            <button
              key={doc.id}
              type="button"
              onClick={() => onSelectMode(doc.id)}
              aria-pressed={active}
              className={`group text-left p-3.5 rounded-xl border transition-all duration-150 cursor-pointer flex items-center gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                active
                  ? theme.activeCard
                  : `bg-white border-slate-200/90 ${theme.hoverBorder} hover:shadow-[0_4px_14px_-6px_rgba(15,23,42,0.1)]`
              }`}
            >
              <span
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${theme.iconBox}`}
                aria-hidden="true"
              >
                <Icon className="w-[18px] h-[18px]" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900 leading-snug">
                  {doc.shortLabel}
                </div>
                <div className="font-mono text-[11px] text-slate-500 mt-0.5 font-tabular truncate">
                  {doc.pattern}
                </div>
              </div>

              {active && (
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${theme.dot} text-white`}
                  aria-hidden="true"
                >
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
