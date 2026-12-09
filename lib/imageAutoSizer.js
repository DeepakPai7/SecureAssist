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
      reject(new Error("Could not read image file. Please choose a valid JPG, PNG, or WebP."));
    };
    img.src = objectUrl;
  });
}

function renderCanvasJpeg(img, width, height, quality) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("HTML5 Canvas is unavailable in this browser.");
  }

  // Fill white canvas so transparent PNGs convert cleanly to JPG
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL("image/jpeg", quality);
}

/**
 * Resizes and compresses an uploaded image client-side using HTML5 Canvas
 * to meet Indian government portal upload size limits.
 */
export async function optimizeDocumentImage(file, specKey) {
  if (!file || !file.type?.startsWith("image/")) {
    throw new Error("Please select an image file (JPG, PNG, or WebP).");
  }

  const spec = DOCUMENT_SPECS.find((item) => item.key === specKey);
  if (!spec) {
    throw new Error(`Unknown document specification: ${specKey}`);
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
  let bestDataUrl = renderCanvasJpeg(img, width, height, qualitySteps[0]);
  let bestBytes = estimateDataUrlBytes(bestDataUrl);

  // Iteratively reduce JPEG quality and dimensions until target byte limit is met
  for (let pass = 0; pass < 4; pass += 1) {
    for (const quality of qualitySteps) {
      const candidateUrl = renderCanvasJpeg(img, width, height, quality);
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
    badgeLabel: `Optimized: ${sizeKB}KB JPG`,
  };
}
