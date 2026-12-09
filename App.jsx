"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Interface, Wallet, keccak256, toUtf8Bytes } from "ethers";
import HelpTooltip from "@/components/HelpTooltip";
import DocumentLocker from "@/components/DocumentLocker";
import SecurityAuditDrawer from "@/src/components/security/SecurityAuditDrawer";
import ReceiptVerifierModal from "@/src/components/security/ReceiptVerifierModal";
import {
  decryptVaultPayload,
  encryptVaultPayload,
  safeSetLocalStorageItem,
  sha256Hex,
} from "@/src/security/cryptoVault";
import {
  IDENTITY_REGISTRY_ABI,
  MOCK_CONTRACT_ADDRESS,
  anchorSaltedSubmissionReceipt,
} from "@/src/security/polygonLedger";
import { useVaultAutoLock } from "@/src/security/useVaultAutoLock";
import { SUPPORTED_LANGUAGES, getTranslation } from "@/lib/i18n";
import { downloadOfficialReceiptPdf } from "@/lib/receiptPdf";
import {
  SCHEME_CATALOG,
  evaluateSchemeEligibility,
  verifyCitizenDocuments,
} from "@/lib/mockApiSetu";

const STORAGE_ENCRYPTED_KEY = "secureAssist.encryptedVault";
const STORAGE_RECEIPT_KEY = "secureAssist.blockchainReceipt";
const STORAGE_LEDGER_KEY = "secureAssist.polygonLedger";

const GOVERNMENT_SERVICES = SCHEME_CATALOG;

const INITIAL_VAULT = {
  fullName: "",
  dob: "",
  aadhaar: "",
  pan: "",
  // Family & Category Details
  parentName: "",
  gender: "",
  category: "",
  annualIncome: "",
  domicileState: "",
  address: "",
  // Academic & Bank Details (DBT Ready)
  board10th: "",
  percent10th: "",
  year10th: "",
  board12th: "",
  percent12th: "",
  year12th: "",
  bankAccount: "",
  ifscCode: "",
  // Client-side Canvas-optimized Base64 images (encrypted inside AES-256 payload)
  documents: {},
};

const INITIAL_PORTAL = {
  name: "",
  dob: "",
  aadhaar: "",
  pan: "",
  parentName: "",
  gender: "",
  category: "",
  annualIncome: "",
  domicileState: "",
  address: "",
  board10th: "",
  percent10th: "",
  year10th: "",
  board12th: "",
  percent12th: "",
  year12th: "",
  bankAccount: "",
  ifscCode: "",
};

const INDIAN_STATES = [
  "Andhra Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Delhi (NCT)",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

function mapVaultToPortalForm(vault) {
  return {
    name: vault?.fullName || "",
    dob: vault?.dob || "",
    aadhaar: vault?.aadhaar || "",
    pan: vault?.pan || "",
    parentName: vault?.parentName || "",
    gender: vault?.gender || "",
    category: vault?.category || "",
    annualIncome: vault?.annualIncome || "",
    domicileState: vault?.domicileState || "",
    address: vault?.address || "",
    board10th: vault?.board10th || "",
    percent10th: vault?.percent10th || "",
    year10th: vault?.year10th || "",
    board12th: vault?.board12th || "",
    percent12th: vault?.percent12th || "",
    year12th: vault?.year12th || "",
    bankAccount: vault?.bankAccount || "",
    ifscCode: vault?.ifscCode || "",
  };
}

/**
 * 1. Cryptography (PBKDF2-HMAC-SHA256 + AES-256-CBC + Encrypt-then-MAC):
 * Delegated to src/security/cryptoVault.js
 */
function encryptProfileAES256(profileData, passphrase) {
  return encryptVaultPayload(profileData, passphrase);
}

/**
 * Verifies HMAC-SHA256 in constant time and decrypts AES-256-CBC envelope.
 */
function decryptProfileAES256(encryptedString, passphrase) {
  return decryptVaultPayload(encryptedString, passphrase);
}

/**
 * 2. Blockchain Hashing (Proof of Integrity):
 * Generates a 0x-prefixed bytes32 SHA-256 hash of the provided string.
 */
function generateSHA256Hash(data) {
  return sha256Hex(data);
}

/**
 * 3. Smart Contract Simulation (Ethers.js):
 * Simulates encoding a Polygon/Ethereum contract call with ethers.js,
 * signing via MetaMask, logging the transaction hash, and returning an immutable Transaction Receipt.
 */
async function simulateStoreHashOnBlockchain(sha256Hash, signerAddress) {
  const contractInterface = new Interface(IDENTITY_REGISTRY_ABI);
  const encodedCallData = contractInterface.encodeFunctionData("storeIdentityHash", [
    sha256Hash,
  ]);

  await new Promise((resolve) => setTimeout(resolve, 650));

  const txHash = keccak256(
    toUtf8Bytes(`${signerAddress}:${sha256Hash}:${Date.now()}:${Math.random()}`),
  );
  const blockHash = keccak256(toUtf8Bytes(`block:${txHash}`));
  const blockNumber = 64812000 + Math.floor(Math.random() * 9000);

  const receipt = {
    status: 1,
    immutable: true,
    network: "Polygon Amoy Testnet (Simulated)",
    chainId: 80002,
    contractAddress: MOCK_CONTRACT_ADDRESS,
    from: signerAddress,
    to: MOCK_CONTRACT_ADDRESS,
    transactionHash: txHash,
    blockHash,
    blockNumber,
    gasUsed: "42,180",
    storedHash: sha256Hash,
    encodedCallData,
    timestamp: new Date().toISOString(),
  };

  console.log("[SecureAssist / Ethers.js] MetaMask Transaction Hash:", txHash);
  console.log("[SecureAssist / Ethers.js] Immutable Transaction Receipt:", receipt);

  return receipt;
}

function ShieldLogo() {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/40 shadow-lg shadow-blue-950/50">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-7 w-7"
        aria-hidden="true"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    </div>
  );
}

export default function App() {
  // Language & Accessibility state (UI labels only; data payloads remain canonical English)
  const [lang, setLang] = useState("en");
  const t = getTranslation(lang);

  // Active View: "profile" -> "dashboard" -> "portal"
  const [view, setView] = useState("profile");
  const [selectedService, setSelectedService] = useState(GOVERNMENT_SERVICES[0]);

  // SecureAssist Vault state (plaintext is never persisted to localStorage)
  const [vaultInput, setVaultInput] = useState(INITIAL_VAULT);
  const [openVaultSection, setOpenVaultSection] = useState("identity");
  const [ocrResetSignal, setOcrResetSignal] = useState(0);
  const [passphrase, setPassphrase] = useState("");
  const [encryptedData, setEncryptedData] = useState("");
  const [onChainRecord, setOnChainRecord] = useState(null);
  const [vaultError, setVaultError] = useState("");
  const [vaultSuccess, setVaultSuccess] = useState(false);

  // Volatile in-memory profile for real-time Dashboard Eligibility Matcher (never stored in localStorage)
  const [eligibilityProfile, setEligibilityProfile] = useState(null);

  // Simulated MetaMask transaction modal state
  const [pendingTx, setPendingTx] = useState(null);
  const [isMiningTx, setIsMiningTx] = useState(false);

  // Decrypted profile held temporarily in memory only for the active Mock Portal session
  const [decryptedVault, setDecryptedVault] = useState(null);

  // Mock Portal state
  const [portalForm, setPortalForm] = useState(INITIAL_PORTAL);
  const [portalDocs, setPortalDocs] = useState({});
  const [portalStatus, setPortalStatus] = useState("");
  const [autofillHighlight, setAutofillHighlight] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [isAnchoringPortalTx, setIsAnchoringPortalTx] = useState(false);
  const [portalReceipt, setPortalReceipt] = useState(null);
  const [portalTxPopup, setPortalTxPopup] = useState(null);
  const [apiSetuResult, setApiSetuResult] = useState(null);
  const [isVerifyingApiSetu, setIsVerifyingApiSetu] = useState(false);

  // Simulated Polygon Ledger (stores ONLY non-PII cryptographic hashes & masked references)
  const [ledgerRecords, setLedgerRecords] = useState([]);
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  const [sessionWipeNotice, setSessionWipeNotice] = useState("");

  // Passphrase Prompt Modal & Alert Modal state
  const [pendingServiceCard, setPendingServiceCard] = useState(null);
  const [passphraseIntent, setPassphraseIntent] = useState("portal");
  const [showPassphraseModal, setShowPassphraseModal] = useState(false);
  const [decryptPassphrase, setDecryptPassphrase] = useState("");
  const [decryptError, setDecryptError] = useState("");
  const [alertModal, setAlertModal] = useState(null);

  const highlightTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  const handleAutoLockPurge = useCallback((reason) => {
    setVaultInput(INITIAL_VAULT);
    setEligibilityProfile(null);
    setDecryptedVault(null);
    setPortalForm(INITIAL_PORTAL);
    setPortalDocs({});
    setPortalStatus("");
    setApiSetuResult(null);
    setPassphrase("");
    setDecryptPassphrase("");
    setDecryptError("");
    setOcrResetSignal((n) => n + 1);
    setView((prevView) => (prevView === "portal" ? "dashboard" : prevView));
    setSessionWipeNotice(
      reason === "INACTIVITY_TIMEOUT"
        ? "Auto-Lock: Decrypted Vault state was purged after 3 minutes of inactivity. Enter your passphrase to unlock again."
        : "Vault locked and decrypted RAM cleared.",
    );
  }, []);

  const isVaultUnlocked = Boolean(decryptedVault || eligibilityProfile);
  const {
    secondsRemaining: autoLockSeconds,
    isScreenBlurred,
    dismissScreenBlur,
  } = useVaultAutoLock({
    isUnlocked: isVaultUnlocked,
    onAutoLock: handleAutoLockPurge,
  });

  useEffect(() => {
    // Load ONLY the AES-256 encrypted string, blockchain receipt, and non-PII ledger from localStorage
    try {
      const storedCipher = window.localStorage.getItem(STORAGE_ENCRYPTED_KEY);
      const storedReceipt = window.localStorage.getItem(STORAGE_RECEIPT_KEY);
      const storedLedger = window.localStorage.getItem(STORAGE_LEDGER_KEY);

      if (storedLedger) {
        const parsedLedger = JSON.parse(storedLedger);
        if (Array.isArray(parsedLedger)) setLedgerRecords(parsedLedger);
      }

      if (storedCipher && storedReceipt) {
        const parsedReceipt = JSON.parse(storedReceipt);
        setEncryptedData(storedCipher);
        setOnChainRecord(parsedReceipt);
        setVaultSuccess(true);
        setView("dashboard");
      }
    } catch {
      // Ignore malformed storage
    }

    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function handleVaultChange(e) {
    const { name, value } = e.target;
    let nextValue = value;

    if (name === "aadhaar") {
      nextValue = value.replace(/\D/g, "").slice(0, 12);
    } else if (name === "pan") {
      nextValue = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
    } else if (name === "ifscCode") {
      nextValue = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
    } else if (name === "bankAccount" || name === "annualIncome") {
      nextValue = value.replace(/\D/g, "");
    } else if (name === "year10th" || name === "year12th") {
      nextValue = value.replace(/\D/g, "").slice(0, 4);
    }

    setVaultInput((prev) => ({ ...prev, [name]: nextValue }));
    if (vaultError) setVaultError("");
  }

  function handleUpdateVaultDocument(docKey, optimizedDoc) {
    setVaultInput((prev) => ({
      ...prev,
      documents: { ...(prev.documents || {}), [docKey]: optimizedDoc },
    }));
    if (vaultError) setVaultError("");
  }

  function handleRemoveVaultDocument(docKey) {
    setVaultInput((prev) => {
      const nextDocs = { ...(prev.documents || {}) };
      delete nextDocs[docKey];
      return { ...prev, documents: nextDocs };
    });
  }

  function handleAutoFillFromOcr(extractedFields) {
    if (!extractedFields || typeof extractedFields !== "object") return;
    setVaultInput((prev) => ({
      ...prev,
      ...Object.fromEntries(
        Object.entries(extractedFields).filter(([, val]) => String(val || "").trim() !== ""),
      ),
    }));
    setToastMessage("OCR fields populated in Vault RAM! Review and click Save to encrypt.");
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(""), 4500);
  }

  function recordSubmissionToLedger(ledgerEntry) {
    setLedgerRecords((prev) => {
      const next = [ledgerEntry, ...prev].slice(0, 15);
      try {
        window.localStorage.setItem(STORAGE_LEDGER_KEY, JSON.stringify(next));
      } catch {
        // Non-fatal if storage full
      }
      return next;
    });
  }

  function handlePrepareSave(e) {
    e.preventDefault();
    setVaultError("");
    setSessionWipeNotice("");

    const hasProfileData =
      Object.entries(vaultInput).some(
        ([k, v]) => k !== "documents" && String(v || "").trim() !== "",
      ) || Object.keys(vaultInput.documents || {}).length > 0;
    if (!hasProfileData) {
      setVaultError("Please enter your identity details before saving.");
      return;
    }

    if (!passphrase.trim()) {
      setVaultError("Please enter a Passphrase to AES-256 encrypt your data.");
      return;
    }

    // 1. Encrypt JSON payload with AES-256
    const ciphertext = encryptProfileAES256(vaultInput, passphrase);

    // 2. Generate SHA-256 hash of the encrypted data
    const sha256Hash = generateSHA256Hash(ciphertext);

    // Ephemeral demo wallet address via ethers.js
    const demoWallet = Wallet.createRandom();

    setPendingTx({
      ciphertext,
      sha256Hash,
      signerAddress: demoWallet.address,
      profileSnapshot: {
        ...vaultInput,
        documents: { ...(vaultInput.documents || {}) },
      },
    });
  }

  async function handleConfirmMetaMaskTx() {
    if (!pendingTx || isMiningTx) return;
    setIsMiningTx(true);

    try {
      // 3. Simulate Polygon/Ethereum smart contract call via ethers.js
      const receipt = await simulateStoreHashOnBlockchain(
        pendingTx.sha256Hash,
        pendingTx.signerAddress,
      );

      // Persist ONLY the encrypted ciphertext and blockchain receipt (NEVER plaintext)
      safeSetLocalStorageItem(STORAGE_ENCRYPTED_KEY, pendingTx.ciphertext);
      safeSetLocalStorageItem(STORAGE_RECEIPT_KEY, JSON.stringify(receipt));

      setEncryptedData(pendingTx.ciphertext);
      setOnChainRecord(receipt);
      setVaultSuccess(true);
      // Keep volatile in-memory snapshot for immediate Dashboard Eligibility Matcher (wiped on reload or Session Wipe)
      setEligibilityProfile(pendingTx.profileSnapshot || null);
      setPendingTx(null);

      // Clear plaintext form inputs and purge volatile OCR text immediately upon encryption
      setVaultInput(INITIAL_VAULT);
      setPassphrase("");
      setOcrResetSignal((n) => n + 1);
      setOpenVaultSection("identity");
      setView("dashboard");
    } catch (err) {
      setVaultError(err?.message || "Simulated blockchain transaction failed.");
    } finally {
      setIsMiningTx(false);
    }
  }

  function handleWipeLocalSession() {
    window.localStorage.removeItem(STORAGE_ENCRYPTED_KEY);
    window.localStorage.removeItem(STORAGE_RECEIPT_KEY);
    window.localStorage.removeItem(STORAGE_LEDGER_KEY);
    setLedgerRecords([]);
    setEncryptedData("");
    setOnChainRecord(null);
    setVaultSuccess(false);
    setVaultInput(INITIAL_VAULT);
    setEligibilityProfile(null);
    setOpenVaultSection("identity");
    setPassphrase("");
    setDecryptedVault(null);
    setPortalForm(INITIAL_PORTAL);
    setPortalDocs({});
    setPortalStatus("");
    setToastMessage("");
    setPortalReceipt(null);
    setPortalTxPopup(null);
    setApiSetuResult(null);
    setIsVerifyingApiSetu(false);
    setIsAnchoringPortalTx(false);
    setPendingTx(null);
    setShowPassphraseModal(false);
    setDecryptPassphrase("");
    setDecryptError("");
    setOcrResetSignal((n) => n + 1);
    setSessionWipeNotice(
      "Shared Device Mode: All decrypted state, volatile OCR RAM, and localStorage vault keys have been wiped.",
    );
    setView("profile");
  }

  function handleResetVault() {
    if (eligibilityProfile) {
      setVaultInput({
        ...INITIAL_VAULT,
        ...eligibilityProfile,
        documents: { ...(eligibilityProfile.documents || {}) },
      });
    } else {
      setVaultInput(INITIAL_VAULT);
    }
    setOpenVaultSection("identity");
    setPassphrase("");
    setView("profile");
  }

  function handleFixMissingRequirement(gap) {
    if (eligibilityProfile) {
      setVaultInput({
        ...INITIAL_VAULT,
        ...eligibilityProfile,
        documents: { ...(eligibilityProfile.documents || {}) },
      });
    }
    const targetSection = gap?.section || "identity";
    setOpenVaultSection(targetSection);
    setView("profile");
    if (gap?.inputId) {
      setTimeout(() => {
        const el = document.getElementById(gap.inputId);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus();
        }
      }, 120);
    }
  }

  function handleSimulateTampering() {
    if (!encryptedData) return;
    let tampered = "";
    try {
      const parsed = JSON.parse(encryptedData);
      if (parsed && typeof parsed === "object" && parsed.ciphertext) {
        const ct = String(parsed.ciphertext);
        parsed.ciphertext = ct.slice(0, -1) + (ct.endsWith("A") ? "B" : "A");
        tampered = JSON.stringify(parsed);
      }
    } catch {
      tampered =
        encryptedData.slice(0, -1) + (encryptedData.endsWith("A") ? "B" : "A");
    }
    if (!tampered) {
      tampered =
        encryptedData.slice(0, -1) + (encryptedData.endsWith("A") ? "B" : "A");
    }
    window.localStorage.setItem(STORAGE_ENCRYPTED_KEY, tampered);
    setEncryptedData(tampered);
    setAlertModal({
      tone: "warning",
      title: "Encrypted Vault Tampered (Simulation)",
      message:
        "1 character of the stored AES-256 ciphertext was altered. Click any service card to verify that HMAC-SHA256 & blockchain integrity protection blocks autofill.",
    });
  }

  function handleCardClick(service) {
    const storedCipher =
      window.localStorage.getItem(STORAGE_ENCRYPTED_KEY) || encryptedData;

    if (!storedCipher || !onChainRecord?.storedHash) {
      setAlertModal({
        tone: "warning",
        title: "No Encrypted Vault Found",
        message: "Please fill and save your SecureAssist Profile Vault first.",
      });
      setView("profile");
      return;
    }

    setPassphraseIntent("portal");
    setPendingServiceCard(service);
    setDecryptPassphrase("");
    setDecryptError("");
    setShowPassphraseModal(true);
  }

  function handleOpenEligibilityUnlock() {
    setPassphraseIntent("eligibility");
    setPendingServiceCard(null);
    setDecryptPassphrase("");
    setDecryptError("");
    setShowPassphraseModal(true);
  }

  function handleOpenPortalAutofillPrompt() {
    setPassphraseIntent("portal");
    setPendingServiceCard(selectedService);
    setDecryptPassphrase("");
    setDecryptError("");
    setShowPassphraseModal(true);
  }

  async function runApiSetuVerification(vaultProfile, docs, service) {
    setIsVerifyingApiSetu(true);
    try {
      const result = await verifyCitizenDocuments({
        profile: vaultProfile,
        documents: docs,
        service,
      });
      setApiSetuResult(result);
      return result;
    } finally {
      setIsVerifyingApiSetu(false);
    }
  }

  /**
   * 4. Verification Check + Decrypt + Move to Mock Portal:
   * Verifies stored encrypted data against the on-chain SHA-256 hash,
   * decrypts with AES-256 using the user's Passphrase, auto-populates the
   * Pre-Filled Application Review view, and runs Mock API Setu verification.
   */
  function handleDecryptAndOpenPortal(e) {
    e.preventDefault();
    setDecryptError("");

    if (!decryptPassphrase) {
      setDecryptError("Please enter your decryption passphrase.");
      return;
    }

    try {
      const storedCipher =
        window.localStorage.getItem(STORAGE_ENCRYPTED_KEY) || encryptedData;

      // Verify SHA-256 hash matches the immutable blockchain hash
      const recomputedCipherHash = generateSHA256Hash(storedCipher);
      if (recomputedCipherHash !== onChainRecord?.storedHash) {
        throw new Error("Data Integrity Compromised!");
      }

      // Decrypt with user's passphrase
      const { parsed, decryptedText } = decryptProfileAES256(
        storedCipher,
        decryptPassphrase,
      );

      const decryptedCheckHash = generateSHA256Hash(decryptedText);
      if (!decryptedCheckHash || !recomputedCipherHash) {
        throw new Error("Data Integrity Compromised!");
      }

      const targetService = pendingServiceCard || selectedService;
      if (pendingServiceCard) {
        setSelectedService(pendingServiceCard);
      }

      const normalizedVault = {
        ...INITIAL_VAULT,
        ...parsed,
        documents: parsed.documents || {},
      };

      setEligibilityProfile(normalizedVault);

      if (passphraseIntent === "eligibility") {
        setShowPassphraseModal(false);
        setDecryptPassphrase("");
        setPendingServiceCard(null);
        setToastMessage("Eligibility Matcher unlocked in volatile memory!");
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastMessage(""), 4000);
        return;
      }

      setDecryptedVault(normalizedVault);
      setPortalForm(mapVaultToPortalForm(normalizedVault));
      setPortalDocs(normalizedVault.documents);
      setPortalStatus("");
      setToastMessage("");
      setPortalReceipt(null);
      setPortalTxPopup(null);
      setApiSetuResult(null);
      setIsAnchoringPortalTx(false);
      setShowPassphraseModal(false);
      setDecryptPassphrase("");
      setPendingServiceCard(null);
      setView("portal");
      setAutofillHighlight(true);

      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setAutofillHighlight(false), 1400);

      // Trigger instant Mock API Setu / DigiLocker verification on open
      runApiSetuVerification(normalizedVault, normalizedVault.documents, targetService);
    } catch (err) {
      if (
        err?.message === "TAMPERING_DETECTED" ||
        err?.message === "Data Integrity Compromised!"
      ) {
        setShowPassphraseModal(false);
        setDecryptPassphrase("");
        setPendingServiceCard(null);
        setAlertModal({
          tone: "error",
          title: "Verification Failed · TAMPERING_DETECTED",
          message:
            err?.message === "TAMPERING_DETECTED"
              ? "TAMPERING_DETECTED: Encrypt-then-MAC (HMAC-SHA256) authentication failed. Decryption refused."
              : "Data Integrity Compromised!",
        });
        return;
      }
      setDecryptError(err?.message || "Incorrect passphrase. Decryption failed.");
    }
  }

  async function handleSecureAssistAutofill() {
    if (!decryptedVault) {
      handleOpenPortalAutofillPrompt();
      return;
    }
    if (isAnchoringPortalTx) return;

    const filledForm = mapVaultToPortalForm(decryptedVault);
    const docs = decryptedVault.documents || {};

    // Inject decrypted user data & optimized documents into the Pre-Filled Application Review
    setPortalForm(filledForm);
    setPortalDocs(docs);
    setPortalStatus("");
    setAutofillHighlight(true);
    setIsAnchoringPortalTx(true);

    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setAutofillHighlight(false), 1500);

    try {
      const apiVerification = await runApiSetuVerification(
        decryptedVault,
        docs,
        selectedService,
      );

      const encryptedPayload =
        encryptedData || window.localStorage.getItem(STORAGE_ENCRYPTED_KEY) || "";
      const portalSigner = Wallet.createRandom().address;
      const { receipt: fullReceipt, ledgerEntry } =
        await anchorSaltedSubmissionReceipt({
          encryptedPayload,
          mockApiSetuToken: apiVerification?.requestId || "APIS-SANDBOX",
          schemeId: selectedService.id,
          schemeTitle: selectedService.title,
          signerAddress: portalSigner,
        });

      setPortalReceipt(fullReceipt);
      setPortalTxPopup(fullReceipt);
      recordSubmissionToLedger(ledgerEntry);
      setToastMessage("Form filled securely! Please complete the OTP to submit.");
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setToastMessage(""), 5500);
    } finally {
      setIsAnchoringPortalTx(false);
    }
  }

  function handlePortalChange(e) {
    const { name, value } = e.target;
    setPortalForm((prev) => ({ ...prev, [name]: value }));
    if (portalStatus) setPortalStatus("");
  }

  async function handlePortalSubmit(e) {
    e.preventDefault();
    const { name, dob, aadhaar, pan } = portalForm;

    if (!name.trim() || !dob.trim() || !aadhaar.trim() || !pan.trim()) {
      setPortalStatus("ERROR: Please complete all mandatory (*) fields before submitting.");
      return;
    }

    setIsAnchoringPortalTx(true);
    try {
      const encryptedPayload =
        encryptedData || window.localStorage.getItem(STORAGE_ENCRYPTED_KEY) || "";
      const portalSigner = Wallet.createRandom().address;
      const { receipt: fullReceipt, ledgerEntry } =
        await anchorSaltedSubmissionReceipt({
          encryptedPayload,
          mockApiSetuToken: apiSetuResult?.requestId || "APIS-SANDBOX",
          schemeId: selectedService.id,
          schemeTitle: selectedService.title,
          signerAddress: portalSigner,
        });

      setPortalReceipt(fullReceipt);
      setPortalTxPopup(fullReceipt);
      recordSubmissionToLedger(ledgerEntry);
      setPortalStatus(
        `Application submitted for ${name} (PAN: ${pan}) on ${selectedService.title}. Polygon Proof-of-Submission anchored (${fullReceipt.mockTxId.slice(0, 14)}…).`,
      );
    } finally {
      setIsAnchoringPortalTx(false);
    }
  }

  return (
    <div className="min-h-screen w-full">
      {/* PERSISTENT TOP BAR: Language Switcher, Receipt Verifier & Cyber-Café Session Wipe */}
      <header className="print:hidden sticky top-0 z-30 border-b border-slate-800/40 bg-slate-950/95 px-4 py-2.5 text-white backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold text-white">
              🛡️
            </span>
            <span className="text-sm font-bold tracking-tight">SecureAssist</span>
            <span className="hidden rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-sky-300 sm:inline-block">
              e-Governance Vault
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Regional Language Accessibility Toggle */}
            <div
              role="group"
              aria-label="Language switcher"
              className="flex items-center rounded-xl border border-slate-700 bg-slate-900 p-0.5"
            >
              {SUPPORTED_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLang(item.code)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    lang === item.code
                      ? "bg-blue-600 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowVerifyModal(true)}
              className="cursor-pointer rounded-xl border border-sky-400/30 bg-sky-500/15 px-3 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/25"
            >
              {t.verifyReceipt}
            </button>

            <button
              type="button"
              onClick={handleWipeLocalSession}
              className="cursor-pointer rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-[11px] font-bold text-rose-200 transition hover:bg-rose-600 hover:text-white"
            >
              {t.wipeSession}
            </button>
          </div>
        </div>
      </header>

      {/* VIEW 1 & VIEW 2: SecureAssist Profile Vault / Services Dashboard */}
      {view !== "portal" ? (
        <main className="relative flex min-h-[calc(100vh-49px)] w-full flex-col justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 px-6 py-10 text-white">
          <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="pointer-events-none absolute bottom-10 right-0 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />

          {view === "profile" ? (
            /* ── VIEW 1: EXPANDED CITIZEN VAULT FORM (TAB / ACCORDION) ───── */
            <div className="relative mx-auto w-full max-w-2xl">
              {sessionWipeNotice && (
                <div
                  role="status"
                  className="mb-5 flex items-center justify-between gap-2 rounded-2xl border border-rose-400/40 bg-rose-950/60 px-4 py-3 text-xs font-semibold text-rose-100"
                >
                  <span>{sessionWipeNotice}</span>
                  <button
                    type="button"
                    onClick={() => setSessionWipeNotice("")}
                    className="cursor-pointer text-rose-300 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}

              <div className="flex items-center gap-3.5">
                <ShieldLogo />
                <div>
                  <span className="inline-block rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-blue-200 ring-1 ring-blue-400/30">
                    AES-256 + SHA-256 + Ethers.js + OCR
                  </span>
                  <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {t.appName}
                  </h1>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {t.vaultSubtitle}
              </p>

              <form
                onSubmit={handlePrepareSave}
                className="mt-6 rounded-2xl border border-white/10 bg-white/95 p-5 text-slate-900 shadow-2xl sm:p-6"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                    Citizen e-Governance Vault
                  </h2>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-blue-700">
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                    Encrypted Storage Only
                  </span>
                </div>

                {/* Quick Tab Switcher */}
                <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { id: "identity", label: t.tabs.identity },
                    { id: "family", label: t.tabs.family },
                    { id: "academic", label: t.tabs.academic },
                    { id: "documents", label: t.tabs.documents },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOpenVaultSection(tab.id)}
                      className={`cursor-pointer rounded-xl px-3 py-2 text-xs font-bold transition ${
                        openVaultSection === tab.id
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Accordion Sections */}
                <div className="space-y-3">
                  {/* SECTION 1: CORE IDENTITY */}
                  <div className="overflow-visible rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenVaultSection(
                          openVaultSection === "identity" ? "" : "identity",
                        )
                      }
                      aria-expanded={openVaultSection === "identity"}
                      className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-700 hover:bg-slate-50"
                    >
                      <span>{t.sections.identity}</span>
                      <span className="text-blue-600">
                        {openVaultSection === "identity" ? "−" : "+"}
                      </span>
                    </button>

                    {openVaultSection === "identity" && (
                      <div className="space-y-4 border-t border-slate-100 p-4">
                        <div>
                          <label
                            htmlFor="sa_full_name"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                          >
                            {t.fields.fullName}
                          </label>
                          <input
                            id="sa_full_name"
                            name="fullName"
                            type="text"
                            value={vaultInput.fullName}
                            onChange={handleVaultChange}
                            placeholder="e.g. Priya Deshmukh"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="sa_dob"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.dob}
                            </label>
                            <input
                              id="sa_dob"
                              name="dob"
                              type="date"
                              value={vaultInput.dob}
                              onChange={handleVaultChange}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="sa_pan"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.pan}
                            </label>
                            <input
                              id="sa_pan"
                              name="pan"
                              type="text"
                              maxLength={10}
                              value={vaultInput.pan}
                              onChange={handleVaultChange}
                              placeholder="ABCDE1234F"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 outline-none transition placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="sa_aadhaar"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                          >
                            {t.fields.aadhaar}
                          </label>
                          <input
                            id="sa_aadhaar"
                            name="aadhaar"
                            type="text"
                            inputMode="numeric"
                            maxLength={12}
                            value={vaultInput.aadhaar}
                            onChange={handleVaultChange}
                            placeholder="12-digit Aadhaar (e.g. 123456789012)"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* SECTION 2: FAMILY & CATEGORY DETAILS */}
                  <div className="overflow-visible rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenVaultSection(openVaultSection === "family" ? "" : "family")
                      }
                      aria-expanded={openVaultSection === "family"}
                      className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-700 hover:bg-slate-50"
                    >
                      <span>{t.sections.family}</span>
                      <span className="text-blue-600">
                        {openVaultSection === "family" ? "−" : "+"}
                      </span>
                    </button>

                    {openVaultSection === "family" && (
                      <div className="space-y-4 border-t border-slate-100 p-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="sa_parent_name"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.parentName}
                            </label>
                            <input
                              id="sa_parent_name"
                              name="parentName"
                              type="text"
                              value={vaultInput.parentName}
                              onChange={handleVaultChange}
                              placeholder="e.g. Rajesh Deshmukh"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="sa_gender"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.gender}
                            </label>
                            <select
                              id="sa_gender"
                              name="gender"
                              value={vaultInput.gender}
                              onChange={handleVaultChange}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            >
                              <option value="">Select Gender</option>
                              <option value="Female">Female</option>
                              <option value="Male">Male</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="sa_category"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.category}
                              <HelpTooltip
                                topicKey="category"
                                label="Category"
                                lang={lang}
                              />
                            </label>
                            <select
                              id="sa_category"
                              name="category"
                              value={vaultInput.category}
                              onChange={handleVaultChange}
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            >
                              <option value="">Select Category</option>
                              <option value="General">General</option>
                              <option value="OBC">OBC</option>
                              <option value="SC">SC</option>
                              <option value="ST">ST</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="sa_income"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.annualIncome}
                            </label>
                            <input
                              id="sa_income"
                              name="annualIncome"
                              type="text"
                              inputMode="numeric"
                              value={vaultInput.annualIncome}
                              onChange={handleVaultChange}
                              placeholder="e.g. 240000"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="sa_domicile"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                          >
                            {t.fields.domicileState}
                            <HelpTooltip
                              topicKey="domicile"
                              label="Domicile State"
                              lang={lang}
                            />
                          </label>
                          <select
                            id="sa_domicile"
                            name="domicileState"
                            value={vaultInput.domicileState}
                            onChange={handleVaultChange}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                          >
                            <option value="">Select Domicile State</option>
                            {INDIAN_STATES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="sa_address"
                            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                          >
                            {t.fields.address}
                          </label>
                          <textarea
                            id="sa_address"
                            name="address"
                            rows={2}
                            value={vaultInput.address}
                            onChange={handleVaultChange}
                            placeholder="House No, Street, Locality, City, PIN Code"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* SECTION 3: ACADEMIC & BANK DETAILS (DBT READY) */}
                  <div className="overflow-visible rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenVaultSection(
                          openVaultSection === "academic" ? "" : "academic",
                        )
                      }
                      aria-expanded={openVaultSection === "academic"}
                      className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-700 hover:bg-slate-50"
                    >
                      <span>{t.sections.academic}</span>
                      <span className="text-blue-600">
                        {openVaultSection === "academic" ? "−" : "+"}
                      </span>
                    </button>

                    {openVaultSection === "academic" && (
                      <div className="space-y-4 border-t border-slate-100 p-4">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor="sa_board_10"
                              className="mb-1 block text-[11px] font-semibold uppercase text-slate-600"
                            >
                              {t.fields.board10th}
                            </label>
                            <input
                              id="sa_board_10"
                              name="board10th"
                              type="text"
                              value={vaultInput.board10th}
                              onChange={handleVaultChange}
                              placeholder="CBSE / State"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="sa_percent_10"
                              className="mb-1 block text-[11px] font-semibold uppercase text-slate-600"
                            >
                              {t.fields.percent10th}
                            </label>
                            <input
                              id="sa_percent_10"
                              name="percent10th"
                              type="text"
                              value={vaultInput.percent10th}
                              onChange={handleVaultChange}
                              placeholder="88.4"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="sa_year_10"
                              className="mb-1 block text-[11px] font-semibold uppercase text-slate-600"
                            >
                              {t.fields.year10th}
                            </label>
                            <input
                              id="sa_year_10"
                              name="year10th"
                              type="text"
                              maxLength={4}
                              value={vaultInput.year10th}
                              onChange={handleVaultChange}
                              placeholder="2020"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label
                              htmlFor="sa_board_12"
                              className="mb-1 block text-[11px] font-semibold uppercase text-slate-600"
                            >
                              {t.fields.board12th}
                            </label>
                            <input
                              id="sa_board_12"
                              name="board12th"
                              type="text"
                              value={vaultInput.board12th}
                              onChange={handleVaultChange}
                              placeholder="CBSE / State"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="sa_percent_12"
                              className="mb-1 block text-[11px] font-semibold uppercase text-slate-600"
                            >
                              {t.fields.percent12th}
                            </label>
                            <input
                              id="sa_percent_12"
                              name="percent12th"
                              type="text"
                              value={vaultInput.percent12th}
                              onChange={handleVaultChange}
                              placeholder="91.2"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="sa_year_12"
                              className="mb-1 block text-[11px] font-semibold uppercase text-slate-600"
                            >
                              {t.fields.year12th}
                            </label>
                            <input
                              id="sa_year_12"
                              name="year12th"
                              type="text"
                              maxLength={4}
                              value={vaultInput.year12th}
                              onChange={handleVaultChange}
                              placeholder="2022"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="sa_bank_account"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.bankAccount}
                              <HelpTooltip
                                topicKey="dbt"
                                label="DBT Bank Account"
                                lang={lang}
                              />
                            </label>
                            <input
                              id="sa_bank_account"
                              name="bankAccount"
                              type="text"
                              inputMode="numeric"
                              value={vaultInput.bankAccount}
                              onChange={handleVaultChange}
                              placeholder="Account Number"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="sa_ifsc"
                              className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                            >
                              {t.fields.ifscCode}
                              <HelpTooltip
                                topicKey="ifsc"
                                label="IFSC Code"
                                lang={lang}
                              />
                            </label>
                            <input
                              id="sa_ifsc"
                              name="ifscCode"
                              type="text"
                              maxLength={11}
                              value={vaultInput.ifscCode}
                              onChange={handleVaultChange}
                              placeholder="SBIN0001234"
                              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm uppercase text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* SECTION 4: ENCRYPTED DOCUMENT LOCKER & AUTO-SIZER + OCR */}
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenVaultSection(
                          openVaultSection === "documents" ? "" : "documents",
                        )
                      }
                      aria-expanded={openVaultSection === "documents"}
                      className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-slate-700 hover:bg-slate-50"
                    >
                      <span>
                        {t.sections.documents} ({Object.keys(vaultInput.documents || {}).length} Uploaded)
                      </span>
                      <span className="text-blue-600">
                        {openVaultSection === "documents" ? "−" : "+"}
                      </span>
                    </button>

                    {openVaultSection === "documents" && (
                      <div className="border-t border-slate-100 p-4">
                        <DocumentLocker
                          documents={vaultInput.documents}
                          onUpdateDocument={handleUpdateVaultDocument}
                          onRemoveDocument={handleRemoveVaultDocument}
                          onAutoFillFromOcr={handleAutoFillFromOcr}
                          ocrResetSignal={ocrResetSignal}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 border-t border-slate-100 pt-4">
                  <label
                    htmlFor="sa_passphrase"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                  >
                    {t.fields.passphrase}
                  </label>
                  <input
                    id="sa_passphrase"
                    name="passphrase"
                    type="password"
                    value={passphrase}
                    onChange={(e) => {
                      setPassphrase(e.target.value);
                      if (vaultError) setVaultError("");
                    }}
                    placeholder="Enter secret passphrase for AES-256 encryption"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
                  />
                </div>

                {vaultError && (
                  <p role="alert" className="mt-3 text-xs font-semibold text-rose-600">
                    {vaultError}
                  </p>
                )}

                <button
                  type="submit"
                  className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  {t.fields.saveBtn}
                </button>
              </form>
            </div>
          ) : (
            /* ── VIEW 2: SERVICES DASHBOARD + ELIGIBILITY MATCHER ─────────── */
            <div className="relative mx-auto w-full max-w-5xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <ShieldLogo />
                  <div>
                    <span className="inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-400/30">
                      Vault Locked · AES-256 Encrypted
                    </span>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      {t.dashboardTitle}
                    </h1>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!eligibilityProfile && (
                    <button
                      type="button"
                      onClick={handleOpenEligibilityUnlock}
                      className="cursor-pointer rounded-xl border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/30"
                    >
                      {t.eligibility.unlockBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetVault}
                    className="cursor-pointer rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
                  >
                    Update / Edit Vault
                  </button>
                </div>
              </div>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
                {t.dashboardSubtitle}
              </p>

              {/* 3 Large Clickable Service Cards with Eligibility Gap Analyzer */}
              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
                {GOVERNMENT_SERVICES.map((service) => {
                  const localizedScheme = t.schemes?.[service.id] || {};
                  const match = evaluateSchemeEligibility(
                    eligibilityProfile,
                    eligibilityProfile?.documents,
                    service,
                  );

                  const badgeTone =
                    match.statusType === "eligible"
                      ? "bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                      : match.statusType === "partial"
                        ? "bg-amber-100 text-amber-900 ring-1 ring-amber-300"
                        : match.statusType === "missing"
                          ? "bg-rose-100 text-rose-800 ring-1 ring-rose-300"
                          : "bg-slate-100 text-slate-600";

                  const badgeText = match.locked
                    ? t.eligibility.locked
                    : match.statusType === "eligible"
                      ? t.eligibility.eligible
                      : match.statusType === "partial"
                        ? t.eligibility.partial
                        : `${t.eligibility.missingPrefix} ${match.gaps[0]?.label || ""}`;

                  return (
                    <div
                      key={service.id}
                      className="group flex flex-col justify-between rounded-2xl border border-white/15 bg-white/95 p-6 text-left text-slate-900 shadow-2xl transition hover:-translate-y-1 hover:border-blue-400 hover:shadow-blue-950/50"
                    >
                      <button
                        type="button"
                        onClick={() => handleCardClick(service)}
                        className="cursor-pointer text-left focus:outline-none"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 ring-1 ring-blue-200 transition group-hover:bg-blue-600 group-hover:text-white">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              className="h-5 w-5"
                              aria-hidden="true"
                            >
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                              <polyline points="14 2 14 8 20 8" />
                              <line x1="16" y1="13" x2="8" y2="13" />
                              <line x1="16" y1="17" x2="8" y2="17" />
                            </svg>
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            {service.badge}
                          </span>
                        </div>

                        <div className="mt-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-bold ${badgeTone}`}
                          >
                            {badgeText}
                            {!match.locked ? ` (${match.scorePercent}%)` : ""}
                          </span>
                        </div>

                        <h2 className="mt-3 text-lg font-bold text-slate-900 group-hover:text-blue-700">
                          {localizedScheme.title || service.title}
                        </h2>
                        <p className="mt-1 text-xs font-semibold text-blue-700">
                          {service.ministry}
                        </p>
                        <p className="mt-2 text-xs leading-relaxed text-slate-500">
                          {localizedScheme.subtitle || service.subtitle}
                        </p>

                        {!match.locked && (match.gaps.length > 0 || match.warnings.length > 0) && (
                          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-950">
                            {match.gaps.slice(0, 2).map((gap) => (
                              <p key={gap.key}>• Missing: {gap.label}</p>
                            ))}
                            {match.gaps.length > 2 && (
                              <p>• +{match.gaps.length - 2} more requirement(s)</p>
                            )}
                            {match.warnings.map((w, idx) => (
                              <p key={idx} className="text-rose-700">
                                • {w}
                              </p>
                            ))}
                          </div>
                        )}
                      </button>

                      <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4">
                        {!match.locked && match.gaps.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleFixMissingRequirement(match.gaps[0])}
                            className="w-full cursor-pointer rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100"
                          >
                            {t.eligibility.fixMissing} →
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCardClick(service)}
                          className="flex w-full cursor-pointer items-center justify-between text-xs font-bold text-blue-600 hover:text-blue-800"
                        >
                          <span>{t.eligibility.unlockAndAutofill}</span>
                          <span className="transition group-hover:translate-x-1">→</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Encrypted Vault & Blockchain Receipt Summary */}
              {vaultSuccess && onChainRecord && (
                <div
                  role="status"
                  className="mt-8 rounded-2xl border border-emerald-400/30 bg-emerald-950/40 p-5 text-emerald-50 backdrop-blur"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-bold text-white">
                        ✓
                      </span>
                      <span className="text-sm font-bold text-emerald-200">
                        Data Encrypted. Hash generated and stored on Blockchain.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSimulateTampering}
                      className="cursor-pointer rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
                    >
                      Simulate Tamper in localStorage
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-slate-950/50 p-3.5 font-mono text-[11px] text-slate-300 md:grid-cols-2">
                    <p className="truncate">
                      <span className="font-semibold text-white">Network:</span>{" "}
                      {onChainRecord.network} (Block #{onChainRecord.blockNumber})
                    </p>
                    <p className="truncate">
                      <span className="font-semibold text-white">Tx Hash:</span>{" "}
                      {onChainRecord.transactionHash}
                    </p>
                    <p className="truncate">
                      <span className="font-semibold text-white">SHA-256 Proof:</span>{" "}
                      {onChainRecord.storedHash}
                    </p>
                    <p className="truncate">
                      <span className="font-semibold text-white">AES-256 Blob:</span>{" "}
                      {encryptedData}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      ) : (
        /* ── VIEW 3: PRE-FILLED APPLICATION REVIEW (MOCK PORTAL) ────────── */
        <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-blue-50/60 to-white px-4 py-8 text-slate-800 sm:px-8">
          <div className="mx-auto max-w-4xl">
            {/* Top Navigation Bar */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDecryptedVault(null);
                  setPortalForm(INITIAL_PORTAL);
                  setPortalDocs({});
                  setPortalStatus("");
                  setToastMessage("");
                  setPortalReceipt(null);
                  setPortalTxPopup(null);
                  setApiSetuResult(null);
                  setIsVerifyingApiSetu(false);
                  setIsAnchoringPortalTx(false);
                  setView("dashboard");
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-semibold text-blue-800 shadow-sm transition hover:bg-blue-50 focus:outline-none focus:ring-4 focus:ring-blue-100"
              >
                <span aria-hidden="true">←</span>
                Back to Services Dashboard
              </button>

              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Pre-Filled Application Review · {selectedService.badge}
              </span>
            </div>

            {/* Calm, Accessible Portal Card */}
            <div className="overflow-hidden rounded-3xl border border-blue-100 bg-white shadow-xl shadow-blue-900/5">
              {/* Soft Blue Header */}
              <div className="border-b border-blue-100 bg-gradient-to-r from-blue-600 to-sky-600 px-6 py-7 text-white sm:px-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-blue-100">
                  Government of India · {selectedService.ministry}
                </p>
                <h1 className="mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl">
                  {selectedService.portalTitle}
                </h1>
                <p className="mt-2 text-sm text-blue-50">
                  Pre-Filled Application Review: Your decrypted Vault profile, optimized documents, and API Setu verification statuses are loaded below.
                </p>
              </div>

              {/* Prominent Friendly Autofill Button at Top of Form */}
              <div className="border-b border-blue-100 bg-sky-50/70 px-6 py-5 sm:px-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Ready to sync &amp; anchor from your unlocked vault
                    </p>
                    <p className="text-xs text-slate-500">
                      Re-injects decrypted fields into legacy backend IDs, refreshes API Setu checks, and generates a Polygon proof hash.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isAnchoringPortalTx}
                    onClick={handleSecureAssistAutofill}
                    className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-blue-600/25 transition hover:-translate-y-0.5 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-blue-400"
                  >
                    {isAnchoringPortalTx ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Confirming on Polygon...
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">⚡</span>
                        SecureAssist Autofill
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* API Setu / DigiLocker Instant Verification Panel */}
              <div className="border-b border-blue-100 bg-white px-6 py-5 sm:px-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                      API Setu / DigiLocker Instant Verification
                    </p>
                    <p className="text-xs text-slate-500">
                      {isVerifyingApiSetu
                        ? "Contacting API Setu sandbox gateway..."
                        : apiSetuResult
                          ? `Request ID: ${apiSetuResult.requestId} · ${apiSetuResult.provider}`
                          : "Awaiting verification"}
                    </p>
                  </div>
                  {apiSetuResult && (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        apiSetuResult.overallStatus === "ALL_VERIFIED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {apiSetuResult.overallStatus === "ALL_VERIFIED"
                        ? "All Credentials Verified"
                        : "Instant Check Complete"}
                    </span>
                  )}
                </div>

                {apiSetuResult && (
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                    {apiSetuResult.checks.map((check) => (
                      <div
                        key={check.id}
                        className={`rounded-2xl border p-3.5 ${
                          check.verified
                            ? "border-emerald-200 bg-emerald-50/70"
                            : "border-amber-200 bg-amber-50/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800">
                            {check.title}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              check.verified
                                ? "bg-emerald-600 text-white"
                                : "bg-amber-600 text-white"
                            }`}
                          >
                            {check.verified ? "✓ Verified" : check.status}
                          </span>
                        </div>
                        <p className="mt-1 text-[10px] font-semibold text-slate-500">
                          {check.issuer}
                        </p>
                        <p className="mt-1.5 text-[11px] leading-snug text-slate-700">
                          {check.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Accessible Form with Unstandardized Messy Backend IDs + Extended Fields */}
              <form onSubmit={handlePortalSubmit} className="space-y-6 px-6 py-7 sm:px-8">
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="txt_fname_99"
                      className="mb-2 block text-base font-semibold text-slate-800"
                    >
                      Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="txt_fname_99"
                      name="name"
                      type="text"
                      value={portalForm.name}
                      onChange={handlePortalChange}
                      placeholder="Enter your full legal name"
                      className={`w-full rounded-2xl border px-4 py-3.5 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
                        autofillHighlight
                          ? "border-blue-400 bg-blue-50/80"
                          : "border-slate-200 bg-slate-50/60 focus:bg-white"
                      }`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dob_val_abc"
                      className="mb-2 block text-base font-semibold text-slate-800"
                    >
                      Date of Birth <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="dob_val_abc"
                      name="dob"
                      type="date"
                      value={portalForm.dob}
                      onChange={handlePortalChange}
                      className={`w-full rounded-2xl border px-4 py-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
                        autofillHighlight
                          ? "border-blue-400 bg-blue-50/80"
                          : "border-slate-200 bg-slate-50/60 focus:bg-white"
                      }`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="adhr_form_v2"
                      className="mb-2 block text-base font-semibold text-slate-800"
                    >
                      Aadhaar <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="adhr_form_v2"
                      name="aadhaar"
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      value={portalForm.aadhaar}
                      onChange={handlePortalChange}
                      placeholder="12-digit Aadhaar"
                      className={`w-full rounded-2xl border px-4 py-3.5 font-mono text-base text-slate-900 outline-none transition placeholder:font-sans placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
                        autofillHighlight
                          ? "border-blue-400 bg-blue-50/80"
                          : "border-slate-200 bg-slate-50/60 focus:bg-white"
                      }`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pan_field_01"
                      className="mb-2 block text-base font-semibold text-slate-800"
                    >
                      PAN <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="pan_field_01"
                      name="pan"
                      type="text"
                      maxLength={10}
                      value={portalForm.pan}
                      onChange={handlePortalChange}
                      placeholder="ABCDE1234F"
                      className={`w-full rounded-2xl border px-4 py-3.5 font-mono text-base uppercase text-slate-900 outline-none transition placeholder:font-sans placeholder:normal-case placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
                        autofillHighlight
                          ? "border-blue-400 bg-blue-50/80"
                          : "border-slate-200 bg-slate-50/60 focus:bg-white"
                      }`}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal_parent_name"
                      className="mb-2 block text-base font-semibold text-slate-800"
                    >
                      Father&apos;s / Mother&apos;s Name
                    </label>
                    <input
                      id="portal_parent_name"
                      name="parentName"
                      type="text"
                      value={portalForm.parentName}
                      onChange={handlePortalChange}
                      placeholder="Parent / Guardian Name"
                      className={`w-full rounded-2xl border px-4 py-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100 ${
                        autofillHighlight
                          ? "border-blue-400 bg-blue-50/80"
                          : "border-slate-200 bg-slate-50/60 focus:bg-white"
                      }`}
                    />
                  </div>
                </div>

                {/* Pre-Filled Family, Category, Academic & DBT Summary Grid */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Pre-Filled Family, Academic &amp; DBT Bank Details
                  </h2>
                  <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <span className="block text-[11px] text-slate-500">
                        Gender / Category
                      </span>
                      <span className="font-semibold text-slate-800">
                        {portalForm.gender || "—"} / {portalForm.category || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">
                        Domicile / Income
                      </span>
                      <span className="font-semibold text-slate-800">
                        {portalForm.domicileState || "—"} ·{" "}
                        {portalForm.annualIncome ? `₹${portalForm.annualIncome}` : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">
                        DBT Bank / IFSC
                      </span>
                      <span className="font-mono font-semibold text-slate-800">
                        {portalForm.bankAccount || "—"} ({portalForm.ifscCode || "—"})
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">10th Marks</span>
                      <span className="font-semibold text-slate-800">
                        {portalForm.board10th || "—"} · {portalForm.percent10th || "—"}% (
                        {portalForm.year10th || "—"})
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">12th Marks</span>
                      <span className="font-semibold text-slate-800">
                        {portalForm.board12th || "—"} · {portalForm.percent12th || "—"}% (
                        {portalForm.year12th || "—"})
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] text-slate-500">Address</span>
                      <span className="line-clamp-2 font-semibold text-slate-800">
                        {portalForm.address || "—"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pre-Filled Optimized Documents Preview */}
                <div className="rounded-2xl border border-blue-100 bg-sky-50/50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-blue-900">
                      Attached Portal-Optimized Documents
                    </h2>
                    <span className="text-xs font-semibold text-blue-700">
                      {Object.keys(portalDocs || {}).length} Decrypted Attachments
                    </span>
                  </div>

                  {Object.keys(portalDocs || {}).length > 0 ? (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {Object.values(portalDocs).map((doc) => (
                        <div
                          key={doc.key}
                          className="flex items-center gap-3 rounded-xl border border-blue-100 bg-white p-2.5"
                        >
                          <img
                            src={doc.dataUrl}
                            alt={doc.label}
                            className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-slate-800">
                              {doc.label}
                            </p>
                            <span className="mt-1 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              {doc.badgeLabel}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      No documents uploaded in the Vault Locker yet. You can still review and submit demographic fields.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-blue-100 bg-blue-50/60 px-4 py-3.5 text-sm leading-relaxed text-slate-600">
                  <strong className="text-slate-800">Human-in-the-Loop Safety:</strong>{" "}
                  Please verify every field above and enter your OTP on the next step before final submission.
                </div>

                <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setPortalForm(INITIAL_PORTAL);
                      setPortalDocs({});
                      setPortalStatus("");
                    }}
                    className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Clear Form
                  </button>
                  <button
                    type="submit"
                    disabled={isAnchoringPortalTx}
                    className="cursor-pointer rounded-2xl bg-slate-900 px-7 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-200 disabled:bg-slate-500"
                  >
                    {isAnchoringPortalTx ? "Anchoring Proof..." : "Submit Application"}
                  </button>
                </div>

                {portalStatus && (
                  <div
                    role="status"
                    className={`rounded-2xl border px-4 py-3.5 text-sm font-semibold ${
                      portalStatus.startsWith("ERROR:")
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {portalStatus}
                  </div>
                )}
              </form>

              {/* Blockchain Receipt Section at Bottom of Mock Portal */}
              <section
                aria-labelledby="portal-blockchain-receipt-title"
                className="border-t border-blue-100 bg-slate-50/90 px-6 py-6 sm:px-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-xs font-bold text-emerald-700">
                      ⛓
                    </span>
                    <h2
                      id="portal-blockchain-receipt-title"
                      className="text-base font-bold text-slate-800"
                    >
                      Blockchain Receipt
                    </h2>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      portalReceipt
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {portalReceipt ? "Immutable Proof Anchored" : "Awaiting Autofill / Submit Proof"}
                  </span>
                </div>

                {portalReceipt ? (
                  <div className="mt-4 space-y-3">
                    <div className="space-y-2 rounded-2xl border border-emerald-200 bg-white p-4 font-mono text-xs text-slate-700 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 font-sans text-xs">
                        <span className="font-bold text-emerald-800">
                          Official Tamper-Proof Receipt Card
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Masked Citizen ID: {maskSensitiveValue(portalForm.aadhaar, 4)} · PAN:{" "}
                          {maskSensitiveValue(portalForm.pan, 4)}
                        </span>
                      </div>
                      <p className="truncate">
                        <span className="font-sans font-semibold text-slate-900">
                          Transaction Hash:
                        </span>{" "}
                        {portalReceipt.transactionHash}
                      </p>
                      <p className="truncate">
                        <span className="font-sans font-semibold text-slate-900">
                          Form Data + Timestamp SHA-256:
                        </span>{" "}
                        {portalReceipt.formDataHash}
                      </p>
                      <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-[11px] text-slate-500">
                        <span>
                          <strong className="font-sans text-slate-700">Network:</strong>{" "}
                          {portalReceipt.network}
                        </span>
                        <span>
                          <strong className="font-sans text-slate-700">Block:</strong> #
                          {portalReceipt.blockNumber}
                        </span>
                        <span>
                          <strong className="font-sans text-slate-700">API Setu ID:</strong>{" "}
                          {apiSetuResult?.requestId || "Verified"}
                        </span>
                        <span>
                          <strong className="font-sans text-slate-700">Timestamp:</strong>{" "}
                          {portalReceipt.timestamp}
                        </span>
                      </div>
                    </div>

                    <div className="print:hidden flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadOfficialReceiptPdf({
                            receipt: portalReceipt,
                            portalForm,
                            apiSetuResult,
                            selectedService,
                          })
                        }
                        className="cursor-pointer rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800"
                      >
                        {t.portal.downloadPdf}
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                      >
                        {t.portal.printReceipt}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowVerifyModal(true)}
                        className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                      >
                        {t.verifyReceipt}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    Click <strong>⚡ SecureAssist Autofill</strong> or <strong>Submit Application</strong> to hash your form data with a timestamp and record an immutable Transaction Hash on Polygon Testnet.
                  </p>
                )}
              </section>

              {/* Collapsible Live 3-Layer Security Inspector */}
              <SecurityAuditDrawer
                encryptedCiphertext={encryptedData}
                apiSetuResult={apiSetuResult}
                polygonReceipt={portalReceipt}
                isVaultUnlocked={isVaultUnlocked}
                autoLockSeconds={autoLockSeconds}
                onImportVaultBackup={({ rawEnvelope, parsedProfile }) => {
                  const normalizedVault = {
                    ...INITIAL_VAULT,
                    ...parsedProfile,
                    documents: parsedProfile?.documents || {},
                  };
                  setEncryptedData(rawEnvelope);
                  setVaultSuccess(true);
                  setEligibilityProfile(normalizedVault);
                  setDecryptedVault(normalizedVault);
                  setPortalForm(mapVaultToPortalForm(normalizedVault));
                  setPortalDocs(normalizedVault.documents);
                }}
              />
            </div>
          </div>

          {/* Green Polygon Testnet Transaction Confirmation Popup */}
          {portalTxPopup && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="polygon-tx-popup-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-sm"
            >
              <div className="w-full max-w-md rounded-3xl border border-emerald-300 bg-emerald-50 p-6 text-emerald-950 shadow-2xl">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-lg text-white shadow-sm">
                    ✓
                  </span>
                  <h3
                    id="polygon-tx-popup-title"
                    className="text-lg font-bold text-emerald-900"
                  >
                    ✅ Transaction Confirmed on Polygon Testnet
                  </h3>
                </div>

                <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-3.5 font-mono text-xs text-slate-700">
                  <p className="font-sans text-[11px] font-bold uppercase tracking-wide text-emerald-700">
                    Transaction Hash
                  </p>
                  <p className="mt-1 break-all text-slate-900">
                    {portalTxPopup.transactionHash}
                  </p>
                  <p className="mt-2.5 font-sans text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    SHA-256 Proof (Form + Timestamp)
                  </p>
                  <p className="mt-1 break-all text-[11px] text-slate-600">
                    {portalTxPopup.formDataHash}
                  </p>
                </div>

                <div className="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      downloadOfficialReceiptPdf({
                        receipt: portalTxPopup,
                        portalForm,
                        apiSetuResult,
                        selectedService,
                      })
                    }
                    className="w-full cursor-pointer rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
                  >
                    {t.portal.downloadPdf}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalTxPopup(null)}
                    autoFocus
                    className="w-full cursor-pointer rounded-2xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"
                  >
                    View Form &amp; Blockchain Receipt
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Smooth Modern Success Toast Notification (shared across Vault, Dashboard, Portal) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="print:hidden fixed bottom-6 right-6 z-50 flex max-w-md items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-5 py-4 text-slate-900 shadow-2xl shadow-emerald-950/15 ring-1 ring-emerald-500/20 transition-all duration-300"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
            ✓
          </span>
          <p className="text-sm font-semibold text-slate-800">{toastMessage}</p>
          <button
            type="button"
            onClick={() => setToastMessage("")}
            aria-label="Dismiss notification"
            className="ml-2 cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>
      )}

      {/* VERIFY RECEIPT INTEGRITY MODAL */}
      <ReceiptVerifierModal
        open={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
        ledgerRecords={ledgerRecords}
      />

      {/* ANTI-SHOULDER-SURFING PRIVACY SHIELD (visibilitychange) */}
      {isScreenBlurred && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-shield-title"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 px-4 backdrop-blur-2xl"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-700 bg-slate-900 p-7 text-center text-white shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/40">
              🛡️
            </div>
            <h2 id="privacy-shield-title" className="text-lg font-bold">
              Privacy Shield Active
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Sensitive citizen fields were automatically masked when you switched tabs or minimized the browser window.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={dismissScreenBlur}
                className="cursor-pointer rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
              >
                Resume & Reveal Screen
              </button>
              <button
                type="button"
                onClick={() => {
                  dismissScreenBlur();
                  handleWipeLocalSession();
                }}
                className="cursor-pointer rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-rose-500/20"
              >
                Wipe Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIMULATED METAMASK TRANSACTION POPUP */}
      {pendingTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="metamask-tx-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-100 text-sm">
                  🦊
                </span>
                <span id="metamask-tx-title" className="text-sm font-bold text-slate-900">
                  MetaMask Signature Request (Simulated)
                </span>
              </div>
              <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-800">
                Polygon Amoy
              </span>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px]">
                <p className="truncate">
                  <span className="font-semibold text-slate-900">Signer:</span>{" "}
                  {pendingTx.signerAddress}
                </p>
                <p className="mt-1 truncate">
                  <span className="font-semibold text-slate-900">Contract:</span>{" "}
                  {MOCK_CONTRACT_ADDRESS}
                </p>
                <p className="mt-1">
                  <span className="font-semibold text-slate-900">Method:</span>{" "}
                  storeIdentityHash(bytes32)
                </p>
                <p className="mt-1 truncate">
                  <span className="font-semibold text-slate-900">SHA-256 Hash:</span>{" "}
                  {pendingTx.sha256Hash}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                <span className="font-semibold text-slate-600">Estimated Gas Fee</span>
                <span className="font-mono font-bold text-slate-900">0.00042 POL</span>
              </div>

              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isMiningTx}
                  onClick={() => setPendingTx(null)}
                  className="w-1/2 cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  type="button"
                  disabled={isMiningTx}
                  onClick={handleConfirmMetaMaskTx}
                  className="flex w-1/2 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:bg-blue-400"
                >
                  {isMiningTx ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Confirming...
                    </>
                  ) : (
                    "Confirm"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PASSPHRASE PROMPT MODAL */}
      {showPassphraseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sa-decrypt-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleDecryptAndOpenPortal}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 text-blue-700">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h3 id="sa-decrypt-title" className="mt-4 text-lg font-bold text-slate-900">
              Enter Decryption Passphrase
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {passphraseIntent === "eligibility"
                ? "Unlock your AES-256 vault in volatile memory to run real-time scheme eligibility matching."
                : pendingServiceCard
                  ? `Unlock your AES-256 vault to open and autofill ${pendingServiceCard.title}.`
                  : "SecureAssist will verify blockchain integrity and decrypt your AES-256 vault."}
            </p>

            <input
              type="password"
              value={decryptPassphrase}
              onChange={(e) => {
                setDecryptPassphrase(e.target.value);
                if (decryptError) setDecryptError("");
              }}
              placeholder="Enter passphrase"
              autoFocus
              className="mt-4 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
            />

            {decryptError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-rose-600">
                {decryptError}
              </p>
            )}

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowPassphraseModal(false);
                  setDecryptPassphrase("");
                  setDecryptError("");
                  setPendingServiceCard(null);
                }}
                className="w-1/2 cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="w-1/2 cursor-pointer rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                Decrypt &amp; Open
              </button>
            </div>
          </form>
        </div>
      )}

      {/* POST-AUTOFILL / INTEGRITY ALERT DIALOG */}
      {alertModal && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="sa-alert-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full text-lg font-bold ${
                alertModal.tone === "success"
                  ? "bg-emerald-100 text-emerald-700"
                  : alertModal.tone === "error"
                    ? "bg-rose-100 text-rose-700"
                    : "bg-amber-100 text-amber-700"
              }`}
            >
              {alertModal.tone === "success" ? "✓" : "!"}
            </div>
            <h3 id="sa-alert-title" className="mt-4 text-lg font-bold text-slate-900">
              {alertModal.title}
            </h3>
            <p
              className={`mt-1.5 text-sm leading-relaxed ${
                alertModal.tone === "error"
                  ? "font-semibold text-rose-700"
                  : "text-slate-600"
              }`}
            >
              {alertModal.message}
            </p>
            <button
              type="button"
              onClick={() => setAlertModal(null)}
              autoFocus
              className="mt-5 w-full cursor-pointer rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
