import type { DuplicateCheckResult, ImageForensics } from "../types";

const REGISTRY_KEY = "docverify_hash_registry_v1";
const MAX_REGISTRY_ENTRIES = 50;

export interface HashRegistryEntry {
  sha256: string;
  dhash: string | null;
  detectedType: string;
  classification: string;
  checkedAt: string;
  fileName: string;
}

const EDITING_TOOLS = [
  "Adobe Photoshop",
  "Photoshop",
  "GIMP",
  "Canva",
  "Pixlr",
  "Photopea",
  "Snapseed",
  "Lightroom",
  "Paint.NET",
  "CorelDRAW",
  "Affinity Photo",
  "PicsArt",
  "InDesign",
  "Illustrator",
  "ImageMagick",
  "Fotor",
];

function bytesToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export async function computeSha256(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", copy);
  return bytesToHex(digest);
}

function extractAsciiWindow(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    const code = bytes[i];
    out += code >= 32 && code <= 126 ? String.fromCharCode(code) : " ";
  }
  return out;
}

export function detectEditingSoftware(bytes: Uint8Array): string | null {
  // Inspect first 64 KB (EXIF/XMP/PNG tEXt chunks) AND last 64 KB (PDF trailer /Producer & /Creator)
  const windowSize = 65536;
  const head = extractAsciiWindow(bytes.subarray(0, Math.min(bytes.length, windowSize)));
  const tail =
    bytes.length > windowSize
      ? extractAsciiWindow(bytes.subarray(Math.max(windowSize, bytes.length - windowSize)))
      : "";
  const combined = `${head} ${tail}`;
  for (const tool of EDITING_TOOLS) {
    const escaped = tool.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = tool.length <= 6 ? new RegExp(`\\b${escaped}\\b`, "i") : new RegExp(escaped, "i");
    if (regex.test(combined)) {
      return tool;
    }
  }
  return null;
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          "This image file appears corrupted or unreadable. Please upload a valid JPG, PNG, or WEBP file."
        )
      );
    img.src = dataUrl;
  });
}

function computeDhashFromImage(img: HTMLImageElement): string {
  const w = 9;
  const h = 8;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const gray: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    gray.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }
  let bits = "";
  for (let row = 0; row < h; row++) {
    for (let col = 0; col < w - 1; col++) {
      const left = gray[row * w + col];
      const right = gray[row * w + col + 1];
      bits += left > right ? "1" : "0";
    }
  }
  // Convert 64 bits to 16 hex chars
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) {
    hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  }
  return hex;
}

export function hammingDistanceHex(a: string, b: string): number {
  if (!a || !b || a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    let xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (xor > 0) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}

async function computeEla(img: HTMLImageElement): Promise<{
  elaScore: number;
  elaRisk: "low" | "moderate" | "high";
  heatmapUrl: string;
  summary: string;
}> {
  const maxDim = 480;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(32, Math.round((img.naturalWidth || 320) * scale));
  const h = Math.max(32, Math.round((img.naturalHeight || 200) * scale));

  const origCanvas = document.createElement("canvas");
  origCanvas.width = w;
  origCanvas.height = h;
  const origCtx = origCanvas.getContext("2d")!;
  origCtx.drawImage(img, 0, 0, w, h);
  const origPixels = origCtx.getImageData(0, 0, w, h).data;

  const jpegUrl = origCanvas.toDataURL("image/jpeg", 0.88);
  const recompImg = await loadImageElement(jpegUrl);

  const recompCanvas = document.createElement("canvas");
  recompCanvas.width = w;
  recompCanvas.height = h;
  const recompCtx = recompCanvas.getContext("2d")!;
  recompCtx.drawImage(recompImg, 0, 0, w, h);
  const recompPixels = recompCtx.getImageData(0, 0, w, h).data;

  const heatCanvas = document.createElement("canvas");
  heatCanvas.width = w;
  heatCanvas.height = h;
  const heatCtx = heatCanvas.getContext("2d")!;
  const heatImage = heatCtx.createImageData(w, h);
  const heatPixels = heatImage.data;

  // Measure localized block error energy (16x16 tiles)
  const blockSize = 16;
  const cols = Math.floor(w / blockSize);
  const rows = Math.floor(h / blockSize);
  const blockMeans: number[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const dr = Math.abs(origPixels[idx] - recompPixels[idx]);
      const dg = Math.abs(origPixels[idx + 1] - recompPixels[idx + 1]);
      const db = Math.abs(origPixels[idx + 2] - recompPixels[idx + 2]);
      const diff = (dr + dg + db) / 3;
      const amp = Math.min(255, Math.round(diff * 12));

      // Clean blue-to-amber-to-crimson heatmap
      if (amp < 70) {
        heatPixels[idx] = 15;
        heatPixels[idx + 1] = 23 + amp;
        heatPixels[idx + 2] = 52 + amp * 2;
      } else if (amp < 155) {
        heatPixels[idx] = 200;
        heatPixels[idx + 1] = 135;
        heatPixels[idx + 2] = 25;
      } else {
        heatPixels[idx] = 220;
        heatPixels[idx + 1] = 38;
        heatPixels[idx + 2] = 38;
      }
      heatPixels[idx + 3] = 255;
    }
  }
  heatCtx.putImageData(heatImage, 0, 0);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let count = 0;
      for (let dy = 0; dy < blockSize; dy++) {
        for (let dx = 0; dx < blockSize; dx++) {
          const x = c * blockSize + dx;
          const y = r * blockSize + dy;
          const idx = (y * w + x) * 4;
          const diff =
            (Math.abs(origPixels[idx] - recompPixels[idx]) +
              Math.abs(origPixels[idx + 1] - recompPixels[idx + 1]) +
              Math.abs(origPixels[idx + 2] - recompPixels[idx + 2])) /
            3;
          sum += diff;
          count++;
        }
      }
      blockMeans.push(sum / Math.max(1, count));
    }
  }

  const mean = blockMeans.reduce((a, b) => a + b, 0) / Math.max(1, blockMeans.length);
  const variance =
    blockMeans.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) /
    Math.max(1, blockMeans.length);
  const stdDev = Math.sqrt(variance);
  const outliers = blockMeans.filter((v) => v > mean + 2.8 * Math.max(0.8, stdDev)).length;
  const outlierRatio = outliers / Math.max(1, blockMeans.length);

  // Normalized anomaly score (0-100): calibrated so normal text/QR edges do not falsely trigger high risk
  const rawScore = Math.min(100, Math.round(outlierRatio * 520 + stdDev * 3.5));
  const elaRisk: "low" | "moderate" | "high" =
    rawScore >= 78 ? "high" : rawScore >= 45 ? "moderate" : "low";

  const summary =
    elaRisk === "high"
      ? "Noticeable compression differences stand out across parts of this image. Sharp QR codes, printed text, and screenshots can trigger this too — check the red areas for pasted text or altered digits."
      : elaRisk === "moderate"
        ? "Mild uneven compression detected. This is common on phone photos, screenshots, and cards with QR codes — review alongside the AI tampering check."
        : "Compression error levels look uniform across the image with no strong localized splicing signature.";

  return {
    elaScore: rawScore,
    elaRisk,
    heatmapUrl: heatCanvas.toDataURL("image/png"),
    summary,
  };
}

export function getHashRegistry(): HashRegistryEntry[] {
  try {
    const raw = localStorage.getItem(REGISTRY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearHashRegistry(): void {
  try {
    localStorage.removeItem(REGISTRY_KEY);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function checkDuplicateInRegistry(
  sha256: string,
  dhash: string | null
): DuplicateCheckResult {
  const entries = getHashRegistry();
  const exact = entries.find((e) => e.sha256 === sha256);
  if (exact) {
    return {
      status: "exact_duplicate",
      similarityPercent: 100,
      matchedAt: exact.checkedAt,
      matchedType: exact.detectedType,
      matchedFileName: exact.fileName,
      detail: `Exact file fingerprint (SHA-256) matches a ${exact.detectedType} checked on ${new Date(
        exact.checkedAt
      ).toLocaleString()}.`,
    };
  }

  if (dhash && dhash.length === 16) {
    let bestEntry: HashRegistryEntry | null = null;
    let bestDist = 64;
    for (const entry of entries) {
      if (!entry.dhash) continue;
      const dist = hammingDistanceHex(dhash, entry.dhash);
      if (dist < bestDist) {
        bestDist = dist;
        bestEntry = entry;
      }
    }
    if (bestEntry && bestDist <= 8) {
      const sim = Math.round(((64 - bestDist) / 64) * 100);
      return {
        status: "near_duplicate",
        similarityPercent: sim,
        matchedAt: bestEntry.checkedAt,
        matchedType: bestEntry.detectedType,
        matchedFileName: bestEntry.fileName,
        detail: `Perceptual image fingerprint is ${sim}% similar to a ${bestEntry.detectedType} checked earlier in this browser (possible resized or re-saved copy).`,
      };
    }
  }

  return {
    status: "unique",
    similarityPercent: null,
    matchedAt: null,
    matchedType: null,
    matchedFileName: null,
    detail:
      entries.length === 0
        ? "No prior documents recorded in this browser. Its hash has been logged locally (no image saved) for future duplicate checks."
        : `Checked against ${entries.length} local document hash${
            entries.length === 1 ? "" : "es"
          }. No exact or near-duplicate match found.`,
  };
}

export function recordHashInRegistry(entry: HashRegistryEntry): void {
  try {
    const existing = getHashRegistry().filter((e) => e.sha256 !== entry.sha256);
    const updated = [entry, ...existing].slice(0, MAX_REGISTRY_ENTRIES);
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota/storage errors
  }
}

export async function runClientForensics(
  bytes: Uint8Array,
  mimeType: string,
  previewUrl: string | null
): Promise<{ forensics: ImageForensics; duplicate: DuplicateCheckResult }> {
  const sha256 = await computeSha256(bytes);
  const editingSoftware = detectEditingSoftware(bytes);

  if (!mimeType.startsWith("image/") || !previewUrl) {
    const duplicate = checkDuplicateInRegistry(sha256, null);
    return {
      forensics: {
        isImage: false,
        width: null,
        height: null,
        aspectRatio: "PDF",
        sha256,
        dhash: null,
        elaScore: null,
        elaRisk: "not_applicable",
        elaHeatmapUrl: null,
        editingSoftwareDetected: editingSoftware,
        metadataNote: editingSoftware
          ? `PDF header references editing tool: ${editingSoftware}.`
          : "No consumer photo-editing software tag detected in PDF header bytes.",
        summary:
          "Pixel-level Error Level Analysis applies to raster images (JPG, PNG, WEBP). PDF files are checked for structure, visual tampering cues, and embedded digital signature dictionaries instead.",
      },
      duplicate,
    };
  }

  const img = await loadImageElement(previewUrl);
  const dhash = computeDhashFromImage(img);
  const duplicate = checkDuplicateInRegistry(sha256, dhash);
  const ela = await computeEla(img);

  const w = img.naturalWidth || 0;
  const h = img.naturalHeight || 0;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = w && h ? gcd(w, h) : 1;
  const aspectRatio = w && h ? `${Math.round(w / d)}:${Math.round(h / d)}` : "Unknown";

  let elaRisk = ela.elaRisk;
  if (editingSoftware && elaRisk === "low") {
    elaRisk = "moderate";
  }

  return {
    forensics: {
      isImage: true,
      width: w,
      height: h,
      aspectRatio,
      sha256,
      dhash,
      elaScore: ela.elaScore,
      elaRisk,
      elaHeatmapUrl: ela.heatmapUrl,
      editingSoftwareDetected: editingSoftware,
      metadataNote: editingSoftware
        ? `File metadata references editing software (${editingSoftware}). This warrants closer visual inspection.`
        : "No consumer image-editing software signature found in file header metadata.",
      summary: ela.summary,
    },
    duplicate,
  };
}
