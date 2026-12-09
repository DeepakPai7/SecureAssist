"use client";

import React, { useState } from "react";
import { verifyReceiptIntegrity } from "@/src/security/polygonLedger";

/**
 * Standalone "Verify Receipt Integrity" modal allowing anyone to input a
 * Receipt Hash, Receipt JSON, or (encryptedPayload + mockApiSetuToken + submissionNonce)
 * to recompute the salted SHA-256 fingerprint and verify against the simulated Polygon ledger.
 */
export default function ReceiptVerifierModal({
  open,
  onClose,
  ledgerRecords = [],
}) {
  const [activeTab, setActiveTab] = useState("hash");
  const [hashInput, setHashInput] = useState("");
  const [receiptJsonInput, setReceiptJsonInput] = useState("");
  const [encryptedPayloadInput, setEncryptedPayloadInput] = useState("");
  const [apiSetuTokenInput, setApiSetuTokenInput] = useState("");
  const [submissionNonceInput, setSubmissionNonceInput] = useState("");
  const [verificationResult, setVerificationResult] = useState(null);

  if (!open) return null;

  function handleVerify(e) {
    e.preventDefault();
    const result = verifyReceiptIntegrity({
      receiptHashInput: hashInput,
      receiptJsonInput: activeTab === "json" ? receiptJsonInput : "",
      encryptedPayloadInput: activeTab === "recompute" ? encryptedPayloadInput : "",
      apiSetuTokenInput: activeTab === "recompute" ? apiSetuTokenInput : "",
      submissionNonceInput: activeTab === "recompute" ? submissionNonceInput : "",
      ledgerRecords,
    });
    setVerificationResult(result);
  }

  function handleClear() {
    setHashInput("");
    setReceiptJsonInput("");
    setEncryptedPayloadInput("");
    setApiSetuTokenInput("");
    setSubmissionNonceInput("");
    setVerificationResult(null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verify-receipt-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 px-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
              Zero-Knowledge Polygon Audit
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

        {/* Mode Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50/60 px-6 pt-2 text-xs font-semibold">
          {[
            { id: "hash", label: "Receipt / Tx Hash" },
            { id: "json", label: "Receipt JSON" },
            { id: "recompute", label: "Recompute Salted SHA-256" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setVerificationResult(null);
              }}
              className={`cursor-pointer border-b-2 px-3 py-2 transition ${
                activeTab === tab.id
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleVerify} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="verify_hash_input"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
            >
              Polygon Receipt Hash or Mock Tx ID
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

          {activeTab === "json" && (
            <div>
              <label
                htmlFor="verify_json_input"
                className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
              >
                Receipt JSON (with receiptHash / encryptedPayload / mockApiSetuToken / submissionNonce)
              </label>
              <textarea
                id="verify_json_input"
                rows={4}
                value={receiptJsonInput}
                onChange={(e) => setReceiptJsonInput(e.target.value)}
                placeholder='{"receiptHash":"0x...","mockApiSetuToken":"APIS-...","submissionNonce":"..."}'
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
              />
            </div>
          )}

          {activeTab === "recompute" && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div>
                <label
                  htmlFor="verify_enc_payload"
                  className="mb-1 block text-[11px] font-bold text-slate-600"
                >
                  Encrypted Payload Envelope
                </label>
                <textarea
                  id="verify_enc_payload"
                  rows={2}
                  value={encryptedPayloadInput}
                  onChange={(e) => setEncryptedPayloadInput(e.target.value)}
                  placeholder='{"version":2,"salt":...}'
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="verify_api_token"
                    className="mb-1 block text-[11px] font-bold text-slate-600"
                  >
                    Mock API Setu Token
                  </label>
                  <input
                    id="verify_api_token"
                    type="text"
                    value={apiSetuTokenInput}
                    onChange={(e) => setApiSetuTokenInput(e.target.value)}
                    placeholder="APIS-..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="verify_nonce"
                    className="mb-1 block text-[11px] font-bold text-slate-600"
                  >
                    256-bit Submission Nonce
                  </label>
                  <input
                    id="verify_nonce"
                    type="text"
                    value={submissionNonceInput}
                    onChange={(e) => setSubmissionNonceInput(e.target.value)}
                    placeholder="64-char hex nonce"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-[11px] text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>
          )}

          {ledgerRecords.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-bold text-slate-600">
                Recent Zero-PII Ledger Anchors ({ledgerRecords.length}):
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ledgerRecords.slice(0, 3).map((rec) => {
                  const displayHash = rec.receiptHash || rec.mockTxId || rec.transactionHash || "";
                  return (
                    <button
                      key={`${displayHash}-${rec.timestamp}`}
                      type="button"
                      onClick={() => setHashInput(displayHash)}
                      className="cursor-pointer rounded-lg border border-blue-200 bg-white px-2.5 py-1 font-mono text-[10px] font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      {rec.schemeId || rec.serviceTitle || "Proof"} ({displayHash.slice(0, 10)}…)
                    </button>
                  );
                })}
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
              <p className="mt-1 break-all leading-relaxed">{verificationResult.detail}</p>
              {verificationResult.record && (
                <div className="mt-2 space-y-0.5 border-t border-emerald-200 pt-2 font-mono text-[10px]">
                  <p>Scheme ID: {verificationResult.record.schemeId || "N/A"}</p>
                  <p>
                    Mock Tx ID:{" "}
                    {verificationResult.record.mockTxId ||
                      verificationResult.record.transactionHash ||
                      "N/A"}
                  </p>
                  <p>Timestamp: {verificationResult.record.timestamp}</p>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClear}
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
