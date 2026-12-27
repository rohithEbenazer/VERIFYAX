import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  FileText,
  Loader2,
  Trash2,
  Upload,
} from "lucide-react";
import { getDocTheme } from "../lib/docThemes";
import {
  clearHashRegistry,
  getHashRegistry,
  recordHashInRegistry,
  runClientForensics,
} from "../lib/forensics";
import type { CheckMode, DocumentCheckResult, UploadedFilePayload } from "../types";
import { NumberChecker } from "./NumberChecker";
import { ReportView } from "./ReportView";

const MAX_BYTES = 6 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

interface DocumentCheckerProps {
  mode: CheckMode;
  onModeChange: (mode: CheckMode) => void;
  activeTab: "upload" | "number";
  onTabChange: (tab: "upload" | "number") => void;
  resetSignal?: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentChecker({
  mode,
  onModeChange,
  activeTab,
  onTabChange,
  resetSignal = 0,
}: DocumentCheckerProps) {
  const [maskPii, setMaskPii] = useState(true);
  const [file, setFile] = useState<UploadedFilePayload | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DocumentCheckResult | null>(null);
  const [historyCount, setHistoryCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const theme = getDocTheme(mode);

  useEffect(() => {
    setHistoryCount(getHashRegistry().length);
  }, []);

  useEffect(() => {
    if (resetSignal > 0) {
      setResult(null);
      setError(null);
    }
  }, [resetSignal]);

  const readFile = (selected: File) => {
    setError(null);
    setResult(null);

    if (!ACCEPTED_TYPES.includes(selected.type)) {
      setError("Please upload a JPG, PNG, WEBP image or a PDF document.");
      return;
    }
    if (selected.size > MAX_BYTES) {
      setError("File must be smaller than 6 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = typeof reader.result === "string" ? reader.result : "";
        const base64Data = dataUrl.includes(",") ? dataUrl.split(",")[1] || "" : "";
        const arrayBuffer = await selected.arrayBuffer();
        setFile({
          fileName: selected.name,
          mimeType: selected.type,
          size: selected.size,
          base64Data,
          rawBytes: new Uint8Array(arrayBuffer),
          previewUrl: selected.type.startsWith("image/") ? dataUrl : null,
        });
      } catch {
        setError("Could not read this file. Please try selecting it again.");
      }
    };
    reader.onerror = () => {
      setError("Could not read this file. Please try again.");
    };
    reader.readAsDataURL(selected);
  };

  const handleRunCheck = async () => {
    if (!file) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const { forensics, duplicate } = await runClientForensics(
        file.rawBytes,
        file.mimeType,
        file.previewUrl
      );

      const response = await fetch("/api/check-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileData: file.base64Data,
          mimeType: file.mimeType,
          fileName: file.fileName,
          mode,
          maskPii,
          clientElaRisk: forensics.isImage ? forensics.elaRisk : null,
          clientEditingTool: forensics.editingSoftwareDetected || "",
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string" ? payload.error : "Check failed. Please try again."
        );
      }

      const merged = payload as DocumentCheckResult;
      merged.forensics = forensics;
      merged.duplicate = duplicate;

      if (duplicate.status !== "exact_duplicate") {
        recordHashInRegistry({
          sha256: forensics.sha256,
          dhash: forensics.dhash,
          detectedType: merged.detectedType,
          classification: merged.classification,
          checkedAt: new Date().toISOString(),
          fileName: file.fileName,
        });
        setHistoryCount(getHashRegistry().length);
      }

      setResult(merged);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <section id="checker" className="scroll-mt-20 max-w-5xl mx-auto px-5 pb-12">
      {result && activeTab === "upload" ? (
        <ReportView
          result={result}
          originalPreviewUrl={file?.previewUrl ?? null}
          onReset={handleReset}
        />
      ) : (
        <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden studio-card">
          {/* Calm Studio Toolbar */}
          <div className="px-5 py-3 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-slate-50/70">
            <div
              className="inline-flex items-center gap-0.5 p-1 bg-slate-200/60 rounded-lg self-start"
              role="tablist"
              aria-label="Tool mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "upload"}
                onClick={() => onTabChange("upload")}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === "upload"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Upload Document
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "number"}
                onClick={() => onTabChange("number")}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === "number"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Check ID Number
              </button>
            </div>

            {activeTab === "upload" && (
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative flex items-center">
                  <span
                    className={`w-2 h-2 rounded-full absolute left-3 pointer-events-none ${theme.dot}`}
                    aria-hidden="true"
                  />
                  <label htmlFor="doc-type-select" className="sr-only">
                    Document type
                  </label>
                  <select
                    id="doc-type-select"
                    value={mode}
                    onChange={(e) => {
                      setError(null);
                      onModeChange(e.target.value as CheckMode);
                    }}
                    className={`pl-7 pr-7 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 cursor-pointer transition-colors ${theme.focusRing}`}
                  >
                    <option value="auto">Auto-Detect</option>
                    <optgroup label="Identity & Tax">
                      <option value="aadhaar">Aadhaar Card</option>
                      <option value="e-aadhaar">e-Aadhaar</option>
                      <option value="pan">PAN Card</option>
                      <option value="pan-ecard">PAN e-Card</option>
                    </optgroup>
                    <optgroup label="Travel & Voting">
                      <option value="passport">Indian Passport</option>
                      <option value="driving-licence">Driving Licence</option>
                      <option value="voter-id">Voter ID (EPIC)</option>
                    </optgroup>
                    <optgroup label="Health & Welfare">
                      <option value="ration-card">Ration Card</option>
                      <option value="ayushman-bharat">Ayushman Bharat Card</option>
                      <option value="abha">ABHA Health ID Card</option>
                      <option value="e-shram">e-Shram Card</option>
                      <option value="senior-citizen">Senior Citizen ID Card</option>
                    </optgroup>
                    <optgroup label="Banking, Digital & Other">
                      <option value="digilocker">DigiLocker Document</option>
                      <option value="bank-passbook">Bank Passbook</option>
                      <option value="document">Landing Page / General PDF</option>
                    </optgroup>
                  </select>
                </div>

                {/* Crisp Accessible Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={maskPii}
                  onClick={() => setMaskPii((prev) => !prev)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap"
                >
                  <span
                    className={`relative inline-flex h-4.5 w-8 items-center rounded-full transition-colors duration-150 ${
                      maskPii ? "bg-emerald-600" : "bg-slate-300"
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                        maskPii ? "translate-x-4" : "translate-x-0.5"
                      }`}
                    />
                  </span>
                  <span>Mask IDs</span>
                </button>
              </div>
            )}
          </div>

          {activeTab === "number" ? (
            <NumberChecker embedded />
          ) : (
            <div className="p-5 md:p-7">
              <input
                ref={inputRef}
                id="document-upload-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                className="sr-only"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) readFile(chosen);
                }}
              />

              {error && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2.5 text-sm text-red-900"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {!file ? (
                <>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => inputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        inputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const dropped = e.dataTransfer.files?.[0];
                      if (dropped) readFile(dropped);
                    }}
                    className={`w-full rounded-xl border border-dashed px-6 py-16 md:py-20 text-center transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 ${
                      isDragging
                        ? theme.dropActive
                        : `border-slate-300 bg-[#FAFBFD] ${theme.dropHoverBorder}`
                    }`}
                  >
                    <div
                      className={`mx-auto w-12 h-12 rounded-xl flex items-center justify-center mb-4 transition-transform duration-150 ${theme.iconBox} ${
                        isDragging ? "scale-105" : ""
                      }`}
                    >
                      <Upload className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <p className="text-[15px] font-semibold text-slate-900">
                      Drop your document here, or{" "}
                      <span className={`${theme.accentText} underline decoration-current/40 underline-offset-2`}>
                        browse files
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 mt-1.5">
                      JPG, PNG, WEBP, or PDF · up to 6 MB · never saved
                    </p>
                  </div>

                  {historyCount > 0 && (
                    <div className="mt-4 flex items-center justify-end gap-2 text-xs text-slate-500">
                      <span className="font-tabular">{historyCount} local hashes saved for duplicate check</span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          clearHashRegistry();
                          setHistoryCount(0);
                        }}
                        className="text-slate-700 hover:text-slate-900 font-medium underline underline-offset-2 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-7 items-center">
                  <div className="md:col-span-7 bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex items-center justify-center min-h-[250px] max-h-[380px] overflow-hidden">
                    {file.previewUrl ? (
                      <img
                        src={file.previewUrl}
                        alt={`Preview of ${file.fileName}`}
                        className="max-h-[340px] w-auto object-contain rounded-lg shadow-sm"
                      />
                    ) : (
                      <div className="text-center py-8 px-4">
                        <div
                          className={`mx-auto w-12 h-12 rounded-xl ${theme.iconBox} flex items-center justify-center mb-3`}
                        >
                          <FileText className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <p className="text-sm font-semibold text-slate-900 break-all">
                          {file.fileName}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">{formatBytes(file.size)}</p>
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-5 space-y-5">
                    <div>
                      <p className="text-xs font-medium text-slate-500 mb-1">Ready to inspect</p>
                      <h3 className="text-base font-semibold text-slate-900 break-all leading-snug">
                        {file.fileName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1 font-tabular">
                        {file.mimeType
                          .replace("application/", "")
                          .replace("image/", "")
                          .toUpperCase()}
                        {" · "}
                        {formatBytes(file.size)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleRunCheck}
                      className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg shadow-sm transition-colors duration-150 cursor-pointer disabled:opacity-70 whitespace-nowrap ${theme.solidBtn}`}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          Verifying document...
                        </>
                      ) : (
                        <>
                          Verify Document
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => inputRef.current?.click()}
                        className="text-slate-700 hover:text-slate-900 font-medium cursor-pointer disabled:opacity-50"
                      >
                        Replace file
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleReset}
                        className="inline-flex items-center gap-1 text-slate-500 hover:text-red-700 font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
