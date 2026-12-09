"use client";

import React, { useEffect, useState } from "react";
import { DOCUMENT_SPECS, sanitizeAndOptimizeDocument } from "@/src/security/fileSanitizer";
import {
  OCR_SUPPORTED_KEYS,
  extractFieldsFromImage,
  wipeOcrMemory,
} from "@/src/security/ocrExtractor";

/**
 * Client-side Encrypted Document Locker, HTML5 Canvas Auto-Sizer,
 * and volatile-memory Tesseract.js OCR Auto-Extractor.
 */
export default function DocumentLocker({
  documents,
  onUpdateDocument,
  onRemoveDocument,
  onAutoFillFromOcr,
  ocrResetSignal = 0,
}) {
  const [processingKey, setProcessingKey] = useState("");
  const [ocrStatus, setOcrStatus] = useState({ key: "", progress: 0 });
  const [volatileOcrByDoc, setVolatileOcrByDoc] = useState({});
  const [appliedOcrKey, setAppliedOcrKey] = useState("");
  const [uploadError, setUploadError] = useState("");

  // Purge all raw OCR text and volatile extractions immediately on encryption or session wipe
  useEffect(() => {
    setVolatileOcrByDoc((prev) => wipeOcrMemory({ ...prev }));
    setOcrStatus({ key: "", progress: 0 });
    setAppliedOcrKey("");
  }, [ocrResetSignal]);

  async function handleFileSelect(specKey, event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError("");
    setProcessingKey(specKey);
    setAppliedOcrKey("");

    try {
      const optimized = await sanitizeAndOptimizeDocument(file, specKey);
      onUpdateDocument(specKey, optimized);
      setProcessingKey("");

      if (OCR_SUPPORTED_KEYS.includes(specKey) && optimized.mimeType !== "application/pdf") {
        setOcrStatus({ key: specKey, progress: 5 });
        try {
          const ocrResult = await extractFieldsFromImage(
            file,
            specKey,
            (pct) => setOcrStatus({ key: specKey, progress: pct }),
          );
          setVolatileOcrByDoc((prev) => ({
            ...prev,
            [specKey]: ocrResult,
          }));
        } catch {
          // OCR failure should never block encrypted document storage
          setVolatileOcrByDoc((prev) => ({
            ...prev,
            [specKey]: { extractedFields: {}, fieldCount: 0, volatileExcerpt: "" },
          }));
        } finally {
          setOcrStatus({ key: "", progress: 0 });
        }
      }
    } catch (err) {
      setUploadError(err?.message || "Could not sanitize or optimize document.");
      setProcessingKey("");
      setOcrStatus({ key: "", progress: 0 });
    }
  }

  function handleApplyOcr(specKey) {
    const ocrEntry = volatileOcrByDoc[specKey];
    if (!ocrEntry || !ocrEntry.fieldCount || typeof onAutoFillFromOcr !== "function") {
      return;
    }
    onAutoFillFromOcr(ocrEntry.extractedFields);
    setAppliedOcrKey(specKey);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] text-slate-600">
        <span>
          Canvas Auto-Sizer (&lt;50KB Photo, &lt;200KB Docs) + client-side Tesseract.js OCR. Raw OCR text stays in RAM only and clears on Save.
        </span>
        <span className="font-semibold text-blue-700">
          {Object.keys(documents || {}).length}/{DOCUMENT_SPECS.length} Ready
        </span>
      </div>

      {uploadError && (
        <p role="alert" className="text-xs font-semibold text-rose-600">
          {uploadError}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {DOCUMENT_SPECS.map((spec) => {
          const doc = documents?.[spec.key];
          const isResizing = processingKey === spec.key;
          const isRunningOcr = ocrStatus.key === spec.key;
          const ocrEntry = volatileOcrByDoc[spec.key];
          const supportsOcr = OCR_SUPPORTED_KEYS.includes(spec.key);

          return (
            <div
              key={spec.key}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-3 transition hover:border-blue-300"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-800">{spec.label}</p>
                  <p className="text-[10px] text-slate-500">
                    {spec.hint}
                    {supportsOcr ? " · OCR Auto-Extract" : ""}
                  </p>
                </div>
                {doc ? (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      doc.withinSpec
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {doc.badgeLabel}
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    Empty
                  </span>
                )}
              </div>

              {doc && (
                <div className="mt-2.5 flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white p-2">
                  {doc.mimeType === "application/pdf" ? (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-rose-50 text-[10px] font-bold text-rose-700">
                      PDF
                    </div>
                  ) : (
                    <img
                      src={doc.dataUrl}
                      alt={`${spec.label} preview`}
                      className="h-11 w-11 shrink-0 rounded-md border border-slate-200 object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1 text-[10px] text-slate-500">
                    <p className="truncate font-semibold text-slate-700">{doc.fileName}</p>
                    <p>
                      {doc.width > 0 ? `${doc.width}×${doc.height}px · ` : ""}Original{" "}
                      {Math.max(1, Math.round(doc.originalBytes / 1024))}KB →{" "}
                      <strong className="text-emerald-700">{doc.sizeKB}KB</strong>
                    </p>
                  </div>
                </div>
              )}

              {/* OCR Progress or Volatile Extracted Fields */}
              {isRunningOcr && (
                <div className="mt-2 rounded-lg border border-blue-200 bg-blue-50 p-2 text-[10px] font-semibold text-blue-800">
                  Running local OCR in browser… {ocrStatus.progress}%
                </div>
              )}

              {ocrEntry && !isRunningOcr && (
                <div className="mt-2 rounded-lg border border-indigo-200 bg-indigo-50/70 p-2">
                  {ocrEntry.fieldCount > 0 ? (
                    <>
                      <p className="text-[10px] font-bold text-indigo-900">
                        OCR Detected ({ocrEntry.fieldCount} fields in volatile RAM):
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {Object.entries(ocrEntry.extractedFields).map(([k, v]) => (
                          <span
                            key={k}
                            className="rounded bg-white px-1.5 py-0.5 font-mono text-[9px] text-slate-700 ring-1 ring-indigo-200"
                          >
                            {k}: {String(v)}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleApplyOcr(spec.key)}
                        className="mt-2 w-full cursor-pointer rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10px] font-bold text-white transition hover:bg-indigo-700"
                      >
                        {appliedOcrKey === spec.key
                          ? "✓ Vault Fields Auto-Filled"
                          : "Auto-Fill Vault Fields from Document"}
                      </button>
                    </>
                  ) : (
                    <p className="text-[10px] text-slate-600">
                      OCR completed — no clear text fields matched; you can still fill fields manually.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-50">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,application/pdf"
                    disabled={isResizing || isRunningOcr}
                    onChange={(e) => handleFileSelect(spec.key, e)}
                    className="sr-only"
                  />
                  {isResizing
                    ? "Optimizing..."
                    : isRunningOcr
                      ? "Scanning OCR..."
                      : doc
                        ? "Replace Image"
                        : "Upload & Auto-Size"}
                </label>

                {doc && (
                  <button
                    type="button"
                    onClick={() => {
                      setVolatileOcrByDoc((prev) => {
                        const copy = { ...prev };
                        delete copy[spec.key];
                        return copy;
                      });
                      onRemoveDocument(spec.key);
                    }}
                    className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
