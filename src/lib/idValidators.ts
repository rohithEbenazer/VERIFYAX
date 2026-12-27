import type { NumberValidationResult } from "../types";

const VERHOEFF_D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];

const VERHOEFF_P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

const VERHOEFF_INV = [0, 4, 3, 2, 1, 5, 6, 7, 8, 9];

export const PAN_ENTITY_LABELS: Record<string, string> = {
  P: "Individual",
  C: "Company",
  H: "Hindu Undivided Family (HUF)",
  A: "Association of Persons (AOP)",
  B: "Body of Individuals (BOI)",
  G: "Government Agency",
  J: "Artificial Juridical Person",
  L: "Local Authority",
  F: "Firm / LLP",
  T: "Trust",
};

export const INDIAN_STATE_CODES = new Set([
  "AN", "AP", "AR", "AS", "BR", "CG", "CH", "DD", "DL", "DN",
  "GA", "GJ", "HP", "HR", "JH", "JK", "KA", "KL", "LA", "LD",
  "MH", "ML", "MN", "MP", "MZ", "NL", "OD", "OR", "PB", "PY",
  "RJ", "SK", "TN", "TR", "TS", "UK", "UP", "WB",
]);

export function verifyVerhoeff(digits: string): boolean {
  if (!/^\d{12}$/.test(digits)) return false;
  let c = 0;
  const reversed = digits.split("").reverse().map(Number);
  for (let i = 0; i < reversed.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][reversed[i]]];
  }
  return c === 0;
}

export function generateVerhoeffCheckDigit(elevenDigits: string): string {
  let c = 0;
  const reversed = elevenDigits.split("").reverse().map(Number);
  for (let i = 0; i < reversed.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[(i + 1) % 8][reversed[i]]];
  }
  return String(VERHOEFF_INV[c]);
}

export function validateAadhaarNumber(input: string): NumberValidationResult {
  const cleaned = input.replace(/[\s-]/g, "");
  const formatted = cleaned.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
  const is12Digits = /^\d{12}$/.test(cleaned);
  const validPrefix = cleaned.length > 0 && !/^[01]/.test(cleaned);
  const allSame = is12Digits && /^(\d)\1{11}$/.test(cleaned);
  const checksumOk = is12Digits && validPrefix && !allSame ? verifyVerhoeff(cleaned) : false;

  const details = [
    { label: "Length check", value: `${cleaned.length} / 12 digits`, ok: is12Digits },
    {
      label: "Leading digit rule",
      value: validPrefix ? `Starts with ${cleaned[0]}` : "Cannot start with 0 or 1",
      ok: validPrefix,
    },
    { label: "Verhoeff checksum", value: checksumOk ? "Passed" : "Failed", ok: checksumOk },
  ];

  const ok = is12Digits && validPrefix && !allSame && checksumOk;
  return {
    type: "aadhaar",
    status: ok ? "valid" : "invalid",
    formattedValue: formatted || input,
    headline: ok
      ? "Valid Aadhaar number format and checksum"
      : !is12Digits
        ? "Enter exactly 12 numeric digits"
        : !validPrefix
          ? "Aadhaar numbers never start with 0 or 1"
          : allSame
            ? "Repeated identical digits are not a valid Aadhaar number"
            : "Checksum mismatch — double-check the digits",
    details,
  };
}

export function validatePanNumber(input: string, holderName?: string): NumberValidationResult {
  const clean = input.replace(/\s+/g, "").toUpperCase();
  const patternOk = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(clean);
  const entityChar = clean[3] || "";
  const entityLabel = PAN_ENTITY_LABELS[entityChar];
  const surnameChar = clean[4] || "";

  const nameTokens = (holderName || "")
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .filter((t) => /^[A-Z]+$/.test(t));
  const lastWord = nameTokens.length > 0 ? nameTokens[nameTokens.length - 1] : "";
  const surnameCheckApplicable = entityChar === "P" && lastWord.length > 0;
  const surnameOk = !surnameCheckApplicable || lastWord[0] === surnameChar;

  const details = [
    {
      label: "10-character pattern",
      value: patternOk ? "Matches AAAAA9999A" : `${clean.length} chars (needs AAAAA9999A)`,
      ok: patternOk,
    },
    {
      label: "4th char entity code",
      value: entityChar ? `${entityChar} · ${entityLabel || "Unknown code"}` : "Missing",
      ok: Boolean(entityLabel),
    },
    {
      label: "5th char name initial",
      value: surnameCheckApplicable
        ? `${surnameChar} vs ${lastWord[0]} (${lastWord})`
        : surnameChar
          ? `Recorded as ${surnameChar}`
          : "Missing",
      ok: surnameOk,
    },
  ];

  const allOk = patternOk && Boolean(entityLabel) && surnameOk;
  const status = !patternOk || !entityLabel ? "invalid" : surnameOk ? "valid" : "warning";

  return {
    type: "pan",
    status,
    formattedValue: clean,
    headline: allOk
      ? `Valid PAN format for ${entityLabel}`
      : !patternOk
        ? "Does not match standard AAAAA9999A layout"
        : !entityLabel
          ? "4th character is not a recognized holder type code"
          : "Pattern matches, but 5th letter differs from surname initial",
    details,
  };
}

export function validatePassportNumber(input: string): NumberValidationResult {
  const clean = input.replace(/\s+/g, "").toUpperCase();
  const patternOk = /^[A-PR-WY][1-9]\d{6}$/.test(clean);
  const firstLetterOk = /^[A-PR-WY]/.test(clean);
  const secondDigitOk = clean.length >= 2 && /[1-9]/.test(clean[1]);

  return {
    type: "passport",
    status: patternOk ? "valid" : "invalid",
    formattedValue: clean,
    headline: patternOk
      ? "Matches Indian Passport number format (A9999999)"
      : "Does not match Indian Passport 8-character structure",
    details: [
      { label: "Length check", value: `${clean.length} / 8 characters`, ok: clean.length === 8 },
      {
        label: "Prefix letter",
        value: firstLetterOk ? `${clean[0]} (valid series)` : "Cannot be Q, X, Z, or digit",
        ok: firstLetterOk,
      },
      {
        label: "Second character",
        value: secondDigitOk ? `${clean[1]} (non-zero)` : "Must be a digit from 1 to 9",
        ok: secondDigitOk,
      },
    ],
  };
}

export function validateDrivingLicenceNumber(input: string): NumberValidationResult {
  const compact = input.replace(/[\s\-/]/g, "").toUpperCase();
  const match = compact.match(/^([A-Z]{2})(\d{2})(\d{4})(\d{7})$/);
  const stateCode = compact.slice(0, 2);
  const stateOk = INDIAN_STATE_CODES.has(stateCode);
  const year = match ? Number(match[3]) : 0;
  const currentYear = new Date().getFullYear();
  const yearOk = year >= 1950 && year <= currentYear;
  const fullOk = Boolean(match && stateOk && yearOk);

  return {
    type: "driving-licence",
    status: fullOk ? "valid" : "invalid",
    formattedValue: match ? `${match[1]}-${match[2]} ${match[3]} ${match[4]}` : compact,
    headline: fullOk
      ? "Valid Indian Driving Licence number format"
      : !stateOk
        ? `Unrecognized Indian state/UT code (${stateCode || "?"})`
        : !match
          ? "Expected SSRR YYYY 9999999 (15 characters)"
          : `Issue year ${year} is outside valid range`,
    details: [
      { label: "State / UT code", value: stateCode || "Missing", ok: stateOk },
      {
        label: "15-char structure",
        value: match ? "Matches SSRR YYYY 9999999" : `${compact.length} chars`,
        ok: Boolean(match),
      },
      { label: "Issue year", value: match ? String(year) : "Unparsed", ok: yearOk },
    ],
  };
}

export function validateVoterIdNumber(input: string): NumberValidationResult {
  const clean = input.replace(/[\s-]/g, "").toUpperCase();
  const ok = /^[A-Z]{3}\d{7}$/.test(clean);
  return {
    type: "voter-id",
    status: ok ? "valid" : "invalid",
    formattedValue: clean,
    headline: ok
      ? "Valid Voter ID (EPIC) format"
      : "Expected 3 uppercase letters followed by 7 digits (AAA9999999)",
    details: [
      { label: "Length check", value: `${clean.length} / 10 characters`, ok: clean.length === 10 },
      {
        label: "3-letter prefix",
        value: /^[A-Z]{3}/.test(clean) ? clean.slice(0, 3) : "Must start with 3 letters",
        ok: /^[A-Z]{3}/.test(clean),
      },
      {
        label: "7-digit serial",
        value: /\d{7}$/.test(clean) && clean.length === 10 ? clean.slice(3) : "Must end with 7 digits",
        ok: /\d{7}$/.test(clean) && clean.length === 10,
      },
    ],
  };
}

export function validateIfscCode(input: string): NumberValidationResult {
  const clean = input.replace(/\s+/g, "").toUpperCase();
  const bankOk = /^[A-Z]{4}/.test(clean);
  const zeroOk = clean[4] === "0";
  const branchOk = clean.length === 11 && /^[A-Z0-9]{6}$/.test(clean.slice(5));
  const ok = bankOk && zeroOk && branchOk;
  return {
    type: "ifsc",
    status: ok ? "valid" : "invalid",
    formattedValue: clean,
    headline: ok
      ? `Valid IFSC code format (${clean.slice(0, 4)} branch)`
      : "Expected 11 characters: 4 letters + '0' + 6 alphanumeric chars",
    details: [
      { label: "Bank code (1–4)", value: bankOk ? clean.slice(0, 4) : "4 letters required", ok: bankOk },
      { label: "Reserved 5th char", value: zeroOk ? "0 (valid)" : "Must be '0'", ok: zeroOk },
      {
        label: "Branch code (6–11)",
        value: branchOk ? clean.slice(5) : "6 alphanumeric required",
        ok: branchOk,
      },
    ],
  };
}
