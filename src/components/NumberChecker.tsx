import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { DOC_THEMES, type DocColorTheme } from "../lib/docThemes";
import {
  generateVerhoeffCheckDigit,
  validateAadhaarNumber,
  validateDrivingLicenceNumber,
  validateIfscCode,
  validatePanNumber,
  validatePassportNumber,
  validateVoterIdNumber,
} from "../lib/idValidators";

type IdType = "aadhaar" | "pan" | "passport" | "driving-licence" | "voter-id" | "ifsc";

const VALID_SAMPLE_AADHAAR = (() => {
  const base = "23456789012";
  return `${base}${generateVerhoeffCheckDigit(base)}`;
})();

const ID_OPTIONS: Array<{
  id: IdType;
  label: string;
  placeholder: string;
  maxLength: number;
  validSample: string;
  invalidSample: string;
  sampleName?: string;
  theme: DocColorTheme;
}> = [
  {
    id: "aadhaar",
    label: "Aadhaar",
    placeholder: "2345 6789 0125",
    maxLength: 14,
    validSample: VALID_SAMPLE_AADHAAR,
    invalidSample: "2345 6789 0120",
    theme: DOC_THEMES.aadhaar,
  },
  {
    id: "pan",
    label: "PAN",
    placeholder: "ABCPS1234K",
    maxLength: 10,
    validSample: "ABCPS1234K",
    invalidSample: "ABC3S1234K",
    sampleName: "Priya Sharma",
    theme: DOC_THEMES.pan,
  },
  {
    id: "passport",
    label: "Passport",
    placeholder: "K4829104",
    maxLength: 9,
    validSample: "K4829104",
    invalidSample: "Z0123456",
    theme: DOC_THEMES.passport,
  },
  {
    id: "driving-licence",
    label: "Driving Licence",
    placeholder: "KA01 2018 0012345",
    maxLength: 20,
    validSample: "KA01 2018 0012345",
    invalidSample: "ZZ99 2035 123",
    theme: DOC_THEMES["driving-licence"],
  },
  {
    id: "voter-id",
    label: "Voter ID",
    placeholder: "ABC1234567",
    maxLength: 11,
    validSample: "ABC1234567",
    invalidSample: "12A4567890",
    theme: DOC_THEMES["voter-id"],
  },
  {
    id: "ifsc",
    label: "IFSC",
    placeholder: "SBIN0001234",
    maxLength: 11,
    validSample: "SBIN0001234",
    invalidSample: "SBIN1001234",
    theme: DOC_THEMES["bank-passbook"],
  },
];

interface NumberCheckerProps {
  embedded?: boolean;
}

export function NumberChecker({ embedded = false }: NumberCheckerProps) {
  const [idType, setIdType] = useState<IdType>("aadhaar");
  const [value, setValue] = useState("");
  const [holderName, setHolderName] = useState("");

  const meta = ID_OPTIONS.find((o) => o.id === idType) ?? ID_OPTIONS[0];
  const theme = meta.theme;

  const result = useMemo(() => {
    const trimmed = value.trim();
    if (!trimmed) return null;
    switch (idType) {
      case "aadhaar":
        return validateAadhaarNumber(trimmed);
      case "pan":
        return validatePanNumber(trimmed, holderName);
      case "passport":
        return validatePassportNumber(trimmed);
      case "driving-licence":
        return validateDrivingLicenceNumber(trimmed);
      case "voter-id":
        return validateVoterIdNumber(trimmed);
      case "ifsc":
        return validateIfscCode(trimmed);
    }
  }, [idType, value, holderName]);

  const handleTypeSwitch = (next: IdType) => {
    setIdType(next);
    setValue("");
    setHolderName("");
  };

  return (
    <div className={embedded ? "p-5 md:p-7" : "bg-white border border-slate-200 rounded-2xl p-6 studio-card"}>
      <div
        className="inline-flex flex-wrap items-center gap-0.5 p-1 bg-slate-100 border border-slate-200/70 rounded-lg mb-6"
        role="tablist"
        aria-label="ID number type"
      >
        {ID_OPTIONS.map((opt) => {
          const active = idType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTypeSwitch(opt.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? "bg-white text-slate-900 shadow-xs font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full transition-opacity ${opt.theme.dot} ${
                  active ? "opacity-100" : "opacity-55"
                }`}
                aria-hidden="true"
              />
              {opt.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div className="md:col-span-6 space-y-3">
          <label htmlFor="id-number-input" className="block text-xs font-medium text-slate-600">
            {meta.label} number
          </label>
          <input
            id="id-number-input"
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={value}
            maxLength={meta.maxLength}
            onChange={(e) => setValue(e.target.value)}
            placeholder={meta.placeholder}
            className={`w-full px-4 py-3 text-lg font-mono font-tabular tracking-[0.06em] border border-slate-200 rounded-xl bg-white text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-colors ${theme.focusRing}`}
          />

          {idType === "pan" && (
            <input
              id="pan-holder-name"
              type="text"
              autoComplete="off"
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="Cardholder full name (optional)"
              aria-label="Cardholder full name"
              className={`w-full px-4 py-2.5 text-sm border border-slate-200 rounded-xl bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${theme.focusRing}`}
            />
          )}

          <div className="flex items-center gap-2.5 text-xs text-slate-500 pt-0.5">
            <button
              type="button"
              onClick={() => {
                setValue(meta.validSample);
                if (meta.sampleName) setHolderName(meta.sampleName);
              }}
              className={`${theme.accentText} font-medium hover:underline underline-offset-2 cursor-pointer`}
            >
              Try valid
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => {
                setValue(meta.invalidSample);
                if (meta.sampleName) setHolderName(meta.sampleName);
              }}
              className="text-slate-600 hover:text-slate-900 font-medium hover:underline underline-offset-2 cursor-pointer"
            >
              Try invalid
            </button>
            {value && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => {
                    setValue("");
                    setHolderName("");
                  }}
                  className="text-slate-500 hover:text-slate-900 hover:underline underline-offset-2 cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        <div className="md:col-span-6 md:pt-5">
          {!result ? (
            <div className="min-h-[104px] flex items-center justify-center px-5 py-6 bg-[#FAFBFD] border border-dashed border-slate-300 rounded-xl text-xs text-slate-500 text-center">
              Enter a {meta.label} number to validate its format locally — nothing leaves your browser.
            </div>
          ) : (
            <div
              className={`p-4 rounded-xl border ${
                result.status === "valid"
                  ? "bg-emerald-50/70 border-emerald-200"
                  : result.status === "warning"
                    ? "bg-amber-50/70 border-amber-200"
                    : "bg-red-50/70 border-red-200"
              }`}
            >
              <div className="flex items-start gap-2.5">
                {result.status === "valid" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
                ) : result.status === "warning" ? (
                  <AlertTriangle className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-700 mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="font-mono text-sm font-semibold font-tabular text-slate-900">
                    {result.formattedValue}
                  </p>
                  <p className="text-xs font-medium text-slate-700 mt-0.5">{result.headline}</p>
                </div>
              </div>

              <dl className="mt-3 pt-2.5 border-t border-black/10 space-y-1.5 text-xs">
                {result.details.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4">
                    <dt className="text-slate-600">{row.label}</dt>
                    <dd
                      className={`font-semibold font-tabular ${
                        row.ok ? "text-emerald-800" : "text-red-800"
                      }`}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
