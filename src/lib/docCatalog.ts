import type { CheckMode } from "../types";

export type DocGroup = "all" | "identity" | "travel" | "health" | "banking";

export interface DocTypeMeta {
  id: Exclude<CheckMode, "auto">;
  label: string;
  shortLabel: string;
  group: Exclude<DocGroup, "all">;
  pattern: string;
  expiryRule: string;
  signatureRule: string;
  checksSummary: string;
}

export const DOC_CATALOG: DocTypeMeta[] = [
  {
    id: "aadhaar",
    label: "Aadhaar Card",
    shortLabel: "Aadhaar",
    group: "identity",
    pattern: "XXXX XXXX XXXX",
    expiryRule: "Lifetime (no expiry)",
    signatureRule: "QR code & UIDAI layout",
    checksSummary: "12-digit length, non-0/1 prefix, Verhoeff checksum, photo, DOB/YOB, gender, and address side.",
  },
  {
    id: "e-aadhaar",
    label: "e-Aadhaar (PDF / Digital)",
    shortLabel: "e-Aadhaar",
    group: "identity",
    pattern: "XXXX XXXX XXXX",
    expiryRule: "Lifetime (check download date)",
    signatureRule: "Embedded PDF digital signature",
    checksSummary: "Verhoeff checksum, cut-out card markers, masked option, download date, and PDF signature dictionary.",
  },
  {
    id: "pan",
    label: "PAN Card",
    shortLabel: "PAN",
    group: "identity",
    pattern: "AAAAA9999A",
    expiryRule: "Lifetime (no expiry)",
    signatureRule: "Cardholder signature & ITD seal",
    checksSummary: "10-character pattern, 4th-char entity code, 5th-char surname match, father's name, DOB, and photo.",
  },
  {
    id: "pan-ecard",
    label: "PAN e-Card",
    shortLabel: "PAN e-Card",
    group: "identity",
    pattern: "AAAAA9999A",
    expiryRule: "Lifetime (no expiry)",
    signatureRule: "Digital PDF signature & QR",
    checksSummary: "NSDL/Protean or UTIITSL e-PAN layout, enhanced QR presence, entity code, and embedded PDF signature.",
  },
  {
    id: "passport",
    label: "Indian Passport",
    shortLabel: "Passport",
    group: "travel",
    pattern: "A9999999",
    expiryRule: "Valid for 10 yrs (5 yrs minor)",
    signatureRule: "MRZ lines & holder signature",
    checksSummary: "8-char passport number, MRZ two-line sanity check, nationality IND, issue & expiry dates.",
  },
  {
    id: "driving-licence",
    label: "Driving Licence",
    shortLabel: "Driving Licence",
    group: "travel",
    pattern: "SSRR YYYY 9999999",
    expiryRule: "Transport / Non-Transport validity",
    signatureRule: "Issuing RTO authority & seal",
    checksSummary: "Valid Indian state/UT RTO prefix, issue year, 7-digit serial, vehicle class, and expiry status.",
  },
  {
    id: "voter-id",
    label: "Voter ID (EPIC)",
    shortLabel: "Voter ID",
    group: "travel",
    pattern: "AAA9999999",
    expiryRule: "Lifetime (check address updates)",
    signatureRule: "ECI hologram / electoral seal",
    checksSummary: "3-letter + 7-digit EPIC format, Election Commission header, relative's name, DOB/age, and photo.",
  },
  {
    id: "ration-card",
    label: "Ration Card",
    shortLabel: "Ration Card",
    group: "health",
    pattern: "10–15 alphanumeric",
    expiryRule: "Check state renewal validity",
    signatureRule: "State PDS stamp / QR",
    checksSummary: "State Food & Civil Supplies header, card category (APL/BPL/AAY/PHH), family members, and FPS details.",
  },
  {
    id: "digilocker",
    label: "DigiLocker Document",
    shortLabel: "DigiLocker",
    group: "banking",
    pattern: "in.gov.* URI",
    expiryRule: "Follows underlying document",
    signatureRule: "DigiLocker Verified badge + PDF sig",
    checksSummary: "Checks DigiLocker verified seal, issuing authority line, document URI, and embedded PDF digital signature.",
  },
  {
    id: "ayushman-bharat",
    label: "Ayushman Bharat Card (PM-JAY)",
    shortLabel: "Ayushman Bharat",
    group: "health",
    pattern: "9-char / 14-digit ABHA",
    expiryRule: "Annual scheme eligibility",
    signatureRule: "NHA / PM-JAY logo & QR",
    checksSummary: "PM-JAY / ABHA ID structure, beneficiary name, YOB, gender, state tag, and scheme branding.",
  },
  {
    id: "abha",
    label: "ABHA Health ID Card",
    shortLabel: "ABHA Card",
    group: "health",
    pattern: "99-9999-9999-9999",
    expiryRule: "Lifetime (no expiry)",
    signatureRule: "ABDM QR code",
    checksSummary: "14-digit ABHA number, optional @abdm/@ndhm address, holder demographics, and scannable QR layout.",
  },
  {
    id: "e-shram",
    label: "e-Shram Card",
    shortLabel: "e-Shram",
    group: "health",
    pattern: "9999 9999 9999",
    expiryRule: "Lifetime (periodic KYC)",
    signatureRule: "MoLE QR code & seal",
    checksSummary: "12-digit Universal Account Number (UAN), occupation, blood group, contact field, and QR code.",
  },
  {
    id: "senior-citizen",
    label: "Senior Citizen ID Card",
    shortLabel: "Senior Citizen",
    group: "health",
    pattern: "State/Authority ID",
    expiryRule: "Verify validity date if printed",
    signatureRule: "Authority signature & stamp",
    checksSummary: "Checks issuing authority header, ID number, emergency contact, and DOB confirming age 60 or older.",
  },
  {
    id: "bank-passbook",
    label: "Bank Passbook",
    shortLabel: "Bank Passbook",
    group: "banking",
    pattern: "IFSC: AAAA0XXXXXX",
    expiryRule: "Check latest transaction date",
    signatureRule: "Branch manager stamp & signature",
    checksSummary: "Validates 11-char IFSC code, 9–18 digit account number, MICR code, holder name, and branch stamp.",
  },
  {
    id: "document",
    label: "Landing Page / General Doc",
    shortLabel: "Page / PDF",
    group: "banking",
    pattern: "PDF / PNG / JPG",
    expiryRule: "Optional date check",
    signatureRule: "Checks signature if embedded",
    checksSummary: "Layout hierarchy, margins, readable contrast, missing sections, clipping, and draft placeholder text.",
  },
];

export const DOC_GROUPS: Array<{ id: DocGroup; label: string }> = [
  { id: "all", label: "All Formats" },
  { id: "identity", label: "Aadhaar & PAN" },
  { id: "travel", label: "Passport, DL & Voter" },
  { id: "health", label: "Health & Welfare" },
  { id: "banking", label: "Banking & Digital" },
];
