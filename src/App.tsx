import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { DocumentChecker } from "./components/DocumentChecker";
import { FormatGuides } from "./components/FormatGuides";
import type { CheckMode } from "./types";

export default function App() {
  const [selectedMode, setSelectedMode] = useState<CheckMode>("auto");
  const [activeTool, setActiveTool] = useState<"upload" | "number">("upload");
  const [resetSignal, setResetSignal] = useState(0);

  const jumpTo = (id: string, tool?: "upload" | "number") => {
    if (tool) setActiveTool(tool);
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    });
  };

  const handlePickFormat = (mode: CheckMode) => {
    setSelectedMode(mode);
    setActiveTool("upload");
    setResetSignal((n) => n + 1);
    requestAnimationFrame(() => {
      document.getElementById("checker")?.scrollIntoView({ behavior: "smooth" });
    });
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-900">
      {/* Crisp Architectural Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-5 h-15 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-[15px] font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-[var(--font-display)]"
          >
            <span className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            </span>
            <span>DocVerify</span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden sm:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => jumpTo("checker", "upload")}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Verify
            </button>
            <button
              type="button"
              onClick={() => jumpTo("checker", "number")}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              ID Check
            </button>
            <a
              href="#formats"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Formats
            </a>
          </nav>

          <button
            type="button"
            onClick={() => jumpTo("checker", "upload")}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Upload
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Focused Editorial Intro */}
        <section className="max-w-5xl mx-auto px-5 pt-10 pb-6 md:pt-12 md:pb-6">
          <h1
            className="font-bold tracking-[-0.03em] text-slate-900 leading-[1.12] text-balance max-w-2xl"
            style={{ fontSize: "clamp(1.85rem, 3.4vw, 2.65rem)" }}
          >
            Verify Indian documents with confidence.
          </h1>
        </section>

        {/* Primary Verification Workspace */}
        <DocumentChecker
          mode={selectedMode}
          onModeChange={setSelectedMode}
          activeTab={activeTool}
          onTabChange={setActiveTool}
          resetSignal={resetSignal}
        />

        {/* Supported Formats Directory */}
        <FormatGuides selectedMode={selectedMode} onSelectMode={handlePickFormat} />
      </main>

      {/* Calm Hairline Footer */}
      <footer className="bg-white border-t border-slate-200/80">
        <div className="max-w-5xl mx-auto px-5 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500">
          <span>© 2026 DocVerify · Free &amp; stateless — uploaded files are never stored</span>
          <span>Screening check only · Not linked to government databases</span>
        </div>
      </footer>
    </div>
  );
}
