export const DOCUMENT_SPECS = [
  {
    key: "passportPhoto",
    label: "Passport Photo",
    maxBytes: 50 * 1024,
    maxKB: 50,
    maxWidth: 420,
    maxHeight: 500,
    hint: "Auto-compressed under 50KB JPG",
  },
  {
    key: "aadhaarCard",
    label: "Aadhaar Card",
    maxBytes: 200 * 1024,
    maxKB: 200,
    maxWidth: 1200,
    maxHeight: 1200,
    hint: "Auto-compressed under 200KB JPG",
  },
  {
    key: "panCard",
    label: "PAN Card",
    maxBytes: 200 * 1024,
    maxKB: 200,
    maxWidth: 1200,
    maxHeight: 1200,
    hint: "Auto-compressed under 200KB JPG",
  },
  {
    key: "marks10th",
    label: "10th Marks Card",
    maxBytes: 200 * 1024,
    maxKB: 200,
    maxWidth: 1400,
    maxHeight: 1400,
    hint: "Auto-compressed under 200KB JPG",
  },
  {
    key: "marks12th",
    label: "12th Marks Card",
    maxBytes: 200 * 1024,
    maxKB: 200,
    maxWidth: 1400,
    maxHeight: 1400,
    hint: "Auto-compressed under 200KB JPG",
  },
  {
    key: "incomeCasteCert",
    label: "Income / Caste Certificate",
    maxBytes: 200 * 1024,
    maxKB: 200,
    maxWidth: 1400,
    maxHeight: 1400,
    hint: "Auto-compressed under 200KB JPG",
  },
];

/**
 * Inspects the raw magic bytes of an uploaded File to prevent
 * disguised executables, HTML/SVG scripts, or spoofed MIME types.
 */
export async function inspectFileMagicBytes(file) {
  if (!file || typeof file.slice !== "function") {
    throw new Error("Invalid file object.");
  }

  const headerBuffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // PDF: 25 50 44 46 (%PDF)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  ) {
    return "application/pdf";
  }

  throw new Error(
    "Security Alert: File rejected. Magic-byte inspection only permits genuine JPEG, PNG, or PDF files.",
  );
}

function estimateDataUrlBytes(dataUrl) {
  const base64 = String(dataUrl || "").split(",")[1] || "";
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode image. File may be corrupted or disguised."));
    };
    img.src = objectUrl;
  });
}

function renderCleanCanvasJpeg(img, width, height, quality) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("HTML5 Canvas is unavailable in this browser.");
  }

  // Redrawing onto a fresh canvas strips all EXIF GPS tags and embedded script payloads
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/jpeg", quality);
}

async function sanitizePdfFile(file, spec) {
  const buffer = await file.arrayBuffer();
  const rawText = new TextDecoder("latin1").decode(buffer);

  // Reject PDFs containing active JS/launch actions or embedded script tags
  if (/(\/JavaScript\b|\/JS\b|\/Launch\b|<script\b)/i.test(rawText)) {
    throw new Error(
      "Security Alert: PDF contains active script/launch actions and was rejected.",
    );
  }

  if (buffer.byteLength > spec.maxBytes) {
    throw new Error(
      `PDF exceeds the ${spec.maxKB}KB limit for ${spec.label}. Please upload a smaller PDF or image.`,
    );
  }

  const base64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read PDF file."));
    reader.readAsDataURL(file);
  });

  const sizeKB = Math.max(1, Math.round(buffer.byteLength / 1024));
  return {
    key: spec.key,
    label: spec.label,
    fileName: file.name,
    originalBytes: file.size,
    dataUrl: base64,
    mimeType: "application/pdf",
    byteSize: buffer.byteLength,
    sizeKB,
    width: 0,
    height: 0,
    withinSpec: buffer.byteLength <= spec.maxBytes,
    sanitized: true,
    badgeLabel: `Sanitized: ${sizeKB}KB PDF`,
  };
}

/**
 * Validates file magic bytes, strips EXIF/GPS metadata & XSS payloads via
 * offscreen HTML5 Canvas redraw, and compresses to portal size limits.
 */
export async function sanitizeAndOptimizeDocument(file, specKey) {
  const spec = DOCUMENT_SPECS.find((item) => item.key === specKey);
  if (!spec) {
    throw new Error(`Unknown document specification: ${specKey}`);
  }

  const detectedMime = await inspectFileMagicBytes(file);

  if (detectedMime === "application/pdf") {
    return sanitizePdfFile(file, spec);
  }

  const img = await loadImageFromFile(file);

  const ratio = Math.min(
    1,
    spec.maxWidth / (img.naturalWidth || spec.maxWidth),
    spec.maxHeight / (img.naturalHeight || spec.maxHeight),
  );

  let width = Math.max(1, Math.round((img.naturalWidth || spec.maxWidth) * ratio));
  let height = Math.max(1, Math.round((img.naturalHeight || spec.maxHeight) * ratio));

  const qualitySteps = [0.86, 0.76, 0.66, 0.56, 0.46, 0.36];
  let bestDataUrl = renderCleanCanvasJpeg(img, width, height, qualitySteps[0]);
  let bestBytes = estimateDataUrlBytes(bestDataUrl);

  for (let pass = 0; pass < 4; pass += 1) {
    for (const quality of qualitySteps) {
      const candidateUrl = renderCleanCanvasJpeg(img, width, height, quality);
      const candidateBytes = estimateDataUrlBytes(candidateUrl);

      if (candidateBytes < bestBytes) {
        bestDataUrl = candidateUrl;
        bestBytes = candidateBytes;
      }

      if (candidateBytes <= spec.maxBytes) {
        bestDataUrl = candidateUrl;
        bestBytes = candidateBytes;
        break;
      }
    }

    if (bestBytes <= spec.maxBytes) break;
    width = Math.max(120, Math.round(width * 0.78));
    height = Math.max(120, Math.round(height * 0.78));
  }

  const sizeKB = Math.max(1, Math.round(bestBytes / 1024));

  return {
    key: spec.key,
    label: spec.label,
    fileName: file.name,
    originalBytes: file.size,
    dataUrl: bestDataUrl,
    mimeType: "image/jpeg",
    byteSize: bestBytes,
    sizeKB,
    width,
    height,
    withinSpec: bestBytes <= spec.maxBytes,
    sanitized: true,
    badgeLabel: `Sanitized: ${sizeKB}KB JPG`,
  };
}
