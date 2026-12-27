export type CheckMode =
  | "auto"
  | "aadhaar"
  | "e-aadhaar"
  | "pan"
  | "pan-ecard"
  | "passport"
  | "driving-licence"
  | "voter-id"
  | "ration-card"
  | "digilocker"
  | "ayushman-bharat"
  | "abha"
  | "e-shram"
  | "senior-citizen"
  | "bank-passbook"
  | "document";

export type DocumentCategory = Exclude<CheckMode, "auto"> | "other";

export type FormatStatus = "valid" | "warning" | "invalid";

export type VerificationClassification = "genuine" | "suspicious" | "manual_review";

export interface CheckItem {
  name: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export interface ExtractedField {
  label: string;
  value: string;
  sensitive: boolean;
}

export interface FieldValidationResult {
  field: string;
  value: string;
  rule: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export interface DeterministicCheck {
  type: string;
  label: string;
  rawMasked: string;
  patternValid: boolean;
  checksumValid: boolean | null;
  detail: string;
  entityType?: string;
}

export interface ImageQuality {
  readability: "clear" | "fair" | "poor";
  framing: "complete" | "cropped" | "tilted";
  glareOrBlur: boolean;
  note: string;
}

export interface ExpiryVerification {
  status: "valid" | "expiring_soon" | "expired" | "not_applicable" | "not_found";
  rawDate: string;
  normalizedDate: string;
  daysRemaining: number | null;
  detail: string;
}

export interface SignatureVerification {
  method: "pdf_cryptographic" | "visual_seal" | "none";
  status: "verified_structure" | "present_unverified" | "missing" | "not_applicable";
  hasDigitalSignatureDict: boolean;
  hasByteRange: boolean;
  issuerHint: string;
  signerHint: string;
  signingDateHint: string;
  visualSignaturePresent: boolean;
  visualSealPresent: boolean;
  qrPresent: boolean;
  detail: string;
}

export interface TamperingAssessment {
  aiRiskLevel: "low" | "moderate" | "high";
  indicators: string[];
  fontConsistency: "consistent" | "mixed" | "suspicious";
  photoBoundaryCheck: "clean" | "irregular" | "not_applicable";
  copyPasteArtifacts: boolean;
  summary: string;
}

export interface ImageForensics {
  isImage: boolean;
  width: number | null;
  height: number | null;
  aspectRatio: string;
  sha256: string;
  dhash: string | null;
  elaScore: number | null; // 0-100 anomaly score (higher = stronger localized compression mismatch)
  elaRisk: "low" | "moderate" | "high" | "not_applicable";
  elaHeatmapUrl: string | null;
  editingSoftwareDetected: string | null;
  metadataNote: string;
  summary: string;
}

export interface DuplicateCheckResult {
  status: "unique" | "exact_duplicate" | "near_duplicate";
  similarityPercent: number | null;
  matchedAt: string | null;
  matchedType: string | null;
  matchedFileName: string | null;
  detail: string;
}

export interface DocumentCheckResult {
  fileName: string;
  requestedMode: CheckMode;
  detectedType: string;
  category: DocumentCategory;
  isSpecimen: boolean;
  formatStatus: FormatStatus;
  classification: VerificationClassification;
  classificationReason: string;
  summary: string;
  masked: boolean;
  ocrText: string;
  deterministicCheck: DeterministicCheck | null;
  imageQuality: ImageQuality;
  expiry: ExpiryVerification;
  signature: SignatureVerification;
  tampering: TamperingAssessment;
  forensics: ImageForensics | null;
  duplicate: DuplicateCheckResult | null;
  fieldValidations: FieldValidationResult[];
  checks: CheckItem[];
  fields: ExtractedField[];
  recommendations: string[];
}

export interface UploadedFilePayload {
  fileName: string;
  mimeType: string;
  size: number;
  base64Data: string;
  rawBytes: Uint8Array;
  previewUrl: string | null;
}

export interface NumberValidationResult {
  type: "aadhaar" | "pan" | "passport" | "driving-licence" | "voter-id" | "ifsc";
  status: FormatStatus;
  formattedValue: string;
  headline: string;
  details: Array<{ label: string; value: string; ok: boolean }>;
}
