export const OCR_SUPPORTED_KEYS = ["panCard", "aadhaarCard", "marks10th", "marks12th"];

const NOISE_HEADER_KEYWORDS = [
  "GOVERNMENT OF INDIA",
  "GOVERNMENT",
  "INDIA",
  "INCOME TAX DEPARTMENT",
  "INCOME TAX",
  "UNIQUE IDENTIFICATION",
  "PERMANENT ACCOUNT NUMBER",
  "AADHAAR",
  "DATE OF BIRTH",
  "YEAR OF BIRTH",
  "DOB",
  "D.O.B",
  "YOB",
  "FATHER",
  "MOTHER",
  "FEMALE",
  "MALE",
  "TRANSGENDER",
  "AUTHORITY",
  "SIGNATURE",
  "BOARD",
  "CERTIFICATE",
  "SECONDARY",
  "MARKS",
  "STATEMENT",
  "ROLL NO",
  "ENROLMENT",
  "HELP@",
  "WWW.",
];

function normalizeIsoDate(day, month, year) {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (d < 1 || d > 31 || m < 1 || m > 12 || y < 1900 || y > 2026) return "";
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function stripTitles(name) {
  return String(name || "")
    .replace(/^(?:Mr\.?|Mrs\.?|Ms\.?|Miss|Shri|Sri|Smt\.?|Kumari|Dr\.?)\s+/i, "")
    .trim();
}

function cleanNameCandidate(raw) {
  const cleaned = stripTitles(
    String(raw || "")
      .replace(/[^A-Za-z\s.]/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
  if (!/^[A-Za-z\s.]{3,40}$/.test(cleaned)) return "";
  const alphaCount = (cleaned.match(/[A-Za-z]/g) || []).length;
  return alphaCount >= 3 ? cleaned : "";
}

/**
 * Rejects garbled regional-language OCR lines (>30% non-alphabetic symbols)
 * and common government document boilerplate headers.
 */
function isNoiseOrHeaderLine(line) {
  const trimmed = String(line || "").trim();
  if (!trimmed) return true;

  const nonSpace = trimmed.replace(/\s+/g, "");
  const alphaCount = (nonSpace.match(/[A-Za-z]/g) || []).length;
  const nonAlphaRatio = nonSpace.length > 0 ? (nonSpace.length - alphaCount) / nonSpace.length : 1;

  if (alphaCount < 3 || nonAlphaRatio > 0.3) {
    return true;
  }

  const upper = trimmed.toUpperCase();
  return NOISE_HEADER_KEYWORDS.some((kw) => upper.includes(kw));
}

/**
 * Anchor-based layout parser for Indian PAN, Aadhaar, and 10th/12th Marks Card OCR text.
 * Extracted fields are returned in volatile memory for user confirmation before AES-256 encryption.
 */
export function parseOcrTextForDocument(rawText, docKey) {
  const text = String(rawText || "");
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const extracted = {};

  // Common Date of Birth (DD/MM/YYYY or DD-MM-YYYY)
  const dobMatch = text.match(
    /(?:DOB|D\.O\.B|Date\s*of\s*Birth)?[:\s]*\b(\d{2})[\/\-](\d{2})[\/\-](\d{4})\b/i,
  );
  if (dobMatch) {
    const iso = normalizeIsoDate(dobMatch[1], dobMatch[2], dobMatch[3]);
    if (iso) extracted.dob = iso;
  }

  if (docKey === "panCard") {
    const panMatch = text.toUpperCase().match(/\b([A-Z]{5}\d{4}[A-Z])\b/);
    if (panMatch) extracted.pan = panMatch[1];

    const panLineIdx = lines.findIndex((l) => /\b[A-Z]{5}\d{4}[A-Z]\b/.test(l.toUpperCase()));
    const upperBound = panLineIdx !== -1 ? panLineIdx : lines.length;

    const nameLabelIdx = lines.findIndex(
      (l, idx) => idx < upperBound && /^(?:NAME|APPLICANT\s*NAME)\b/i.test(l),
    );
    const taxAnchorIdx = lines.findIndex(
      (l, idx) => idx < upperBound && /INCOME\s*TAX\s*DEPARTMENT/i.test(l),
    );

    const startSearchIdx =
      nameLabelIdx !== -1
        ? nameLabelIdx + 1
        : taxAnchorIdx !== -1
          ? taxAnchorIdx + 1
          : 0;

    // Pick the first clean alphabetic line above the PAN number; ignore the next line (Father's Name)
    for (let i = startSearchIdx; i < upperBound; i += 1) {
      if (isNoiseOrHeaderLine(lines[i])) continue;
      const candidate = cleanNameCandidate(lines[i]);
      if (candidate) {
        extracted.fullName = candidate;
        break;
      }
    }

    if (!extracted.fullName && startSearchIdx > 0) {
      for (let i = 0; i < upperBound; i += 1) {
        if (isNoiseOrHeaderLine(lines[i])) continue;
        const candidate = cleanNameCandidate(lines[i]);
        if (candidate) {
          extracted.fullName = candidate;
          break;
        }
      }
    }
  }

  if (docKey === "aadhaarCard") {
    const aadhaarMatch = text.match(/\b(\d{4}\s?\d{4}\s?\d{4})\b/);
    if (aadhaarMatch) {
      extracted.aadhaar = aadhaarMatch[1].replace(/\s+/g, "");
    }

    const genderMatch = text.match(/\b(FEMALE|MALE|TRANSGENDER)\b/i);
    if (genderMatch) {
      const g = genderMatch[1].toUpperCase();
      extracted.gender = g === "FEMALE" ? "Female" : g === "MALE" ? "Male" : "Other";
    }

    // Locate DOB / YOB / Gender anchor and inspect 1 to 2 lines directly above it
    const dobAnchorIdx = lines.findIndex((l) =>
      /(?:DOB|D\.O\.B|Date\s*of\s*Birth|Year\s*of\s*Birth|YOB|\b\d{2}[\/\-]\d{2}[\/\-]\d{4}\b)/i.test(
        l,
      ),
    );
    const genderAnchorIdx = lines.findIndex((l) =>
      /\b(FEMALE|MALE|TRANSGENDER)\b/i.test(l),
    );
    const anchorIdx = dobAnchorIdx !== -1 ? dobAnchorIdx : genderAnchorIdx;

    if (anchorIdx > 0) {
      for (let offset = 1; offset <= 2; offset += 1) {
        const idx = anchorIdx - offset;
        if (idx < 0) break;
        if (isNoiseOrHeaderLine(lines[idx])) continue;
        const candidate = cleanNameCandidate(lines[idx]);
        if (candidate) {
          extracted.fullName = candidate;
          break;
        }
      }
    }

    if (!extracted.fullName) {
      const fallbackLine = lines.find((l) => {
        if (isNoiseOrHeaderLine(l)) return false;
        const candidate = cleanNameCandidate(l);
        return candidate && candidate.split(" ").length >= 2;
      });
      if (fallbackLine) extracted.fullName = cleanNameCandidate(fallbackLine);
    }
  }

  if (docKey === "marks10th" || docKey === "marks12th") {
    const is10th = docKey === "marks10th";
    const boardMatch = text.match(
      /\b(CBSE|ICSE|ISC|KSEEB|SSLC|PUC|NIOS|STATE\s*BOARD|MAHARASHTRA\s*STATE\s*BOARD|KARNATAKA)\b/i,
    );
    if (boardMatch) {
      extracted[is10th ? "board10th" : "board12th"] = boardMatch[1].toUpperCase();
    }

    const pctMatch =
      text.match(/(?:PERCENTAGE|AGGREGATE|TOTAL\s*%)[:\s]*(\d{2}(?:\.\d{1,2})?)\s*%?/i) ||
      text.match(/\b(\d{2}(?:\.\d{1,2})?)\s*%/);
    if (pctMatch) {
      extracted[is10th ? "percent10th" : "percent12th"] = pctMatch[1];
    } else {
      const cgpaMatch = text.match(/CGPA[:\s]*(\d(?:\.\d{1,2})?)/i);
      if (cgpaMatch) {
        const approxPct = (Number(cgpaMatch[1]) * 9.5).toFixed(1);
        extracted[is10th ? "percent10th" : "percent12th"] = approxPct;
      }
    }

    const yearMatch = text.match(/\b(199\d|20[0-2]\d)\b/);
    if (yearMatch) {
      extracted[is10th ? "year10th" : "year12th"] = yearMatch[1];
    }

    const labelMatch = text.match(
      /(?:Name\s+of\s+(?:the\s+)?Candidate|Candidate(?:'s)?\s+Name|Student(?:'s)?\s+Name|Name)\s*[:\-]\s*([^\r\n]+)/i,
    );
    if (labelMatch) {
      const candidate = cleanNameCandidate(labelMatch[1]);
      if (candidate) extracted.fullName = candidate;
    }

    if (!extracted.fullName) {
      const labelLineIdx = lines.findIndex((l) =>
        /(?:Name\s+of\s+(?:the\s+)?Candidate|Candidate(?:'s)?\s+Name|Student(?:'s)?\s+Name|Name)\s*[:\-]?$/i.test(
          l,
        ),
      );
      if (labelLineIdx !== -1 && lines[labelLineIdx + 1]) {
        const candidate = cleanNameCandidate(lines[labelLineIdx + 1]);
        if (candidate) extracted.fullName = candidate;
      }
    }
  }

  const parsedResult = {
    extractedFields: extracted,
    fieldCount: Object.keys(extracted).length,
    volatileExcerpt: "",
  };

  // Clear intermediate line buffers
  lines.length = 0;

  return parsedResult;
}

/**
 * Overwrites and nulls out volatile OCR fields in memory once applied or encrypted.
 */
export function wipeOcrMemory(ocrMap) {
  if (!ocrMap || typeof ocrMap !== "object") return {};
  for (const key of Object.keys(ocrMap)) {
    const entry = ocrMap[key];
    if (entry && entry.extractedFields) {
      for (const fieldKey of Object.keys(entry.extractedFields)) {
        entry.extractedFields[fieldKey] = "";
        delete entry.extractedFields[fieldKey];
      }
    }
    if (entry) {
      entry.volatileExcerpt = "";
      entry.fieldCount = 0;
    }
    delete ocrMap[key];
  }
  return {};
}

function loadImageElement(source) {
  return new Promise((resolve, reject) => {
    const isBlob = typeof Blob !== "undefined" && source instanceof Blob;
    const srcUrl = isBlob ? URL.createObjectURL(source) : String(source || "");
    const img = new Image();
    img.onload = () => {
      if (isBlob) URL.revokeObjectURL(srcUrl);
      resolve(img);
    };
    img.onerror = () => {
      if (isBlob) URL.revokeObjectURL(srcUrl);
      reject(new Error("Could not load image for OCR preprocessing."));
    };
    img.src = srcUrl;
  });
}

/**
 * Draws the original uploaded image onto an offscreen canvas at natural resolution
 * (upscaling slightly if width < 1000px) and applies high-contrast grayscale
 * luminance thresholding so Tesseract reads sharp text.
 */
async function preprocessImageForOcr(imageSource) {
  const img = await loadImageElement(imageSource);
  const natW = img.naturalWidth || 1000;
  const natH = img.naturalHeight || 700;
  const scale = natW < 1000 ? Math.min(2, 1000 / natW) : 1;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(natW * scale));
  canvas.height = Math.max(1, Math.round(natH * scale));

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("HTML5 Canvas is unavailable for OCR preprocessing.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // High-contrast grayscale with luminance thresholding
  for (let i = 0; i < data.length; i += 4) {
    const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const contrasted = lum < 138 ? Math.max(0, Math.round(lum * 0.45)) : 255;
    data[i] = contrasted;
    data[i + 1] = contrasted;
    data[i + 2] = contrasted;
  }

  ctx.putImageData(imageData, 0, 0);
  return { canvas, ctx };
}

/**
 * Memory-safe 100% client-side OCR via Tesseract.js Web Worker on a high-res
 * preprocessed canvas. Explicitly terminates the worker inside `finally`,
 * wipes the canvas, and nulls raw OCR strings.
 */
export async function extractFieldsFromImage(imageSource, docKey, onProgress) {
  if (!OCR_SUPPORTED_KEYS.includes(docKey)) {
    return { extractedFields: {}, fieldCount: 0, volatileExcerpt: "" };
  }

  const { createWorker } = await import("tesseract.js");
  let worker = null;
  let rawText = "";
  let preprocessed = null;

  try {
    preprocessed = await preprocessImageForOcr(imageSource);

    worker = await createWorker("eng", 1, {
      logger: (msg) => {
        if (msg?.status === "recognizing text" && typeof onProgress === "function") {
          onProgress(Math.round((msg.progress || 0) * 100));
        }
      },
    });

    const result = await worker.recognize(preprocessed.canvas);
    rawText = result?.data?.text || "";
    if (result?.data) {
      result.data.text = "";
    }

    return parseOcrTextForDocument(rawText, docKey);
  } finally {
    if (rawText) {
      rawText = "\0".repeat(rawText.length);
      rawText = "";
    }
    if (preprocessed?.canvas && preprocessed?.ctx) {
      preprocessed.ctx.clearRect(
        0,
        0,
        preprocessed.canvas.width,
        preprocessed.canvas.height,
      );
      preprocessed.canvas.width = 0;
      preprocessed.canvas.height = 0;
      preprocessed = null;
    }
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Ignore termination errors if worker already closed
      }
      worker = null;
    }
  }
}

export const extractDocumentFields = extractFieldsFromImage;
