import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Printer,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type { DocumentCheckResult } from "../types";

interface ReportViewProps {
  result: DocumentCheckResult;
  originalPreviewUrl: string | null;
  onReset: () => void;
}

type ReportTab = "checks" | "ocr" | "forensics" | "signature";

const CLASS_CONFIG = {
  genuine: {
    label: "Genuine",
    bg: "bg-emerald-50/75",
    border: "border-emerald-200/90",
    text: "text-emerald-950",
    sub: "text-emerald-900/80",
    iconColor: "text-emerald-700",
    Icon: CheckCircle2,
  },
  suspicious: {
    label: "Suspicious",
    bg: "bg-red-50/75",
    border: "border-red-200/90",
    text: "text-red-950",
    sub: "text-red-900/80",
    iconColor: "text-red-700",
    Icon: XCircle,
  },
  manual_review: {
    label: "Manual Review",
    bg: "bg-amber-50/75",
    border: "border-amber-200/90",
    text: "text-amber-950",
    sub: "text-amber-900/80",
    iconColor: "text-amber-700",
    Icon: AlertTriangle,
  },
} as const;

const CHECK_ICON = {
  pass: { Icon: CheckCircle2, label: "Pass", className: "text-emerald-700" },
  warn: { Icon: AlertTriangle, label: "Review", className: "text-amber-700" },
  fail: { Icon: XCircle, label: "Fail", className: "text-red-700" },
} as const;

function expiryText(status: DocumentCheckResult["expiry"]["status"]): string {
  if (status === "valid") return "Valid";
  if (status === "expiring_soon") return "Expiring Soon";
  if (status === "expired") return "Expired";
  if (status === "not_applicable") return "No Expiry";
  return "Not Printed";
}

function sigText(status: DocumentCheckResult["signature"]["status"]): string {
  if (status === "verified_structure") return "PDF Signed";
  if (status === "present_unverified") return "Present";
  if (status === "missing") return "Missing";
  return "N/A";
}

function dupText(dup: DocumentCheckResult["duplicate"]): string {
  if (!dup) return "—";
  if (dup.status === "exact_duplicate") return "Duplicate";
  if (dup.status === "near_duplicate") return `Similar ${dup.similarityPercent ?? ""}%`;
  return "Unique";
}

function buildTextReport(result: DocumentCheckResult): string {
  const lines: string[] = [
    `DocVerify Report — ${result.fileName}`,
    `Type: ${result.detectedType}`,
    `Result: ${CLASS_CONFIG[result.classification].label}`,
    `Reason: ${result.classificationReason}`,
    `Expiry: ${expiryText(result.expiry.status)} (${result.expiry.detail})`,
    `Signature: ${sigText(result.signature.status)} (${result.signature.detail})`,
    `Duplicate: ${dupText(result.duplicate)}`,
    `Tampering Risk: ${result.tampering.aiRiskLevel}`,
    "",
    "Checks:",
    ...result.checks.map((c) => `[${c.status.toUpperCase()}] ${c.name} — ${c.detail}`),
  ];
  if (result.fieldValidations.length > 0) {
    lines.push(
      "",
      "Field Validations:",
      ...result.fieldValidations.map(
        (fv) => `[${fv.status.toUpperCase()}] ${fv.field} (${fv.value}) — ${fv.detail}`
      )
    );
  }
  if (result.ocrText) {
    lines.push("", "OCR Text:", result.ocrText);
  }
  return lines.join("\n");
}

export function ReportView({ result, originalPreviewUrl, onReset }: ReportViewProps) {
  const [tab, setTab] = useState<ReportTab>("checks");
  const [copied, setCopied] = useState(false);

  const cfg = CLASS_CONFIG[result.classification];
  const StatusIcon = cfg.Icon;
  const passCount = result.checks.filter((c) => c.status === "pass").length;

  const isHighRisk =
    result.forensics?.elaRisk === "high" || result.tampering.aiRiskLevel === "high";
  const isModRisk =
    result.forensics?.elaRisk === "moderate" || result.tampering.aiRiskLevel === "moderate";

  const handleDownload = () => {
    const blob = new Blob([buildTextReport(result)], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${result.fileName.replace(/\.[^.]+$/, "")}-report.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result.ocrText || "");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      id="report-card"
      className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden studio-card"
    >
      {/* Calm Executive Verdict Header */}
      <div className={`px-6 py-5 border-b ${cfg.bg} ${cfg.border}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <StatusIcon className={`w-6 h-6 mt-0.5 shrink-0 ${cfg.iconColor}`} aria-hidden="true" />
            <div>
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h2 className={`text-lg font-bold tracking-tight ${cfg.text}`}>{cfg.label}</h2>
                <span className="text-xs text-slate-600">
                  {result.detectedType} ·{" "}
                  <span className="font-tabular">
                    {passCount}/{result.checks.length} passed
                  </span>
                  {result.isSpecimen ? " · Sample" : ""}
                </span>
              </div>
              <p className={`text-sm mt-1 ${cfg.sub}`}>{result.classificationReason}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Save
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print
            </button>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              New Check
            </button>
          </div>
        </div>
      </div>

      {/* Crisp Hairline 4-KPI Strip (color strictly on semantic values) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 border-b border-slate-200/80 bg-white text-xs">
        <div className="px-6 py-3.5">
          <div className="text-slate-500">Tampering</div>
          <div
            className={`font-semibold mt-0.5 text-sm ${
              isHighRisk ? "text-red-700" : isModRisk ? "text-amber-700" : "text-emerald-700"
            }`}
          >
            {isHighRisk ? "High risk" : isModRisk ? "Moderate" : "Low risk"}
          </div>
        </div>
        <div className="px-6 py-3.5">
          <div className="text-slate-500">Expiry</div>
          <div
            className={`font-semibold mt-0.5 text-sm ${
              result.expiry.status === "expired"
                ? "text-red-700"
                : result.expiry.status === "expiring_soon"
                  ? "text-amber-700"
                  : result.expiry.status === "valid"
                    ? "text-emerald-700"
                    : "text-slate-900"
            }`}
          >
            {expiryText(result.expiry.status)}
          </div>
        </div>
        <div className="px-6 py-3.5">
          <div className="text-slate-500">Signature</div>
          <div
            className={`font-semibold mt-0.5 text-sm ${
              result.signature.status === "missing"
                ? "text-amber-700"
                : result.signature.status === "verified_structure"
                  ? "text-emerald-700"
                  : "text-slate-900"
            }`}
          >
            {sigText(result.signature.status)}
          </div>
        </div>
        <div className="px-6 py-3.5">
          <div className="text-slate-500">Duplicate</div>
          <div
            className={`font-semibold mt-0.5 text-sm ${
              result.duplicate && result.duplicate.status !== "unique"
                ? "text-amber-700"
                : "text-slate-900"
            }`}
          >
            {dupText(result.duplicate)}
          </div>
        </div>
      </div>

      {/* Duplicate Warning Banner (only shown when matched) */}
      {result.duplicate && result.duplicate.status !== "unique" && (
        <div className="px-6 py-3 bg-amber-50 border-b border-amber-200 text-xs text-amber-950">
          <strong className="font-semibold">
            {result.duplicate.status === "exact_duplicate"
              ? "Duplicate file: "
              : "Similar image found: "}
          </strong>
          {result.duplicate.detail}
        </div>
      )}

      {/* Calm Single-Ink Underline Sub-Tabs */}
      <div className="px-6 border-b border-slate-200/80 bg-slate-50/50 overflow-x-auto no-print">
        <div className="flex items-center gap-6" role="tablist">
          {(
            [
              { id: "checks", label: "Checks" },
              { id: "ocr", label: "OCR" },
              { id: "forensics", label: "Tampering" },
              { id: "signature", label: "Signature & Expiry" },
            ] as Array<{ id: ReportTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`py-3 text-sm font-medium border-b-2 transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                tab === t.id
                  ? "border-slate-900 text-slate-900 font-semibold"
                  : "border-transparent text-slate-500 hover:text-slate-900"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div className="p-6">
        {tab === "checks" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-6">
              {result.deterministicCheck && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {result.deterministicCheck.label}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {result.deterministicCheck.detail}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-semibold font-tabular text-slate-900 shrink-0">
                    {result.deterministicCheck.rawMasked}
                  </span>
                </div>
              )}

              <div className="divide-y divide-slate-100">
                {result.checks.map((item, idx) => {
                  const info = CHECK_ICON[item.status];
                  const Icon = info.Icon;
                  return (
                    <div key={`${item.name}-${idx}`} className="py-2.5 flex items-start gap-2.5 text-sm">
                      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${info.className}`} aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium text-slate-900">{item.name}</span>
                          <span className={`text-xs font-medium shrink-0 ${info.className}`}>
                            {info.label}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {result.fieldValidations.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">Field validations</h3>
                  <div className="divide-y divide-slate-100 border-t border-b border-slate-100 text-xs">
                    {result.fieldValidations.map((fv, idx) => {
                      const info = CHECK_ICON[fv.status];
                      return (
                        <div key={`${fv.field}-${idx}`} className="py-2.5 flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <span className="font-medium text-slate-900">{fv.field}</span>
                            {fv.value && (
                              <span className="ml-2 font-mono text-[11px] text-slate-500">
                                {fv.value}
                              </span>
                            )}
                            <p className="text-slate-600 mt-0.5">{fv.detail}</p>
                          </div>
                          <span className={`font-medium shrink-0 ${info.className}`}>
                            {info.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {result.recommendations.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">Recommended fixes</h3>
                  <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                    {result.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              {result.fields.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">Extracted fields</h3>
                  <dl className="divide-y divide-slate-100 border-t border-b border-slate-200/80 text-xs">
                    {result.fields.map((f, idx) => (
                      <div key={`${f.label}-${idx}`} className="py-2.5 flex justify-between gap-4">
                        <dt className="text-slate-500">{f.label}</dt>
                        <dd
                          className={`text-right text-slate-900 font-medium break-all ${
                            f.sensitive ? "font-mono font-tabular" : ""
                          }`}
                        >
                          {f.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Image quality</h3>
                <dl className="divide-y divide-slate-100 border-t border-b border-slate-200/80 text-xs">
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">Readability</dt>
                    <dd className="font-medium text-slate-900 capitalize">
                      {result.imageQuality.readability}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">Framing</dt>
                    <dd className="font-medium text-slate-900 capitalize">
                      {result.imageQuality.framing}
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-500">Glare / Blur</dt>
                    <dd className="font-medium text-slate-900">
                      {result.imageQuality.glareOrBlur ? "Detected" : "None"}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {tab === "ocr" && (
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs text-slate-500">
                {result.masked ? "Sensitive ID numbers masked" : "Full extracted text"}
              </span>
              <button
                type="button"
                disabled={!result.ocrText}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-[420px] overflow-auto">
              {result.ocrText || "No readable text detected."}
            </pre>
          </div>
        )}

        {tab === "forensics" && (
          <div className="space-y-6">
            <div className="space-y-1.5 text-xs text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-xl p-4">
              <p className="text-slate-800 font-medium">{result.tampering.summary}</p>
              {result.forensics?.summary && <p>{result.forensics.summary}</p>}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <dl className="divide-y divide-slate-100 border-t border-b border-slate-200/80">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">AI tampering risk</dt>
                  <dd
                    className={`font-semibold capitalize ${
                      result.tampering.aiRiskLevel === "high"
                        ? "text-red-700"
                        : result.tampering.aiRiskLevel === "moderate"
                          ? "text-amber-700"
                          : "text-emerald-700"
                    }`}
                  >
                    {result.tampering.aiRiskLevel}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Font consistency</dt>
                  <dd className="font-medium text-slate-900 capitalize">
                    {result.tampering.fontConsistency}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Copy/paste artifacts</dt>
                  <dd className="font-medium text-slate-900">
                    {result.tampering.copyPasteArtifacts ? "Detected" : "None"}
                  </dd>
                </div>
              </dl>

              <dl className="divide-y divide-slate-100 border-t border-b border-slate-200/80">
                {result.forensics?.isImage && (
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-600">ELA anomaly</dt>
                    <dd className="font-medium text-slate-900 font-tabular capitalize">
                      {result.forensics.elaRisk} ({result.forensics.elaScore ?? 0}/100)
                    </dd>
                  </div>
                )}
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-600">Editing tool tag</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {result.forensics?.editingSoftwareDetected || "None"}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-600">Duplicate check</dt>
                  <dd className="font-medium text-slate-900 text-right">
                    {dupText(result.duplicate)}
                  </dd>
                </div>
              </dl>
            </div>

            {result.tampering.indicators.length > 0 && (
              <ul className="space-y-1 text-xs text-amber-950 bg-amber-50/80 border border-amber-200 rounded-xl p-4 list-disc pl-6">
                {result.tampering.indicators.map((ind, i) => (
                  <li key={i}>{ind}</li>
                ))}
              </ul>
            )}

            {result.forensics?.elaHeatmapUrl && originalPreviewUrl && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl p-3 bg-slate-50">
                  <p className="text-xs font-medium text-slate-600 mb-2">Original</p>
                  <img
                    src={originalPreviewUrl}
                    alt="Original document"
                    className="w-full max-h-[260px] object-contain rounded-lg bg-white"
                  />
                </div>
                <div className="border border-slate-800 rounded-xl p-3 bg-slate-950">
                  <p className="text-xs font-medium text-slate-300 mb-2">ELA heatmap</p>
                  <img
                    src={result.forensics.elaHeatmapUrl}
                    alt="Error level analysis heatmap"
                    className="w-full max-h-[260px] object-contain rounded-lg"
                  />
                </div>
              </div>
            )}

            {result.forensics?.sha256 && (
              <p className="text-[11px] font-mono text-slate-500 break-all">
                SHA-256: {result.forensics.sha256}
              </p>
            )}
          </div>
        )}

        {tab === "signature" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">Digital &amp; visual signature</h3>
              <dl className="divide-y divide-slate-100 border-t border-b border-slate-200/80">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">PDF signature</dt>
                  <dd className="font-medium text-slate-900">
                    {result.signature.hasDigitalSignatureDict
                      ? result.signature.hasByteRange
                        ? "Found (complete)"
                        : "Incomplete"
                      : "Not present"}
                  </dd>
                </div>
                {result.signature.issuerHint && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-600">Issuer marker</dt>
                    <dd className="font-medium text-slate-900 text-right">{result.signature.issuerHint}</dd>
                  </div>
                )}
                {result.signature.signerHint && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-600">Signer</dt>
                    <dd className="font-medium text-slate-900 text-right">{result.signature.signerHint}</dd>
                  </div>
                )}
                {result.signature.signingDateHint && (
                  <div className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-600">Signed date</dt>
                    <dd className="font-mono text-xs text-slate-900 font-tabular">{result.signature.signingDateHint}</dd>
                  </div>
                )}
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Visible signature</dt>
                  <dd className="font-medium text-slate-900">
                    {result.signature.visualSignaturePresent ? "Yes" : "No"}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Seal / QR code</dt>
                  <dd className="font-medium text-slate-900">
                    {result.signature.visualSealPresent || result.signature.qrPresent
                      ? "Detected"
                      : "No"}
                  </dd>
                </div>
              </dl>
              <p className="text-xs text-slate-500 mt-2.5">{result.signature.detail}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-900 mb-2">Expiry date</h3>
              <dl className="divide-y divide-slate-100 border-t border-b border-slate-200/80">
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Status</dt>
                  <dd
                    className={`font-semibold ${
                      result.expiry.status === "expired"
                        ? "text-red-700"
                        : result.expiry.status === "expiring_soon"
                          ? "text-amber-700"
                          : result.expiry.status === "valid"
                            ? "text-emerald-700"
                            : "text-slate-900"
                    }`}
                  >
                    {expiryText(result.expiry.status)}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Date</dt>
                  <dd className="font-mono text-xs text-slate-900 font-tabular">
                    {result.expiry.normalizedDate || result.expiry.rawDate || "—"}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between">
                  <dt className="text-slate-600">Days remaining</dt>
                  <dd className="font-mono text-xs text-slate-900 font-tabular">
                    {result.expiry.daysRemaining === null ? "—" : result.expiry.daysRemaining}
                  </dd>
                </div>
              </dl>
              <p className="text-xs text-slate-500 mt-2.5">{result.expiry.detail}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
