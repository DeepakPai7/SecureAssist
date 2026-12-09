"use client";

import React, { useMemo, useState } from "react";
import {
  exportEncryptedVaultEnvelope,
  getVaultStorageUsage,
  importEncryptedVaultEnvelope,
  inspectCipherEnvelope,
} from "@/src/security/cryptoVault";

function formatCountdown(totalSeconds) {
  const mins = Math.floor(Math.max(0, totalSeconds) / 60);
  const secs = Math.max(0, totalSeconds) % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Collapsible Live 3-Layer Security Inspector drawer displaying:
 * 1. PBKDF2-HMAC-SHA256 / AES-256-CBC / Encrypt-then-MAC envelope
 * 2. Mock API Setu verification status
 * 3. Zero-Knowledge Salted Polygon SHA-256 receipt hash
 */
export default function SecurityAuditDrawer({
  encryptedCiphertext,
  apiSetuResult,
  polygonReceipt,
  isVaultUnlocked = false,
  autoLockSeconds = 180,
  onImportVaultBackup,
}) {
  const [expanded, setExpanded] = useState(false);
  const [pendingFileName, setPendingFileName] = useState("");
  const [pendingFileText, setPendingFileText] = useState("");
  const [importPassphrase, setImportPassphrase] = useState("");
  const [backupFeedback, setBackupFeedback] = useState(null);

  const envelopeMeta = useMemo(
    () => inspectCipherEnvelope(encryptedCiphertext),
    [encryptedCiphertext],
  );

  const storageUsage = useMemo(
    () => getVaultStorageUsage(encryptedCiphertext),
    [encryptedCiphertext],
  );

  function handleExportBackup() {
    setBackupFeedback(null);
    try {
      const { fileName } = exportEncryptedVaultEnvelope(encryptedCiphertext);
      setBackupFeedback({
        tone: "success",
        message: `Exported encrypted v2 envelope to ${fileName} (zero plaintext PII).`,
      });
    } catch (err) {
      setBackupFeedback({
        tone: "error",
        message: err?.message || "Could not export .secvault backup.",
      });
    }
  }

  async function handleSelectImportFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBackupFeedback(null);

    try {
      const text = await file.text();
      setPendingFileName(file.name);
      setPendingFileText(text);
    } catch {
      setBackupFeedback({
        tone: "error",
        message: "Failed to read selected .secvault file.",
      });
    }
  }

  function handleConfirmImport(e) {
    e.preventDefault();
    setBackupFeedback(null);

    try {
      const { rawEnvelope, parsedProfile } = importEncryptedVaultEnvelope(
        pendingFileText,
        importPassphrase,
      );

      if (typeof onImportVaultBackup === "function") {
        onImportVaultBackup({ rawEnvelope, parsedProfile });
      }

      setPendingFileName("");
      setPendingFileText("");
      setImportPassphrase("");
      setBackupFeedback({
        tone: "success",
        message:
          "HMAC-SHA256 verified! Encrypted .secvault backup imported and Vault unlocked.",
      });
    } catch (err) {
      const msg = err?.message || "Import failed.";
      setBackupFeedback({
        tone: "error",
        message:
          msg === "TAMPERING_DETECTED"
            ? "TAMPERING_DETECTED: HMAC-SHA256 verification failed. Import rejected without modifying your existing Vault."
            : msg,
      });
    }
  }

  return (
    <section
      aria-labelledby="security-audit-drawer-heading"
      className="border-t border-blue-100 bg-slate-900 px-6 py-5 text-slate-100 sm:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              Zero-Trust Verification Audit
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isVaultUnlocked
                  ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40"
                  : "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
              }`}
            >
              {isVaultUnlocked
                ? `Auto-Lock in ${formatCountdown(autoLockSeconds)}`
                : "Vault Locked (RAM Clean)"}
            </span>
          </div>
          <h2 id="security-audit-drawer-heading" className="text-base font-bold text-white">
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
          {/* Layer 1: PBKDF2 + AES-256-CBC + Encrypt-then-MAC */}
          <div className="flex flex-col rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-blue-300">
                1. PBKDF2 + AES-256-HMAC
              </span>
              <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] font-semibold text-blue-200">
                100k Iter · EtM
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Stored in localStorage ({encryptedCiphertext ? `${encryptedCiphertext.length} chars` : "0 chars"}). Plaintext never persisted.
            </p>
            <pre className="mt-2.5 max-h-44 overflow-auto break-all whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-900 p-2.5 font-mono text-[10px] text-emerald-300">
              {envelopeMeta
                ? JSON.stringify(
                    {
                      kdf: envelopeMeta.kdf,
                      kdfIterations: envelopeMeta.kdfIterations,
                      cipher: envelopeMeta.cipher,
                      macAlgo: envelopeMeta.macAlgo,
                      salt: `${envelopeMeta.salt.slice(0, 16)}…`,
                      iv: `${envelopeMeta.iv.slice(0, 16)}…`,
                      mac: `${envelopeMeta.mac.slice(0, 20)}…`,
                      ciphertextBytes: envelopeMeta.ciphertextLength,
                    },
                    null,
                    2,
                  )
                : encryptedCiphertext
                  ? `${encryptedCiphertext.slice(0, 220)}…`
                  : "No encrypted envelope loaded."}
            </pre>
          </div>

          {/* Layer 2: Mock API Setu Response */}
          <div className="flex flex-col rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-300">
                2. Mock API Setu Response
              </span>
              <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                DigiLocker
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Instant verification check across Aadhaar, PAN, and Academic NAD.
            </p>
            <pre className="mt-2.5 max-h-44 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-900 p-2.5 font-mono text-[10px] text-sky-200">
              {apiSetuResult
                ? JSON.stringify(apiSetuResult.rawResponse, null, 2)
                : "Open a scheme or click '⚡ SecureAssist Autofill' to run API Setu check."}
            </pre>
          </div>

          {/* Layer 3: Zero-Knowledge Salted Polygon SHA-256 Receipt */}
          <div className="flex flex-col rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-300">
                3. Salted Polygon SHA-256
              </span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                Zero-PII
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              Salted with 256-bit private nonce. Ledger stores zero PII or linkable citizen hashes.
            </p>
            <pre className="mt-2.5 max-h-44 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-900 p-2.5 font-mono text-[10px] text-amber-200">
              {polygonReceipt
                ? JSON.stringify(
                    {
                      network: polygonReceipt.network,
                      mockTxId: polygonReceipt.mockTxId || polygonReceipt.transactionHash,
                      receiptHash:
                        polygonReceipt.receiptHash || polygonReceipt.formDataHash,
                      schemeId: polygonReceipt.schemeId || "vault",
                      blockNumber: polygonReceipt.blockNumber,
                      contractAddress: polygonReceipt.contractAddress,
                      timestamp: polygonReceipt.submittedAt || polygonReceipt.timestamp,
                    },
                    null,
                    2,
                  )
                : "Pending autofill or submission receipt."}
            </pre>
          </div>
        </div>
      )}

      {expanded && (
        <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-950/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                Portable Encrypted Backup (.secvault)
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Exports only the v2 PBKDF2 + AES-256-CBC + HMAC-SHA256 ciphertext envelope (zero plaintext PII).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                disabled={!encryptedCiphertext}
                className="cursor-pointer rounded-xl border border-blue-500/40 bg-blue-600/20 px-3.5 py-2 text-xs font-semibold text-blue-200 transition hover:bg-blue-600/35 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Export .secvault Backup
              </button>

              <label className="inline-flex cursor-pointer items-center rounded-xl border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700">
                <input
                  type="file"
                  accept=".secvault,.json,application/json"
                  onChange={handleSelectImportFile}
                  className="sr-only"
                />
                Import .secvault File
              </label>
            </div>
          </div>

          {/* Browser Storage Quota Bar */}
          <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-300">
                Encrypted localStorage Usage
              </span>
              <span className="font-mono text-sky-300">
                {storageUsage.sizeKB} KB / {storageUsage.quotaKB} KB ({storageUsage.percentUsed}%)
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full transition-all ${
                  storageUsage.percentUsed >= 85
                    ? "bg-rose-500"
                    : storageUsage.percentUsed >= 60
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(storageUsage.bytes > 0 ? 2 : 0, storageUsage.percentUsed))}%` }}
              />
            </div>
          </div>

          {/* Import Passphrase Prompt */}
          {pendingFileText && (
            <form
              onSubmit={handleConfirmImport}
              className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/30 p-3"
            >
              <span className="text-[11px] font-semibold text-indigo-200">
                Verify {pendingFileName}:
              </span>
              <input
                type="password"
                value={importPassphrase}
                onChange={(e) => setImportPassphrase(e.target.value)}
                placeholder="Enter Vault passphrase to verify HMAC"
                className="min-w-[220px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-blue-400"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Verify & Import Backup
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingFileName("");
                  setPendingFileText("");
                  setImportPassphrase("");
                }}
                className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-400 hover:text-white"
              >
                Cancel
              </button>
            </form>
          )}

          {backupFeedback && (
            <p
              role="status"
              className={`mt-3 rounded-xl border px-3 py-2 text-xs font-semibold ${
                backupFeedback.tone === "success"
                  ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-200"
                  : "border-rose-500/40 bg-rose-950/40 text-rose-200"
              }`}
            >
              {backupFeedback.message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
