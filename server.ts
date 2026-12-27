import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const ALLOWED_MODES = new Set([
  "auto",
  "aadhaar",
  "e-aadhaar",
  "pan",
  "pan-ecard",
  "passport",
  "driving-licence",
  "voter-id",
  "ration-card",
  "digilocker",
  "ayushman-bharat",
  "abha",
  "e-shram",
  "senior-citizen",
  "bank-passbook",
  "document",
]);

const LIFETIME_CATEGORIES = new Set([
  "aadhaar",
  "e-aadhaar",
  "pan",
  "pan-ecard",
  "voter-id",
  "abha",
  "e-shram",
]);

const DIGITAL_SIG_EXPECTED = new Set(["e-aadhaar", "pan-ecard", "digilocker"]);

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

const PAN_ENTITY_MAP: Record<string, string> = {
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

const INDIAN_STATE_CODES = new Set([
  "AN", "AP", "AR", "AS", "BR", "CG", "CH", "DD", "DL", "DN",
  "GA", "GJ", "HP", "HR", "JH", "JK", "KA", "KL", "LA", "LD",
  "MH", "ML", "MN", "MP", "MZ", "NL", "OD", "OR", "PB", "PY",
  "RJ", "SK", "TN", "TR", "TS", "UK", "UP", "WB",
]);

function verifyVerhoeff(digits: string): boolean {
  if (!/^\d{12}$/.test(digits)) return false;
  let c = 0;
  const reversed = digits.split("").reverse().map(Number);
  for (let i = 0; i < reversed.length; i++) {
    c = VERHOEFF_D[c][VERHOEFF_P[i % 8][reversed[i]]];
  }
  return c === 0;
}

function maskAadhaar(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12) return `XXXX XXXX ${digits.slice(8)}`;
  if (digits.length > 4) return `${"X".repeat(digits.length - 4)}${digits.slice(-4)}`;
  return raw;
}

function maskPan(raw: string): string {
  const clean = raw.replace(/\s+/g, "").toUpperCase();
  if (clean.length === 10) return `${clean.slice(0, 3)}XX${clean.slice(5, 9)}${clean.slice(9)}`;
  if (clean.length > 3) return `${clean.slice(0, 2)}${"X".repeat(clean.length - 3)}${clean.slice(-1)}`;
  return raw;
}

function maskGenericId(raw: string): string {
  const clean = raw.trim();
  if (clean.length <= 4) return clean;
  return `${"X".repeat(Math.min(clean.length - 4, 8))}${clean.slice(-4)}`;
}

function isSensitiveFieldLabel(label: string): boolean {
  const lower = label.toLowerCase();
  return (
    lower.includes("aadhaar") ||
    lower.includes("pan") ||
    lower.includes("account") ||
    lower.includes("passport") ||
    lower.includes("abha") ||
    lower.includes("uan") ||
    lower.includes("epic") ||
    lower.includes("voter") ||
    lower.includes("licence") ||
    lower.includes("license") ||
    lower.includes("ration") ||
    lower.includes("address") ||
    lower.includes("dob") ||
    lower.includes("birth")
  );
}

function maskFieldValue(label: string, value: string, category: string): string {
  const lower = label.toLowerCase();
  if (lower.includes("aadhaar") || ((category === "aadhaar" || category === "e-aadhaar") && lower.includes("number"))) {
    return maskAadhaar(value);
  }
  if (lower.includes("pan") || ((category === "pan" || category === "pan-ecard") && lower.includes("number"))) {
    return maskPan(value);
  }
  if (
    lower.includes("account") ||
    lower.includes("passport") ||
    lower.includes("abha") ||
    lower.includes("uan") ||
    lower.includes("epic") ||
    lower.includes("voter") ||
    lower.includes("licence") ||
    lower.includes("license") ||
    lower.includes("ration")
  ) {
    return maskGenericId(value);
  }
  if (lower.includes("address")) {
    return value.length > 16 ? `${value.slice(0, 12)}... (masked)` : value;
  }
  if (lower.includes("dob") || lower.includes("birth")) {
    const yearMatch = value.match(/\b(19|20)\d{2}\b/);
    return yearMatch ? `XX/XX/${yearMatch[0]}` : "XX/XX/XXXX";
  }
  return value;
}

interface DeterministicCheck {
  type: string;
  label: string;
  rawMasked: string;
  patternValid: boolean;
  checksumValid: boolean | null;
  detail: string;
  entityType?: string;
}

function runDeterministicIdCheck(
  category: string,
  extractedIdNumber: string,
  extractedName: string,
  extractedIfsc: string,
  maskPii: boolean
): DeterministicCheck | null {
  const trimmed = (extractedIdNumber || "").trim();

  if (category === "bank-passbook") {
    const ifsc = (extractedIfsc || "").replace(/\s+/g, "").toUpperCase();
    const acct = trimmed.replace(/[\s-]/g, "");
    const ifscOk = ifsc ? /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc) : false;
    const acctOk = acct ? /^\d{9,18}$/.test(acct) : false;
    if (!ifsc && !acct) return null;

    const displayVal = ifsc || (maskPii ? maskGenericId(acct) : acct);
    const allOk = (!ifsc || ifscOk) && (!acct || acctOk);
    const parts: string[] = [];
    if (ifsc) {
      parts.push(
        ifscOk
          ? `IFSC '${ifsc}' matches 11-character AAAA0XXXXXX standard.`
          : `IFSC '${ifsc}' does not match AAAA0XXXXXX (4 letters, '0', 6 alphanumeric).`
      );
    }
    if (acct) {
      parts.push(
        acctOk
          ? `Account number length (${acct.length} digits) is within the 9–18 digit banking range.`
          : `Account number (${acct.length} chars) falls outside typical 9–18 digit format.`
      );
    }
    return {
      type: "bank-passbook",
      label: "Bank Account & IFSC Format",
      rawMasked: displayVal,
      patternValid: allOk,
      checksumValid: allOk,
      detail: parts.join(" "),
    };
  }

  if (!trimmed) return null;
  const isMaskedInput = /[xX*]{4,}/.test(trimmed);

  if (category === "aadhaar" || category === "e-aadhaar") {
    const digitsOnly = trimmed.replace(/[\s-]/g, "");
    if (isMaskedInput) {
      const last4 = digitsOnly.replace(/[^0-9]/g, "").slice(-4);
      return {
        type: category,
        label: "Aadhaar Number Pattern",
        rawMasked: last4 ? `XXXX XXXX ${last4}` : "XXXX XXXX XXXX",
        patternValid: /^([xX*]{8}\d{4}|\d{12})$/.test(digitsOnly),
        checksumValid: null,
        detail:
          "Masked Aadhaar detected (first 8 digits hidden as recommended for privacy). Checksum cannot be computed without full digits.",
      };
    }

    const displayVal = maskPii
      ? maskAadhaar(digitsOnly)
      : digitsOnly.replace(/(\d{4})(?=\d)/g, "$1 ");
    const is12Digits = /^\d{12}$/.test(digitsOnly);
    const validStart = is12Digits && !/^[01]/.test(digitsOnly);
    const allSame = is12Digits && /^(\d)\1{11}$/.test(digitsOnly);
    const checksumOk = validStart && !allSame ? verifyVerhoeff(digitsOnly) : false;

    return {
      type: category,
      label: "Aadhaar Verhoeff Checksum",
      rawMasked: displayVal,
      patternValid: is12Digits && validStart && !allSame,
      checksumValid: checksumOk,
      detail: !is12Digits
        ? `Found ${digitsOnly.length} digits instead of 12 digits in XXXX XXXX XXXX format.`
        : !validStart
          ? "Valid Aadhaar numbers never start with 0 or 1."
          : allSame
            ? "Repeated identical digits are not a valid Aadhaar number."
            : checksumOk
              ? "12-digit structure and official Verhoeff checksum both passed."
              : "12 digits found, but the Verhoeff checksum failed. A digit may be altered, obscured, or misread.",
    };
  }

  if (category === "pan" || category === "pan-ecard") {
    const clean = trimmed.replace(/\s+/g, "").toUpperCase();
    const displayVal = maskPii ? maskPan(clean) : clean;
    const regexOk = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(clean);
    if (!regexOk) {
      return {
        type: category,
        label: "PAN 10-Character Format",
        rawMasked: displayVal,
        patternValid: false,
        checksumValid: false,
        detail: `Detected value (${clean.length} chars) does not match AAAAA9999A (5 letters, 4 digits, 1 letter).`,
      };
    }
    const entityChar = clean[3];
    const entityLabel = PAN_ENTITY_MAP[entityChar];
    const surnameChar = clean[4];
    let detail = entityLabel
      ? `Matches AAAAA9999A. 4th character '${entityChar}' indicates ${entityLabel}.`
      : `Matches 10-character pattern, but 4th character '${entityChar}' is not a standard entity code.`;

    let extraOk = Boolean(entityLabel);
    if (entityChar === "P" && extractedName) {
      const nameParts = extractedName
        .trim()
        .toUpperCase()
        .split(/\s+/)
        .filter((p) => /^[A-Z]+$/.test(p));
      if (nameParts.length > 0) {
        const lastWord = nameParts[nameParts.length - 1];
        if (lastWord[0] && lastWord[0] !== surnameChar) {
          detail += ` 5th letter '${surnameChar}' does not match holder surname initial ('${lastWord[0]}').`;
          extraOk = false;
        } else {
          detail += ` 5th letter '${surnameChar}' matches holder surname initial.`;
        }
      }
    }
    return {
      type: category,
      label: "PAN Structure & Entity Code",
      rawMasked: displayVal,
      patternValid: true,
      checksumValid: extraOk,
      entityType: entityLabel || "Non-standard code",
      detail,
    };
  }

  if (category === "passport") {
    const clean = trimmed.replace(/\s+/g, "").toUpperCase();
    const ok = /^[A-PR-WY][1-9]\d{6}$/.test(clean);
    return {
      type: "passport",
      label: "Indian Passport Number",
      rawMasked: maskPii ? maskGenericId(clean) : clean,
      patternValid: ok,
      checksumValid: ok,
      detail: ok
        ? "Matches 8-character Indian Passport format (valid letter prefix + non-zero digit + 6 digits)."
        : `Value (${clean.length} chars) does not match standard Indian Passport pattern A9999999.`,
    };
  }

  if (category === "driving-licence") {
    const compact = trimmed.replace(/[\s\-/]/g, "").toUpperCase();
    const match = compact.match(/^([A-Z]{2})(\d{2})(\d{4})(\d{7})$/);
    const stateCode = compact.slice(0, 2);
    const stateOk = INDIAN_STATE_CODES.has(stateCode);
    const year = match ? Number(match[3]) : 0;
    const currentYear = new Date().getFullYear();
    const yearOk = year >= 1950 && year <= currentYear;
    const ok = Boolean(match && stateOk && yearOk);
    return {
      type: "driving-licence",
      label: "Driving Licence Format",
      rawMasked: maskPii ? maskGenericId(compact) : compact,
      patternValid: ok,
      checksumValid: ok,
      detail: ok
        ? `Matches standard Indian DL format with recognized state/UT code '${stateCode}' and valid issue year ${year}.`
        : !stateOk
          ? `Prefix '${stateCode}' is not a recognized Indian state/UT RTO code.`
          : !match
            ? `Expected 15-character SSRR YYYY 9999999 structure (got ${compact.length} chars).`
            : `Issue year ${year} is outside the valid range (1950–${currentYear}).`,
    };
  }

  if (category === "voter-id") {
    const clean = trimmed.replace(/[\s-]/g, "").toUpperCase();
    const ok = /^[A-Z]{3}\d{7}$/.test(clean);
    return {
      type: "voter-id",
      label: "Voter ID (EPIC) Format",
      rawMasked: maskPii ? maskGenericId(clean) : clean,
      patternValid: ok,
      checksumValid: ok,
      detail: ok
        ? "Matches 10-character EPIC format (3 letters + 7 digits)."
        : `Detected value (${clean.length} chars) does not match standard AAA9999999 EPIC structure.`,
    };
  }

  if (category === "abha") {
    const digits = trimmed.replace(/[\s-]/g, "");
    const ok = /^\d{14}$/.test(digits);
    return {
      type: "abha",
      label: "ABHA 14-Digit Number",
      rawMasked: maskPii ? maskGenericId(digits) : digits,
      patternValid: ok,
      checksumValid: ok,
      detail: ok
        ? "Matches standard 14-digit ABHA Health ID format (XX-XXXX-XXXX-XXXX)."
        : `Found ${digits.length} characters instead of a 14-digit ABHA number.`,
    };
  }

  if (category === "e-shram") {
    const digits = trimmed.replace(/[\s-]/g, "");
    const ok = /^\d{12}$/.test(digits);
    return {
      type: "e-shram",
      label: "e-Shram UAN Format",
      rawMasked: maskPii ? maskGenericId(digits) : digits,
      patternValid: ok,
      checksumValid: ok,
      detail: ok
        ? "Matches 12-digit Universal Account Number (UAN) structure."
        : `Found ${digits.length} digits instead of the required 12-digit UAN.`,
    };
  }

  if (category === "ayushman-bharat") {
    const clean = trimmed.replace(/[\s-]/g, "").toUpperCase();
    const ok = /^[A-Z0-9]{9}$/.test(clean) || /^\d{14}$/.test(clean);
    return {
      type: "ayushman-bharat",
      label: "PM-JAY / ABHA ID Format",
      rawMasked: maskPii ? maskGenericId(clean) : clean,
      patternValid: ok,
      checksumValid: ok,
      detail: ok
        ? "Matches accepted 9-character PM-JAY ID or 14-digit ABHA-linked Ayushman Bharat format."
        : `Expected a 9-character PM-JAY alphanumeric ID or 14-digit ABHA number (found ${clean.length} chars).`,
    };
  }

  if (category === "ration-card") {
    const clean = trimmed.replace(/[\s-/]/g, "").toUpperCase();
    const ok = /^[A-Z0-9]{8,20}$/.test(clean);
    return {
      type: "ration-card",
      label: "Ration Card Number",
      rawMasked: maskPii ? maskGenericId(clean) : clean,
      patternValid: ok,
      checksumValid: null,
      detail: ok
        ? `Matches state PDS alphanumeric ration card format (${clean.length} characters).`
        : "Ration card number length or characters look unusual (expected 8–20 alphanumeric chars).",
    };
  }

  return null;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

function isValidUtcDate(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(d.getTime()) ||
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d;
}

function parseDateFlexible(raw: string): Date | null {
  const s = (raw || "").trim();
  if (!s) return null;

  // ISO YYYY-MM-DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    return isValidUtcDate(Number(m[1]), Number(m[2]), Number(m[3]));
  }

  // DD/MM/YYYY or DD-MM-YYYY
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    return isValidUtcDate(Number(m[3]), Number(m[2]), Number(m[1]));
  }

  // DD-MMM-YYYY or DD MMM YYYY
  m = s.match(/^(\d{1,2})[\s-/]+([A-Za-z]{3,9})[\s-/]+(\d{4})$/);
  if (m) {
    const key = m[2].toLowerCase().slice(0, 4);
    const mon = MONTH_MAP[key] ?? MONTH_MAP[key.slice(0, 3)];
    if (mon !== undefined) {
      return isValidUtcDate(Number(m[3]), mon + 1, Number(m[1]));
    }
  }

  // MM/YYYY -> last day of month
  m = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (m) {
    const month = Number(m[1]);
    const year = Number(m[2]);
    if (month >= 1 && month <= 12) {
      const d = new Date(Date.UTC(year, month, 0));
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  return null;
}

function evaluateExpiry(category: string, rawExpiryDate: string) {
  const raw = (rawExpiryDate || "").trim();
  if (!raw || raw.toLowerCase() === "none" || raw.toLowerCase() === "n/a") {
    if (LIFETIME_CATEGORIES.has(category)) {
      return {
        status: "not_applicable" as const,
        rawDate: "",
        normalizedDate: "",
        daysRemaining: null,
        detail: "This document type normally does not expire (lifetime validity).",
      };
    }
    return {
      status: "not_found" as const,
      rawDate: "",
      normalizedDate: "",
      daysRemaining: null,
      detail:
        category === "passport" || category === "driving-licence"
          ? "No expiry/validity date could be read from this document. Verify visually before submitting."
          : "No explicit expiry date printed on this document.",
    };
  }

  const parsed = parseDateFlexible(raw);
  if (!parsed) {
    return {
      status: "not_found" as const,
      rawDate: raw,
      normalizedDate: "",
      daysRemaining: null,
      detail: `Printed date "${raw}" could not be parsed cleanly. Please verify the validity date manually.`,
    };
  }

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.floor((parsed.getTime() - todayUtc) / (1000 * 60 * 60 * 24));
  const normalizedDate = parsed.toISOString().slice(0, 10);

  if (diffDays < 0) {
    return {
      status: "expired" as const,
      rawDate: raw,
      normalizedDate,
      daysRemaining: diffDays,
      detail: `Expired ${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? "" : "s"} ago (valid until ${normalizedDate}).`,
    };
  }
  if (diffDays <= 90) {
    return {
      status: "expiring_soon" as const,
      rawDate: raw,
      normalizedDate,
      daysRemaining: diffDays,
      detail: `Expiring soon — ${diffDays} day${diffDays === 1 ? "" : "s"} remaining until ${normalizedDate}.`,
    };
  }
  return {
    status: "valid" as const,
    rawDate: raw,
    normalizedDate,
    daysRemaining: diffDays,
    detail: `Valid until ${normalizedDate} (${diffDays} days remaining).`,
  };
}

function inspectPdfDigitalSignature(pdfBytes: Buffer, category: string, visualSig: {
  visualSignaturePresent: boolean;
  visualSealPresent: boolean;
  qrPresent: boolean;
  note: string;
}) {
  const text = pdfBytes.toString("latin1");
  const hasSigDict = /\/Type\s*\/Sig\b/.test(text) || /\/FT\s*\/Sig\b/.test(text);
  const hasSubFilter =
    /\/SubFilter\s*\/(?:adbe\.pkcs7\.(?:detached|sha1)|ETSI\.CAdES\.detached|ETSI\.RFC3161)/i.test(
      text
    );
  const hasByteRange = /\/ByteRange\s*\[\s*\d+\s+\d+\s+\d+\s+\d+\s*\]/.test(text);
  const hasContents = /\/Contents\s*<[0-9A-Fa-f]{16,}/.test(text);

  let issuerHint = "";
  if (/digilocker/i.test(text)) issuerHint = "DigiLocker";
  else if (/uidai|unique identification authority/i.test(text)) issuerHint = "UIDAI (e-Aadhaar)";
  else if (/protean|nsdl/i.test(text)) issuerHint = "NSDL / Protean e-Gov";
  else if (/utiitsl/i.test(text)) issuerHint = "UTIITSL";
  else if (/national informatics centre|\bNIC\b/.test(text)) issuerHint = "NIC";
  else if (/income tax department/i.test(text)) issuerHint = "Income Tax Department";

  // Prioritize metadata inside the local /Type /Sig dictionary window when present
  const sigDictIdx = text.search(/\/Type\s*\/Sig\b/);
  const sigWindow =
    sigDictIdx >= 0 ? text.slice(Math.max(0, sigDictIdx - 120), sigDictIdx + 2000) : text;

  const signerMatch =
    sigWindow.match(/\/Name\s*\(([^()]{2,80})\)/) ||
    text.match(/\/Name\s*\(([^()]{2,80})\)/);
  const dateMatch =
    sigWindow.match(/\/M\s*\(D:(\d{4})(\d{2})(\d{2})/) ||
    text.match(/\/M\s*\(D:(\d{4})(\d{2})(\d{2})/);
  const signerHint = signerMatch ? signerMatch[1].replace(/[^\x20-\x7E]/g, "").trim() : "";
  const signingDateHint = dateMatch ? `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}` : "";

  const isEmbedded = hasSigDict || (hasSubFilter && hasByteRange && hasContents);
  const expectsDigital = DIGITAL_SIG_EXPECTED.has(category);

  if (isEmbedded && hasByteRange && hasContents) {
    return {
      method: "pdf_cryptographic" as const,
      status: "verified_structure" as const,
      hasDigitalSignatureDict: true,
      hasByteRange: true,
      issuerHint: issuerHint || "Embedded PKCS#7 / PDF Signer",
      signerHint,
      signingDateHint,
      visualSignaturePresent: visualSig.visualSignaturePresent,
      visualSealPresent: visualSig.visualSealPresent,
      qrPresent: visualSig.qrPresent,
      detail:
        "PDF contains a complete cryptographic signature dictionary (/ByteRange and PKCS#7 /Contents). Full certificate-authority chain trust should be confirmed in Adobe Reader or the official issuer portal.",
    };
  }

  if (isEmbedded) {
    return {
      method: "pdf_cryptographic" as const,
      status: "present_unverified" as const,
      hasDigitalSignatureDict: true,
      hasByteRange,
      issuerHint,
      signerHint,
      signingDateHint,
      visualSignaturePresent: visualSig.visualSignaturePresent,
      visualSealPresent: visualSig.visualSealPresent,
      qrPresent: visualSig.qrPresent,
      detail:
        "A PDF signature field was found, but its byte-range or PKCS#7 payload appears incomplete or flattened.",
    };
  }

  return {
    method: "pdf_cryptographic" as const,
    status: expectsDigital ? ("missing" as const) : ("not_applicable" as const),
    hasDigitalSignatureDict: false,
    hasByteRange: false,
    issuerHint,
    signerHint: "",
    signingDateHint: "",
    visualSignaturePresent: visualSig.visualSignaturePresent,
    visualSealPresent: visualSig.visualSealPresent,
    qrPresent: visualSig.qrPresent,
    detail: expectsDigital
      ? "No embedded PDF digital signature dictionary found. Official downloaded e-Aadhaar, e-PAN, and DigiLocker PDFs normally include a cryptographic signature — re-download the original PDF or review manually."
      : visualSig.note || "No embedded PDF digital signature detected.",
  };
}

const aiClient = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    detectedType: { type: "string" },
    category: {
      type: "string",
      enum: [
        "aadhaar",
        "e-aadhaar",
        "pan",
        "pan-ecard",
        "passport",
        "driving-licence",
        "voter-id",
        "ration-card",
        "digilocker",
        "ayushman-bharat",
        "abha",
        "e-shram",
        "senior-citizen",
        "bank-passbook",
        "document",
        "other",
      ],
    },
    isSpecimen: { type: "boolean" },
    formatStatus: { type: "string", enum: ["valid", "warning", "invalid"] },
    aiClassification: {
      type: "string",
      enum: ["genuine", "suspicious", "manual_review"],
    },
    summary: { type: "string" },
    ocrText: {
      type: "string",
      description: "Clean verbatim OCR transcript of all readable text on the document, preserving line breaks.",
    },
    extractedIdNumber: { type: "string" },
    extractedName: { type: "string" },
    extractedDob: { type: "string", description: "Date of birth if visible, empty string otherwise." },
    extractedExpiryDate: {
      type: "string",
      description: "Expiry or valid-till date if printed (prefer DD/MM/YYYY or YYYY-MM-DD). Empty if none.",
    },
    extractedIfsc: {
      type: "string",
      description: "11-character IFSC code for bank passbooks if visible, else empty string.",
    },
    imageQuality: {
      type: "object",
      properties: {
        readability: { type: "string", enum: ["clear", "fair", "poor"] },
        framing: { type: "string", enum: ["complete", "cropped", "tilted"] },
        glareOrBlur: { type: "boolean" },
        note: { type: "string" },
      },
      required: ["readability", "framing", "glareOrBlur", "note"],
    },
    signatureVisual: {
      type: "object",
      properties: {
        visualSignaturePresent: { type: "boolean" },
        visualSealPresent: { type: "boolean" },
        qrPresent: { type: "boolean" },
        note: { type: "string" },
      },
      required: ["visualSignaturePresent", "visualSealPresent", "qrPresent", "note"],
    },
    tampering: {
      type: "object",
      properties: {
        aiRiskLevel: { type: "string", enum: ["low", "moderate", "high"] },
        indicators: { type: "array", items: { type: "string" } },
        fontConsistency: { type: "string", enum: ["consistent", "mixed", "suspicious"] },
        photoBoundaryCheck: {
          type: "string",
          enum: ["clean", "irregular", "not_applicable"],
        },
        copyPasteArtifacts: { type: "boolean" },
        summary: { type: "string" },
      },
      required: [
        "aiRiskLevel",
        "indicators",
        "fontConsistency",
        "photoBoundaryCheck",
        "copyPasteArtifacts",
        "summary",
      ],
    },
    fieldValidations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          field: { type: "string" },
          value: { type: "string" },
          rule: { type: "string" },
          status: { type: "string", enum: ["pass", "warn", "fail"] },
          detail: { type: "string" },
        },
        required: ["field", "value", "rule", "status", "detail"],
      },
    },
    checks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          status: { type: "string", enum: ["pass", "warn", "fail"] },
          detail: { type: "string" },
        },
        required: ["name", "status", "detail"],
      },
    },
    fields: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          value: { type: "string" },
          sensitive: { type: "boolean" },
        },
        required: ["label", "value", "sensitive"],
      },
    },
    recommendations: { type: "array", items: { type: "string" } },
  },
  required: [
    "detectedType",
    "category",
    "isSpecimen",
    "formatStatus",
    "aiClassification",
    "summary",
    "ocrText",
    "extractedIdNumber",
    "extractedName",
    "extractedDob",
    "extractedExpiryDate",
    "extractedIfsc",
    "imageQuality",
    "signatureVisual",
    "tampering",
    "fieldValidations",
    "checks",
    "fields",
    "recommendations",
  ],
};

const SYSTEM_INSTRUCTION = `You are a careful, factual Indian identity & official document verification inspector.
Perform comprehensive format, OCR, field validation, visual tampering, expiry, and visual seal/signature inspection across:
Aadhaar Card, e-Aadhaar, PAN Card, PAN e-Card, Indian Passport, Driving Licence, Voter ID (EPIC), Ration Card, DigiLocker-issued documents, Ayushman Bharat Card (PM-JAY), ABHA Health ID Card, e-Shram Card, Senior Citizen ID Card, Bank Passbook, and general/landing page documents.

Honesty & accuracy rules:
- Strictly perform format, visual consistency, OCR, and screening checks. Never claim you queried UIDAI, ITD, MoRTH, ECI, or any government database.
- Extract all readable text faithfully in ocrText.
- IMPORTANT — avoid false positives on real photographed documents: real Aadhaar, PAN, Passport, Driving Licence, Voter ID, Ration, ABHA, and other Indian cards naturally have rectangular printed photo frames, QR codes, holograms, bilingual fonts (Hindi/regional + English in multiple weights/sizes), mild camera perspective/shadows, WhatsApp/JPEG compression, and plastic laminate glare. Do NOT flag normal printed card design, glare, shadows, or multi-language typography as tampering, copy-paste artifacts, or irregular photo boundaries.
- Only mark tampering.aiRiskLevel as 'high' or copyPasteArtifacts as true when there is concrete visual evidence of manipulation (e.g., clearly altered/overlaid digits with wrong baseline or background patch, whiteout/paint strokes covering text, mismatched replacement face/cutout spilling outside the printed frame, or duplicate cloned regions).
- Check presence of visual signatures, official seals/stamps, holograms, DigiLocker verified badges, or QR codes in signatureVisual.
- Extract any printed expiry / valid-till date into extractedExpiryDate (empty string if none). For Senior Citizen IDs, also check DOB in fieldValidations to confirm age 60+.
- Extract IFSC into extractedIfsc when checking a Bank Passbook.
- For landing pages or general documents (category "document"), also check layout hierarchy, readability/contrast, clipping, margins, missing sections, and draft placeholders (e.g. Lorem ipsum, TBD, [Insert ...]).
- Classify unrelated photos, selfies, memes, or blank/unrecognized uploads as category "other" and aiClassification "manual_review" (or "suspicious" if clearly mismatched against an expected document type).
- Classify aiClassification as:
  * 'genuine': format, layout, fonts, and required fields appear consistent with no concrete red flags.
  * 'suspicious': clear, concrete tampering artifacts, altered digits, forged layout, or severe structural errors.
  * 'manual_review': blurred, cropped, glare-obscured, partially unreadable, missing signature/seal on official PDF, specimen/sample mock, or uncertain visual cues.
- If the user chose a specific expected mode (other than 'auto') and uploaded a different document type, note the mismatch clearly and set aiClassification to 'manual_review' (unless tampering is also present).
- Keep descriptions concise, plain-English, and free of markdown syntax.`;

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

function isRetryableError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return status === 503 || status === 502 || status === 504;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isRetryableError(err) || attempt === 1) throw err;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "10mb" }));
app.use(
  (
    err: { type?: string; status?: number },
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err?.type === "entity.too.large" || err?.status === 413) {
      res.status(413).json({ error: "File is too large. Please upload a document smaller than 6 MB." });
      return;
    }
    if (err?.type === "entity.parse.failed" || err?.status === 400) {
      res.status(400).json({ error: "Invalid request payload. Please try uploading again." });
      return;
    }
    next(err);
  }
);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/check-document", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          "The AI checker is not configured right now. Please add your Gemini API key in Settings > Secrets and try again.",
      });
      return;
    }

    const body = req.body ?? {};
    const rawData = typeof body.fileData === "string" ? body.fileData : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "";
    const fileName = sanitizeText(body.fileName, 120) || "uploaded-document";
    const mode = typeof body.mode === "string" && ALLOWED_MODES.has(body.mode) ? body.mode : "auto";
    const maskPii = body.maskPii !== false;
    const clientElaRisk =
      body.clientElaRisk === "low" ||
      body.clientElaRisk === "moderate" ||
      body.clientElaRisk === "high"
        ? body.clientElaRisk
        : null;
    const clientEditingTool = sanitizeText(body.clientEditingTool, 80);

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({
        error: "Unsupported file type. Please upload a JPG, PNG, WEBP image or a PDF document.",
      });
      return;
    }

    const base64Data = rawData.includes(",") ? rawData.split(",")[1] || "" : rawData;
    const cleanedBase64 = base64Data.replace(/\s+/g, "");
    if (!cleanedBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanedBase64)) {
      res.status(400).json({ error: "Invalid file encoding. Please select the file again." });
      return;
    }

    const rawBuffer = Buffer.from(cleanedBase64, "base64");
    if (rawBuffer.byteLength === 0) {
      res.status(400).json({ error: "The uploaded file appears to be empty." });
      return;
    }
    if (rawBuffer.byteLength > MAX_FILE_BYTES) {
      res.status(413).json({
        error: "File is too large. Please upload a document smaller than 6 MB.",
      });
      return;
    }

    if (mimeType === "application/pdf") {
      const pdfHeader = rawBuffer.toString("latin1");
      if (!pdfHeader.startsWith("%PDF-")) {
        res.status(400).json({
          error: "This PDF file appears invalid or corrupted. Please upload a valid PDF or image.",
        });
        return;
      }
      if (/\/Encrypt\b/.test(pdfHeader)) {
        res.status(400).json({
          error:
            "This PDF is password-protected (common for downloaded e-Aadhaar files). Unlock or save an unprotected copy, then upload it again.",
        });
        return;
      }
    }

    const modeHint =
      mode === "auto"
        ? "Auto-detect the exact document type from the supported Indian identity/official documents or landing page/general document."
        : `The user expects document type "${mode}". Verify strictly against "${mode}" layout, field, numbering, and visual standards, and flag a mismatch if it appears to be a different document.`;

    const userPrompt = `Inspect the attached file named "${fileName}".
Instruction: ${modeHint}
Return structured JSON including complete OCR text, field validations, visual tampering assessment, expiry date (if printed), visual seal/signature/QR inspection, recommendations, and overall classification.`;

    const interaction = await withRetry(() =>
      aiClient.interactions.create({
        model: "gemini-helium",
        system_instruction: SYSTEM_INSTRUCTION,
        input: [
          {
            type: mimeType === "application/pdf" ? "document" : "image",
            mime_type: mimeType,
            data: cleanedBase64,
          },
          {
            type: "text",
            text: userPrompt,
          },
        ],
        store: false,
        generation_config: {
          thinking_level: "minimal",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: RESPONSE_SCHEMA,
        },
      })
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error: "The AI returned an empty response. Please try uploading a clearer copy.",
      });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      res.status(502).json({
        error: "Could not parse the document inspection result. Please try again.",
      });
      return;
    }

    const categoryRaw = typeof parsed.category === "string" ? parsed.category : "other";
    const category =
      categoryRaw === "other"
        ? "other"
        : ALLOWED_MODES.has(categoryRaw) && categoryRaw !== "auto"
          ? categoryRaw
          : "document";
    const isSpecimen = Boolean(parsed.isSpecimen);

    const rawIdNumber = sanitizeText(parsed.extractedIdNumber, 64);
    const rawName = sanitizeText(parsed.extractedName, 160);
    const rawDob = sanitizeText(parsed.extractedDob, 40);
    const rawExpiry = sanitizeText(parsed.extractedExpiryDate, 40);
    const rawIfsc = sanitizeText(parsed.extractedIfsc, 20);

    const deterministicCheck = runDeterministicIdCheck(
      category,
      rawIdNumber,
      rawName,
      rawIfsc,
      maskPii
    );

    const expiry = evaluateExpiry(category, rawExpiry);

    const sigVisObj = (parsed.signatureVisual ?? {}) as Record<string, unknown>;
    const visualSig = {
      visualSignaturePresent: Boolean(sigVisObj.visualSignaturePresent),
      visualSealPresent: Boolean(sigVisObj.visualSealPresent),
      qrPresent: Boolean(sigVisObj.qrPresent),
      note: sanitizeText(sigVisObj.note, 240),
    };

    const signature =
      mimeType === "application/pdf"
        ? inspectPdfDigitalSignature(rawBuffer, category, visualSig)
        : {
            method: "visual_seal" as const,
            status:
              visualSig.visualSignaturePresent || visualSig.visualSealPresent || visualSig.qrPresent
                ? ("present_unverified" as const)
                : DIGITAL_SIG_EXPECTED.has(category)
                  ? ("missing" as const)
                  : ("not_applicable" as const),
            hasDigitalSignatureDict: false,
            hasByteRange: false,
            issuerHint: "",
            signerHint: "",
            signingDateHint: "",
            visualSignaturePresent: visualSig.visualSignaturePresent,
            visualSealPresent: visualSig.visualSealPresent,
            qrPresent: visualSig.qrPresent,
            detail:
              visualSig.note ||
              "Image uploads cannot carry embedded PDF cryptographic signatures. Visual seal, holder signature, and QR presence were checked instead.",
          };

    const tampObj = (parsed.tampering ?? {}) as Record<string, unknown>;
    const tampering = {
      aiRiskLevel:
        tampObj.aiRiskLevel === "low" ||
        tampObj.aiRiskLevel === "moderate" ||
        tampObj.aiRiskLevel === "high"
          ? tampObj.aiRiskLevel
          : "low",
      indicators: Array.isArray(tampObj.indicators)
        ? tampObj.indicators.slice(0, 8).map((s) => sanitizeText(s, 220)).filter(Boolean)
        : [],
      fontConsistency:
        tampObj.fontConsistency === "consistent" ||
        tampObj.fontConsistency === "mixed" ||
        tampObj.fontConsistency === "suspicious"
          ? tampObj.fontConsistency
          : "consistent",
      photoBoundaryCheck:
        tampObj.photoBoundaryCheck === "clean" ||
        tampObj.photoBoundaryCheck === "irregular" ||
        tampObj.photoBoundaryCheck === "not_applicable"
          ? tampObj.photoBoundaryCheck
          : "not_applicable",
      copyPasteArtifacts: Boolean(tampObj.copyPasteArtifacts),
      summary: sanitizeText(tampObj.summary, 360) || "Visual consistency inspected.",
    };

    if (clientEditingTool) {
      tampering.indicators.unshift(`Metadata references editing software: ${clientEditingTool}`);
      if (tampering.aiRiskLevel === "low") {
        tampering.aiRiskLevel = "moderate";
      }
    }

    const checksInput = Array.isArray(parsed.checks) ? parsed.checks : [];
    const checks: Array<{ name: string; status: "pass" | "warn" | "fail"; detail: string }> =
      checksInput.slice(0, 12).map((item) => {
        const obj = (item ?? {}) as Record<string, unknown>;
        const status =
          obj.status === "pass" || obj.status === "warn" || obj.status === "fail"
            ? obj.status
            : "warn";
        return {
          name: sanitizeText(obj.name, 90) || "Format Check",
          status,
          detail: sanitizeText(obj.detail, 280),
        };
      });

    if (deterministicCheck) {
      checks.unshift({
        name: `${deterministicCheck.label} (Verified)`,
        status:
          deterministicCheck.checksumValid === false || !deterministicCheck.patternValid
            ? "fail"
            : deterministicCheck.checksumValid === null
              ? "warn"
              : "pass",
        detail: deterministicCheck.detail,
      });
    }

    if (expiry.status === "expired") {
      checks.push({
        name: "Expiry Date Verification",
        status: "fail",
        detail: expiry.detail,
      });
    } else if (expiry.status === "expiring_soon") {
      checks.push({
        name: "Expiry Date Verification",
        status: "warn",
        detail: expiry.detail,
      });
    } else if (expiry.status === "valid") {
      checks.push({
        name: "Expiry Date Verification",
        status: "pass",
        detail: expiry.detail,
      });
    }

    if (category === "senior-citizen" && rawDob) {
      const dobDate = parseDateFlexible(rawDob);
      if (dobDate) {
        const ageYears = Math.floor(
          (Date.now() - dobDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25)
        );
        checks.push({
          name: "Senior Citizen Age Check (60+)",
          status: ageYears >= 60 ? "pass" : "fail",
          detail:
            ageYears >= 60
              ? `DOB indicates age ${ageYears} (meets 60+ eligibility).`
              : `DOB indicates age ${ageYears}, which is below 60 years.`,
        });
      }
    }

    // Deterministic requested-mode mismatch check
    const COMPATIBLE_SUBTYPES: Record<string, Set<string>> = {
      aadhaar: new Set(["aadhaar", "e-aadhaar", "digilocker"]),
      "e-aadhaar": new Set(["aadhaar", "e-aadhaar", "digilocker"]),
      pan: new Set(["pan", "pan-ecard", "digilocker"]),
      "pan-ecard": new Set(["pan", "pan-ecard", "digilocker"]),
      "driving-licence": new Set(["driving-licence", "digilocker"]),
      "voter-id": new Set(["voter-id", "digilocker"]),
      "ration-card": new Set(["ration-card", "digilocker"]),
      "ayushman-bharat": new Set(["ayushman-bharat", "abha", "digilocker"]),
      abha: new Set(["abha", "ayushman-bharat", "digilocker"]),
    };
    const isSubtypeMismatch =
      mode !== "auto" &&
      category !== mode &&
      (Boolean(COMPATIBLE_SUBTYPES[mode]?.has(category)) || mode === "digilocker");
    const isHardModeMismatch =
      mode !== "auto" && category !== mode && !isSubtypeMismatch;

    if (isHardModeMismatch) {
      checks.unshift({
        name: "Expected Document Type Match",
        status: "warn",
        detail: `You selected "${mode}", but this upload looks like "${category}". Switch to Auto-Detect or "${category}" to verify against the right rules.`,
      });
    } else if (isSubtypeMismatch) {
      checks.unshift({
        name: "Expected Document Type Match",
        status: "warn",
        detail: `Selected "${mode}", but uploaded file appears to be "${category}".`,
      });
    }

    const fieldValidationsInput = Array.isArray(parsed.fieldValidations)
      ? parsed.fieldValidations
      : [];
    const fieldValidations = fieldValidationsInput.slice(0, 12).map((item) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      const field = sanitizeText(obj.field, 80) || "Field";
      const val = sanitizeText(obj.value, 180) || "Not visible";
      const status =
        obj.status === "pass" || obj.status === "warn" || obj.status === "fail"
          ? obj.status
          : "warn";
      return {
        field,
        value: maskPii ? maskFieldValue(field, val, category) : val,
        rule: sanitizeText(obj.rule, 140),
        status,
        detail: sanitizeText(obj.detail, 240),
      };
    });

    const fieldsInput = Array.isArray(parsed.fields) ? parsed.fields : [];
    const fields = fieldsInput.slice(0, 14).map((item) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      const label = sanitizeText(obj.label, 80) || "Field";
      const rawVal = sanitizeText(obj.value, 220) || "Not visible";
      const sensitive = Boolean(obj.sensitive) || isSensitiveFieldLabel(label);
      return {
        label,
        value: maskPii && sensitive ? maskFieldValue(label, rawVal, category) : rawVal,
        sensitive,
      };
    });

    // Redact ID numbers inside OCR text when masking is enabled
    let ocrText = sanitizeText(parsed.ocrText, 6000);
    if (maskPii && ocrText) {
      ocrText = ocrText
        // 14-digit ABHA (hyphen or space separated, or unspaced) — MUST run before 12-digit Aadhaar
        .replace(/\b(\d{2})[\s-](\d{4})[\s-](\d{4})[\s-](\d{4})\b/g, "XX-XXXX-XXXX-$4")
        .replace(/\b(\d{10})(\d{4})\b/g, "XXXXXXXXXX$2")
        // Spaced/hyphenated 12-digit Aadhaar
        .replace(/\b(\d{4})[\s-](\d{4})[\s-](\d{4})\b/g, "XXXX XXXX $3")
        // 13-18 digit bank account numbers
        .replace(/\b\d{9,14}(\d{4})\b/g, (full, last4: string) =>
          `${"X".repeat(Math.max(0, full.length - 4))}${last4}`
        )
        // Unspaced 12-digit Aadhaar / UAN
        .replace(/\b(\d{8})(\d{4})\b/g, "XXXXXXXX$2")
        // PAN (case-insensitive)
        .replace(/\b([A-Z]{3})([A-Z]{2})(\d{4})([A-Z])\b/gi, "$1XX$3$4")
        // Voter ID (EPIC)
        .replace(/\b([A-Z]{3})(\d{3})(\d{4})\b/gi, "XXX$3")
        // Indian Passport
        .replace(/\b([A-PR-WY][1-9]\d{2})(\d{4})\b/g, "XXXX$2");
    }

    const recommendationsInput = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
    const recommendations = recommendationsInput
      .slice(0, 8)
      .map((r) => sanitizeText(r, 240))
      .filter(Boolean);

    const qObj = (parsed.imageQuality ?? {}) as Record<string, unknown>;
    const imageQuality = {
      readability:
        qObj.readability === "clear" || qObj.readability === "fair" || qObj.readability === "poor"
          ? qObj.readability
          : "fair",
      framing:
        qObj.framing === "complete" || qObj.framing === "cropped" || qObj.framing === "tilted"
          ? qObj.framing
          : "complete",
      glareOrBlur: Boolean(qObj.glareOrBlur),
      note: sanitizeText(qObj.note, 220) || "Image clarity evaluated.",
    };

    // Reconcile Format Status + Genuine / Suspicious / Manual Review Classification
    let formatStatus: "valid" | "warning" | "invalid" =
      parsed.formatStatus === "valid" ||
      parsed.formatStatus === "warning" ||
      parsed.formatStatus === "invalid"
        ? parsed.formatStatus
        : "warning";

    const idFailed = Boolean(
      deterministicCheck &&
        (!deterministicCheck.patternValid || deterministicCheck.checksumValid === false)
    );
    const isExpired = expiry.status === "expired";
    const imageObscured =
      imageQuality.readability === "poor" ||
      imageQuality.framing === "cropped" ||
      imageQuality.glareOrBlur;

    // Require concrete AI tampering evidence before flagging automatic "suspicious".
    // Client ELA alone is never conclusive on sharp QR codes, screenshots, or camera photos.
    const highTampering =
      tampering.aiRiskLevel === "high" ||
      tampering.copyPasteArtifacts ||
      tampering.fontConsistency === "suspicious" ||
      (tampering.photoBoundaryCheck === "irregular" && tampering.aiRiskLevel !== "low");
    const hasCheckFail = checks.some((c) => c.status === "fail");

    if ((idFailed && !imageObscured) || isExpired || hasCheckFail) {
      formatStatus = "invalid";
    } else if (
      formatStatus === "valid" &&
      (checks.some((c) => c.status === "warn") ||
        expiry.status === "expiring_soon" ||
        isHardModeMismatch ||
        isSubtypeMismatch ||
        (idFailed && imageObscured))
    ) {
      formatStatus = "warning";
    }

    let classification: "genuine" | "suspicious" | "manual_review" =
      parsed.aiClassification === "genuine" ||
      parsed.aiClassification === "suspicious" ||
      parsed.aiClassification === "manual_review"
        ? parsed.aiClassification
        : "manual_review";

    const reasons: string[] = [];
    if (highTampering) {
      classification = "suspicious";
      const specificIndicator = tampering.indicators[0];
      reasons.push(
        specificIndicator
          ? `Visual tampering flagged: ${specificIndicator}`
          : "Concrete visual tampering or manipulation artifacts were detected (see Tampering tab)."
      );
    } else if (idFailed && !imageObscured) {
      classification = "suspicious";
      reasons.push(
        deterministicCheck
          ? `${deterministicCheck.label} failed: ${deterministicCheck.detail}`
          : "Document ID pattern or checksum verification failed."
      );
    } else if (idFailed && imageObscured) {
      classification = "manual_review";
      reasons.push(
        "The ID number could not be verified cleanly — likely due to blur, glare, or cropping. Please upload a clearer, well-lit photo."
      );
    } else if (isHardModeMismatch) {
      classification = "manual_review";
      reasons.push(
        `You selected "${mode}", but the uploaded file looks like "${category}". Try switching to Auto-Detect.`
      );
    } else if (hasCheckFail && !isExpired) {
      classification = "manual_review";
      const failedCheck = checks.find((c) => c.status === "fail");
      reasons.push(
        failedCheck
          ? `Check failed (${failedCheck.name}): ${failedCheck.detail}`
          : "One or more required verification checks failed and need manual review."
      );
    } else if (isExpired) {
      classification = "manual_review";
      reasons.push(expiry.detail || "Document has passed its printed expiry date.");
    } else if (
      isSpecimen ||
      isSubtypeMismatch ||
      category === "other" ||
      imageQuality.readability === "poor" ||
      imageQuality.framing === "cropped" ||
      signature.status === "missing" ||
      tampering.aiRiskLevel === "moderate" ||
      tampering.fontConsistency === "mixed" ||
      clientElaRisk === "moderate" ||
      clientElaRisk === "high" ||
      Boolean(clientEditingTool)
    ) {
      if (classification === "genuine") {
        classification = "manual_review";
      }
      if (category === "other") {
        reasons.push("File was not recognized as a supported official document.");
      }
      if (isSubtypeMismatch) {
        reasons.push(`Detected subtype (${category}) differs from selected type (${mode}).`);
      }
      if (isSpecimen) reasons.push("Marked as a specimen / sample document.");
      if (imageQuality.readability === "poor" || imageQuality.framing === "cropped") {
        reasons.push("Low readability or cropped framing prevents complete automated checks.");
      }
      if (signature.status === "missing") {
        reasons.push("Expected embedded PDF digital signature was not detected (normal for scans or screenshots).");
      }
      if (tampering.fontConsistency === "mixed") {
        reasons.push("Mixed font styles noticed across fields — please confirm visually.");
      }
      if ((clientElaRisk === "moderate" || clientElaRisk === "high") && !clientEditingTool) {
        reasons.push(
          "Compression differences noticed in the ELA heatmap (often caused by sharp QR codes, screenshots, or camera photos — inspect Tampering tab)."
        );
      }
      if (tampering.aiRiskLevel === "moderate" && !clientEditingTool) {
        reasons.push("Moderate visual cues warrant a quick manual look.");
      }
      if (clientEditingTool) {
        reasons.push(`File metadata references editing/export software (${clientEditingTool}).`);
      }
    }

    if (reasons.length === 0) {
      reasons.push(
        classification === "genuine"
          ? "Format structure, required fields, and visual consistency checks passed with no red flags."
          : classification === "suspicious"
            ? "Structural or visual anomalies were found and require close inspection."
            : "Some checks could not be confirmed automatically; review manually before accepting."
      );
    }

    const summary = sanitizeText(parsed.summary, 420) || "Document inspection completed.";

    res.json({
      fileName,
      requestedMode: mode,
      detectedType: sanitizeText(parsed.detectedType, 100) || "Document",
      category,
      isSpecimen,
      formatStatus,
      classification,
      classificationReason: reasons.join(" "),
      summary,
      masked: maskPii,
      ocrText,
      deterministicCheck,
      imageQuality,
      expiry,
      signature,
      tampering,
      forensics: null,
      duplicate: null,
      fieldValidations,
      checks,
      fields,
      recommendations,
    });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    const message = (err as { message?: string })?.message || "";
    console.error("Document check error:", status, message);

    if (status === 403 || status === 401 || message.includes("API_KEY_INVALID")) {
      res.status(403).json({
        error: "The Gemini API key was rejected. Please verify it in Settings > Secrets.",
      });
      return;
    }
    if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
      res.status(429).json({
        error: "Free-tier AI rate limit reached temporarily. Please wait a moment and try again.",
      });
      return;
    }
    if (status === 400 || message.includes("INVALID_ARGUMENT")) {
      res.status(400).json({
        error:
          "Could not read this document file. Make sure it is a clear, valid, unencrypted JPG, PNG, WEBP, or PDF.",
      });
      return;
    }
    res.status(500).json({
      error: "We could not complete the document check right now. Please try again in a moment.",
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`DocVerify server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
