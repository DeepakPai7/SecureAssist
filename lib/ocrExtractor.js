export const OCR_SUPPORTED_KEYS = ["panCard", "aadhaarCard", "marks10th", "marks12th"];

function normalizeIsoDate(day, month, year) {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (d < 1 || d > 31 || m < 1 || m > 12 || y < 1900 || y > 2026) return "";
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function cleanNameLine(line) {
  return String(line || "")
    .replace(/[^A-Za-z\s.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isBoilerplateLine(line) {
  const upper = line.toUpperCase();
  const blocked = [
    "GOVERNMENT",
    "INDIA",
    "INCOME TAX",
    "DEPARTMENT",
    "PERMANENT",
    "ACCOUNT",
    "NUMBER",
    "UNIQUE",
    "IDENTIFICATION",
    "AUTHORITY",
    "AADHAAR",
    "SIGNATURE",
    "FATHER",
    "DATE OF BIRTH",
    "DOB",
    "FEMALE",
    "MALE",
    "BOARD",
    "CERTIFICATE",
    "SECONDARY",
    "MARKS",
    "STATEMENT",
  ];
  return blocked.some((word) => upper.includes(word));
}

/**
 * Pure parser for Indian PAN, Aadhaar, and 10th/12th Marks Card OCR text.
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

    const nameLabelIdx = lines.findIndex((l) => /^NAME\b/i.test(l));
    if (nameLabelIdx !== -1 && lines[nameLabelIdx + 1]) {
      const candidate = cleanNameLine(lines[nameLabelIdx + 1]);
      if (candidate.length >= 3) extracted.fullName = candidate;
    }

    if (!extracted.fullName) {
      const candidateLine = lines.find((l) => {
        const cleaned = cleanNameLine(l);
        return (
          cleaned.length >= 4 &&
          cleaned.split(" ").length >= 2 &&
          !isBoilerplateLine(cleaned)
        );
      });
      if (candidateLine) extracted.fullName = cleanNameLine(candidateLine);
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

    const candidateLine = lines.find((l) => {
      const cleaned = cleanNameLine(l);
      return (
        cleaned.length >= 4 &&
        cleaned.split(" ").length >= 2 &&
        !isBoilerplateLine(cleaned)
      );
    });
    if (candidateLine) extracted.fullName = cleanNameLine(candidateLine);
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

    const nameMatch = text.match(/(?:CANDIDATE\s*NAME|STUDENT\s*NAME|NAME)[:\s]+([A-Za-z\s.]{3,40})/i);
    if (nameMatch) {
      const cleaned = cleanNameLine(nameMatch[1]);
      if (cleaned.length >= 3) extracted.fullName = cleaned;
    }
  }

  return {
    extractedFields: extracted,
    fieldCount: Object.keys(extracted).length,
    volatileExcerpt: lines.slice(0, 4).join(" | "),
  };
}

/**
 * Runs 100% client-side OCR via Tesseract.js inside the browser.
 */
export async function extractDocumentFields(imageSource, docKey, onProgress) {
  if (!OCR_SUPPORTED_KEYS.includes(docKey)) {
    return { extractedFields: {}, fieldCount: 0, volatileExcerpt: "" };
  }

  const mod = await import("tesseract.js");
  const Tesseract = mod.default || mod;

  const result = await Tesseract.recognize(imageSource, "eng", {
    logger: (msg) => {
      if (msg?.status === "recognizing text" && typeof onProgress === "function") {
        onProgress(Math.round((msg.progress || 0) * 100));
      }
    },
  });

  const rawText = result?.data?.text || "";
  return parseOcrTextForDocument(rawText, docKey);
}
