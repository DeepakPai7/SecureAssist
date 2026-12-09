"use client";

import React, { useState } from "react";
import CryptoJS from "crypto-js";

function computeSha256Hex(raw) {
  return `0x${CryptoJS.SHA256(raw).toString(CryptoJS.enc.Hex)}`;
}

/**
 * Modal allowing anyone to verify a Receipt Hash / Transaction Hash against
 * the simulated Polygon ledger or recompute a payload's SHA-256 fingerprint.
 */
export default function VerifyReceiptModal({ open, onClose, ledgerRecords = [] }) {
  const [hashInput, setHashInput] = useState("");
  const [payloadInput, setPayloadInput] = useState("");
  const [verificationResult, setVerificationResult] = useState(null);

  if (!open) return null;

  function handleVerify(e) {
    e.preventDefault();
    const trimmedHash = hashInput.trim();
    const trimmedPayload = payloadInput.trim();

    if (!trimmedHash && !trimmedPayload) {
      setVerificationResult({
        valid: false,
        title: "Missing Input",
        detail: "Paste a Transaction Hash / SHA-256 Hash or enter a submission payload.",
      });
      return;
    }

    const normalizedHash = trimmedHash.toLowerCase();
    const recomputedHash = trimmedPayload ? computeSha256Hex(trimmedPayload) : "";

    const matchedRecord = ledgerRecords.find((item) => {
      const txMatch =
        normalizedHash &&
        String(item.transactionHash || "").toLowerCase() === normalizedHash;
      const dataMatch =
        normalizedHash &&
        String(item.formDataHash || "").toLowerCase() === normalizedHash;
      const payloadMatch =
        recomputedHash &&
        String(item.formDataHash || "").toLowerCase() === recomputedHash.toLowerCase();
      return txMatch || dataMatch || payloadMatch;
    });

    if (trimmedPayload && trimmedHash) {
      const matchesEnteredHash =
        recomputedHash.toLowerCase() === normalizedHash ||
        (matchedRecord &&
          String(matchedRecord.formDataHash || "").toLowerCase() ===
            recomputedHash.toLowerCase());

      if (matchesEnteredHash) {
        setVerificationResult({
          valid: true,
          title: "✅ Payload & Ledger Fingerprint Verified",
          detail: `Recomputed SHA-256 (${recomputedHash}) matches immutable proof${
            matchedRecord ? ` on Block #${matchedRecord.blockNumber}` : ""
          }. Submission was never tampered with.`,
          record: matchedRecord || null,
          recomputedHash,
        });
      } else {
        setVerificationResult({
          valid: false,
          title: "❌ Tamper Alert: Fingerprint Mismatch",
          detail: `Recomputed SHA-256 (${recomputedHash}) does NOT match the expected hash (${trimmedHash}).`,
          recomputedHash,
        });
      }
      return;
    }

    if (matchedRecord) {
      setVerificationResult({
        valid: true,
        title: "✅ Verified on Simulated Polygon Ledger",
        detail: `Immutable proof confirmed for ${matchedRecord.serviceTitle || "Government Submission"} on Block #${matchedRecord.blockNumber}.`,
        record: matchedRecord,
        recomputedHash,
      });
      return;
    }

    if (recomputedHash) {
      setVerificationResult({
        valid: false,
        title: "❌ Not Found on Polygon Ledger",
        detail: `Recomputed SHA-256 is ${recomputedHash}, which was not found in the local simulated Polygon ledger.`,
        recomputedHash,
      });
      return;
    }

    setVerificationResult({
      valid: false,
      title: "❌ Receipt Hash Not Found",
      detail:
        "This Transaction Hash or SHA-256 fingerprint does not match any recorded submission on the simulated Polygon ledger.",
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-receipt-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 px-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
              Cryptographic Audit Tool
            </p>
            <h2 id="verify-receipt-title" className="text-lg font-bold text-slate-900">
              Verify Receipt Integrity
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setVerificationResult(null);
              onClose();
            }}
            className="cursor-pointer rounded-xl px-2.5 py-1 text-sm font-bold text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            aria-label="Close verifier"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleVerify} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="verify_hash_input"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
            >
              Transaction Hash or SHA-256 Proof Hash
            </label>
            <input
              id="verify_hash_input"
              type="text"
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              placeholder="0x..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="verify_payload_input"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
            >
              Optional: Raw Submission JSON Payload (to recompute SHA-256)
            </label>
            <textarea
              id="verify_payload_input"
              rows={3}
              value={payloadInput}
              onChange={(e) => setPayloadInput(e.target.value)}
              placeholder='{"service":"ncs","name":"...",...}'
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
            />
          </div>

          {ledgerRecords.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-bold text-slate-600">
                Recent Ledger Anchors ({ledgerRecords.length}):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ledgerRecords.slice(0, 3).map((rec) => (
                  <button
                    key={rec.transactionHash}
                    type="button"
                    onClick={() => setHashInput(rec.transactionHash)}
                    className="cursor-pointer rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-mono text-[10px] font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    {rec.serviceTitle || "Proof"} ({rec.transactionHash.slice(0, 10)}…)
                  </button>
                ))}
              </div>
            </div>
          )}

          {verificationResult && (
            <div
              role="status"
              className={`rounded-2xl border p-4 text-xs ${
                verificationResult.valid
                  ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                  : "border-rose-300 bg-rose-50 text-rose-950"
              }`}
            >
              <p className="text-sm font-bold">{verificationResult.title}</p>
              <p className="mt-1 leading-relaxed">{verificationResult.detail}</p>
              {verificationResult.record && (
                <div className="mt-2 space-y-0.5 border-t border-emerald-200 pt-2 font-mono text-[10px]">
                  <p>API Setu ID: {verificationResult.record.apiSetuRequestId || "N/A"}</p>
                  <p>Masked Citizen: {verificationResult.record.maskedCitizen || "Verified"}</p>
                  <p>Timestamp: {verificationResult.record.timestamp}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setHashInput("");
                setPayloadInput("");
                setVerificationResult(null);
              }}
              className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Clear
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
            >
              Verify Against Ledger
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
