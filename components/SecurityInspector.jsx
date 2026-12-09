"use client";

import React, { useState } from "react";

/**
 * Collapsible Live 3-Layer Security Inspector showing AES-256 ciphertext,
 * Mock API Setu response, and Polygon receipt hash side-by-side.
 */
export default function SecurityInspector({ encryptedCiphertext, apiSetuResult, polygonReceipt }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-labelledby="security-inspector-heading"
      className="border-t border-blue-100 bg-slate-900 px-6 py-5 text-slate-100 sm:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            Zero-Trust Verification Audit
          </p>
          <h2 id="security-inspector-heading" className="text-base font-bold text-white">
            Live 3-Layer Security Inspector
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="cursor-pointer rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-sky-200 transition hover:bg-slate-700"
        >
          {expanded ? "Hide 3-Layer Inspector ▲" : "Inspect All 3 Security Layers ▼"}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Layer 1: AES-256 Ciphertext */}
          <div className="flex flex-col rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-300">1. AES-256 Ciphertext</span>
              <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-200">
                CryptoJS
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Stored in localStorage ({encryptedCiphertext ? `${encryptedCiphertext.length} chars` : "0 chars"}). Plaintext never persisted.
            </p>
            <pre className="mt-2.5 max-h-40 overflow-auto break-all whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-900 p-2.5 font-mono text-[10px] text-emerald-300">
              {encryptedCiphertext
                ? `${encryptedCiphertext.slice(0, 260)}${encryptedCiphertext.length > 260 ? "… [truncated]" : ""}`
                : "No ciphertext loaded."}
            </pre>
          </div>

          {/* Layer 2: Mock API Setu Response */}
          <div className="flex flex-col rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-300">2. Mock API Setu Response</span>
              <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                DigiLocker
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Instant verification check across Aadhaar, PAN, and Academic NAD.
            </p>
            <pre className="mt-2.5 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-900 p-2.5 font-mono text-[10px] text-sky-200">
              {apiSetuResult
                ? JSON.stringify(apiSetuResult.rawResponse, null, 2)
                : "Click '⚡ SecureAssist Autofill' to run API Setu check."}
            </pre>
          </div>

          {/* Layer 3: Polygon Receipt Hash */}
          <div className="flex flex-col rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-300">3. Polygon Receipt Hash</span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                Ethers.js
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Immutable SHA-256 submission proof anchored to simulated Polygon Testnet.
            </p>
            <pre className="mt-2.5 max-h-40 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-900 p-2.5 font-mono text-[10px] text-amber-200">
              {polygonReceipt
                ? JSON.stringify(
                    {
                      network: polygonReceipt.network,
                      transactionHash: polygonReceipt.transactionHash,
                      formDataHash: polygonReceipt.formDataHash,
                      blockNumber: polygonReceipt.blockNumber,
                      contractAddress: polygonReceipt.contractAddress,
                      submittedAt: polygonReceipt.submittedAt || polygonReceipt.timestamp,
                    },
                    null,
                    2,
                  )
                : "Pending autofill or submission receipt."}
            </pre>
          </div>
        </div>
      )}
    </section>
  );
}
