"use client";

import React, { useEffect, useRef, useState } from "react";
import CryptoJS from "crypto-js";
import { Interface, Wallet, keccak256, toUtf8Bytes } from "ethers";

const STORAGE_ENCRYPTED_KEY = "secureAssist.encryptedVault";
const STORAGE_RECEIPT_KEY = "secureAssist.blockchainReceipt";
const MOCK_CONTRACT_ADDRESS = "0x71C9A84F3E12b409D8f21A6E5C03b981F44d9A4F";

const IDENTITY_REGISTRY_ABI = [
  "function storeIdentityHash(bytes32 dataHash) external",
  "function verifyIdentityHash(address owner, bytes32 dataHash) external view returns (bool)",
  "event IdentityHashStored(address indexed owner, bytes32 indexed dataHash, uint256 timestamp)",
];

const GOVERNMENT_SERVICES = [
  {
    id: "ncs",
    title: "NCS Job Application",
    subtitle: "Employment exchange & national career seeker registration",
    ministry: "Ministry of Labour & Employment",
    portalTitle: "National Career Service - Registration Form",
    formCode: "PART A: APPLICANT IDENTITY PARTICULARS (FORM NCS-REG-2009)",
    badge: "Employment",
  },
  {
    id: "eshram",
    title: "e-Shram Registration",
    subtitle: "National database registration for unorganised sector workers",
    ministry: "Ministry of Labour & Employment",
    portalTitle: "e-Shram - Unorganised Worker Registration Form",
    formCode: "PART A: WORKER KYC & UAN LINKING (FORM ESHRAM-UWS-2021)",
    badge: "Welfare",
  },
  {
    id: "voter",
    title: "Voter ID Application",
    subtitle: "New elector enrollment & constituency photo ID request",
    ministry: "Election Commission of India",
    portalTitle: "National Voters' Service Portal - Form 6 Application",
    formCode: "PART A: ELECTOR PERSONAL DETAILS (FORM-6 / NVSP-2009)",
    badge: "Identity",
  },
];

const INITIAL_VAULT = {
  fullName: "",
  dob: "",
  aadhaar: "",
  pan: "",
};

const INITIAL_PORTAL = {
  name: "",
  dob: "",
  aadhaar: "",
  pan: "",
};

/**
 * 1. Cryptography (AES-256):
 * Encrypts the user's profile JSON using AES-256 and the user's Passphrase.
 */
function encryptProfileAES256(profileData, passphrase) {
  const jsonPayload = JSON.stringify(profileData);
  return CryptoJS.AES.encrypt(jsonPayload, passphrase).toString();
}

/**
 * Decrypts AES-256 ciphertext back into the profile JSON object.
 */
function decryptProfileAES256(encryptedString, passphrase) {
  const bytes = CryptoJS.AES.decrypt(encryptedString, passphrase);
  const decryptedText = bytes.toString(CryptoJS.enc.Utf8);
  if (!decryptedText) {
    throw new Error("Incorrect passphrase. Decryption failed.");
  }
  const parsed = JSON.parse(decryptedText);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Decrypted payload is invalid.");
  }
  return { parsed, decryptedText };
}

/**
 * 2. Blockchain Hashing (Proof of Integrity):
 * Generates a 0x-prefixed bytes32 SHA-256 hash of the provided string.
 */
function generateSHA256Hash(data) {
  return `0x${CryptoJS.SHA256(data).toString(CryptoJS.enc.Hex)}`;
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
  // Active View: "profile" -> "dashboard" -> "portal"
  const [view, setView] = useState("profile");
  const [selectedService, setSelectedService] = useState(GOVERNMENT_SERVICES[0]);

  // SecureAssist Vault state (plaintext is never persisted to localStorage)
  const [vaultInput, setVaultInput] = useState(INITIAL_VAULT);
  const [passphrase, setPassphrase] = useState("");
  const [encryptedData, setEncryptedData] = useState("");
  const [onChainRecord, setOnChainRecord] = useState(null);
  const [vaultError, setVaultError] = useState("");
  const [vaultSuccess, setVaultSuccess] = useState(false);

  // Simulated MetaMask transaction modal state
  const [pendingTx, setPendingTx] = useState(null);
  const [isMiningTx, setIsMiningTx] = useState(false);

  // Decrypted profile held temporarily in memory only for the active Mock Portal session
  const [decryptedVault, setDecryptedVault] = useState(null);

  // Mock Portal state
  const [portalForm, setPortalForm] = useState(INITIAL_PORTAL);
  const [portalStatus, setPortalStatus] = useState("");
  const [autofillHighlight, setAutofillHighlight] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [isAnchoringPortalTx, setIsAnchoringPortalTx] = useState(false);
  const [portalReceipt, setPortalReceipt] = useState(null);
  const [portalTxPopup, setPortalTxPopup] = useState(null);

  // Passphrase Prompt Modal & Alert Modal state
  const [pendingServiceCard, setPendingServiceCard] = useState(null);
  const [showPassphraseModal, setShowPassphraseModal] = useState(false);
  const [decryptPassphrase, setDecryptPassphrase] = useState("");
  const [decryptError, setDecryptError] = useState("");
  const [alertModal, setAlertModal] = useState(null);

  const highlightTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    // Load ONLY the AES-256 encrypted string and blockchain receipt from localStorage
    try {
      const storedCipher = window.localStorage.getItem(STORAGE_ENCRYPTED_KEY);
      const storedReceipt = window.localStorage.getItem(STORAGE_RECEIPT_KEY);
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
    }

    setVaultInput((prev) => ({ ...prev, [name]: nextValue }));
    if (vaultError) setVaultError("");
  }

  function handlePrepareSave(e) {
    e.preventDefault();
    setVaultError("");

    const hasProfileData = Object.values(vaultInput).some((v) => v.trim() !== "");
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
      window.localStorage.setItem(STORAGE_ENCRYPTED_KEY, pendingTx.ciphertext);
      window.localStorage.setItem(STORAGE_RECEIPT_KEY, JSON.stringify(receipt));

      setEncryptedData(pendingTx.ciphertext);
      setOnChainRecord(receipt);
      setVaultSuccess(true);
      setPendingTx(null);

      // Clear plaintext inputs from memory and transition to Services Dashboard
      setVaultInput(INITIAL_VAULT);
      setPassphrase("");
      setView("dashboard");
    } catch (err) {
      setVaultError(err?.message || "Simulated blockchain transaction failed.");
    } finally {
      setIsMiningTx(false);
    }
  }

  function handleResetVault() {
    window.localStorage.removeItem(STORAGE_ENCRYPTED_KEY);
    window.localStorage.removeItem(STORAGE_RECEIPT_KEY);
    setEncryptedData("");
    setOnChainRecord(null);
    setVaultSuccess(false);
    setVaultInput(INITIAL_VAULT);
    setPassphrase("");
    setDecryptedVault(null);
    setPortalForm(INITIAL_PORTAL);
    setPortalStatus("");
    setToastMessage("");
    setPortalReceipt(null);
    setPortalTxPopup(null);
    setIsAnchoringPortalTx(false);
    setView("profile");
  }

  function handleSimulateTampering() {
    if (!encryptedData) return;
    const tampered =
      encryptedData.slice(0, -1) + (encryptedData.endsWith("A") ? "B" : "A");
    window.localStorage.setItem(STORAGE_ENCRYPTED_KEY, tampered);
    setEncryptedData(tampered);
    setAlertModal({
      tone: "warning",
      title: "Encrypted Vault Tampered (Simulation)",
      message:
        "1 character of the stored AES-256 ciphertext was altered. Click any service card to verify that blockchain integrity protection blocks autofill.",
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

    setPendingServiceCard(service);
    setDecryptPassphrase("");
    setDecryptError("");
    setShowPassphraseModal(true);
  }

  function handleOpenPortalAutofillPrompt() {
    setPendingServiceCard(selectedService);
    setDecryptPassphrase("");
    setDecryptError("");
    setShowPassphraseModal(true);
  }

  /**
   * 4. Verification Check + Decrypt + Move to Mock Portal:
   * Verifies stored encrypted data against the on-chain SHA-256 hash,
   * decrypts with AES-256 using the user's Passphrase, stores decrypted data
   * for the portal session, and transitions to the Mock Portal view.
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

      if (pendingServiceCard) {
        setSelectedService(pendingServiceCard);
      }

      setDecryptedVault({
        fullName: parsed.fullName || "",
        dob: parsed.dob || "",
        aadhaar: parsed.aadhaar || "",
        pan: parsed.pan || "",
      });
      setPortalForm(INITIAL_PORTAL);
      setPortalStatus("");
      setToastMessage("");
      setPortalReceipt(null);
      setPortalTxPopup(null);
      setIsAnchoringPortalTx(false);
      setShowPassphraseModal(false);
      setDecryptPassphrase("");
      setPendingServiceCard(null);
      setView("portal");
    } catch (err) {
      if (err?.message === "Data Integrity Compromised!") {
        setShowPassphraseModal(false);
        setDecryptPassphrase("");
        setPendingServiceCard(null);
        setAlertModal({
          tone: "error",
          title: "Verification Failed",
          message: "Data Integrity Compromised!",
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

    const filledForm = {
      name: decryptedVault.fullName || "",
      dob: decryptedVault.dob || "",
      aadhaar: decryptedVault.aadhaar || "",
      pan: decryptedVault.pan || "",
    };

    // Inject decrypted user data into the messy backend-ID inputs
    setPortalForm(filledForm);
    setPortalStatus("");
    setAutofillHighlight(true);
    setIsAnchoringPortalTx(true);

    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setAutofillHighlight(false), 1500);

    try {
      // 1. Generate SHA-256 hash of the current form data + timestamp
      const timestamp = new Date().toISOString();
      const formSnapshotWithTimestamp = JSON.stringify({
        service: selectedService.id,
        ...filledForm,
        timestamp,
      });
      const formDataHash = generateSHA256Hash(formSnapshotWithTimestamp);

      // 2. Simulate Polygon Testnet transaction via ethers.js
      const portalSigner = Wallet.createRandom().address;
      const receipt = await simulateStoreHashOnBlockchain(formDataHash, portalSigner);
      const fullReceipt = {
        ...receipt,
        network: "Polygon Testnet (Amoy Simulated)",
        serviceTitle: selectedService.title,
        formDataHash,
        timestamp,
      };

      setPortalReceipt(fullReceipt);
      setPortalTxPopup(fullReceipt);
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

  function handlePortalSubmit(e) {
    e.preventDefault();
    const { name, dob, aadhaar, pan } = portalForm;

    if (!name.trim() || !dob.trim() || !aadhaar.trim() || !pan.trim()) {
      setPortalStatus("ERROR: Please complete all mandatory (*) fields before submitting.");
      return;
    }

    setPortalStatus(
      `Application received for ${name} (PAN: ${pan}) on ${selectedService.title}. Please complete manual OTP verification on portal.`,
    );
  }

  return (
    <div className="min-h-screen w-full">
      {/* VIEW 1 & VIEW 2: SecureAssist Profile Vault / Services Dashboard */}
      {view !== "portal" ? (
        <main className="relative flex min-h-screen w-full flex-col justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 px-6 py-12 text-white">
          <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="pointer-events-none absolute bottom-10 right-0 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />

          {view === "profile" ? (
            /* ── VIEW 1: PROFILE FORM ───────────────────────────────────── */
            <div className="relative mx-auto w-full max-w-lg">
              <div className="flex items-center gap-3.5">
                <ShieldLogo />
                <div>
                  <span className="inline-block rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-blue-200 ring-1 ring-blue-400/30">
                    AES-256 + SHA-256 + Ethers.js
                  </span>
                  <h1 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                    SecureAssist Profile Vault
                  </h1>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Plaintext is never saved to localStorage. Fill your details and set a Passphrase to encrypt with AES-256 and unlock the Government Services Dashboard.
              </p>

              <form
                onSubmit={handlePrepareSave}
                className="mt-6 rounded-2xl border border-white/10 bg-white/95 p-6 text-slate-900 shadow-2xl"
              >
                <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
                    Identity Details
                  </h2>
                  <span className="flex items-center gap-1.5 text-xs font-medium text-blue-700">
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                    Encrypted Storage Only
                  </span>
                </div>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="sa_full_name"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Full Name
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
                        Date of Birth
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
                        PAN Number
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
                      Aadhaar Number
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

                  <div>
                    <label
                      htmlFor="sa_passphrase"
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600"
                    >
                      Passphrase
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
                  Save
                </button>
              </form>
            </div>
          ) : (
            /* ── VIEW 2: SERVICES DASHBOARD ─────────────────────────────── */
            <div className="relative mx-auto w-full max-w-5xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <ShieldLogo />
                  <div>
                    <span className="inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-200 ring-1 ring-emerald-400/30">
                      Vault Locked · AES-256 Encrypted
                    </span>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      Services Dashboard
                    </h1>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleResetVault}
                  className="cursor-pointer self-start rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20 sm:self-auto"
                >
                  Update / Reset Vault
                </button>
              </div>

              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
                Select a government portal below. You will be prompted for your decryption Passphrase to verify blockchain integrity and autofill the target portal.
              </p>

              {/* 3 Large Clickable Service Cards */}
              <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
                {GOVERNMENT_SERVICES.map((service) => (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => handleCardClick(service)}
                    className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-white/15 bg-white/95 p-6 text-left text-slate-900 shadow-2xl transition hover:-translate-y-1 hover:border-blue-400 hover:shadow-blue-950/50 focus:outline-none focus:ring-4 focus:ring-blue-400/40"
                  >
                    <div>
                      <div className="flex items-center justify-between">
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

                      <h2 className="mt-5 text-lg font-bold text-slate-900 group-hover:text-blue-700">
                        {service.title}
                      </h2>
                      <p className="mt-1.5 text-xs font-semibold text-blue-700">
                        {service.ministry}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        {service.subtitle}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-bold text-blue-600">
                      <span>Unlock &amp; Autofill</span>
                      <span className="transition group-hover:translate-x-1">→</span>
                    </div>
                  </button>
                ))}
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
        /* ── VIEW 3: CLEAN, ACCESSIBLE MOCK PORTAL ──────────────────────── */
        <div className="min-h-screen w-full bg-gradient-to-b from-sky-50 via-blue-50/60 to-white px-4 py-8 text-slate-800 sm:px-8">
          <div className="mx-auto max-w-2xl">
            {/* Top Navigation Bar */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDecryptedVault(null);
                  setPortalForm(INITIAL_PORTAL);
                  setPortalStatus("");
                  setToastMessage("");
                  setPortalReceipt(null);
                  setPortalTxPopup(null);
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
                Vault Unlocked · {selectedService.badge}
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
                  Review your information calmly. You can autofill verified details with one click and complete OTP verification manually.
                </p>
              </div>

              {/* Prominent Friendly Autofill Button at Top of Form */}
              <div className="border-b border-blue-100 bg-sky-50/70 px-6 py-5 sm:px-8">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Ready to fill from your unlocked vault
                    </p>
                    <p className="text-xs text-slate-500">
                      Maps decrypted data cleanly into legacy portal fields.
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

              {/* Accessible Form with Unstandardized Messy Backend IDs */}
              <form onSubmit={handlePortalSubmit} className="space-y-6 px-6 py-7 sm:px-8">
                <div>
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

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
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
                      setPortalStatus("");
                    }}
                    className="cursor-pointer rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    Clear Form
                  </button>
                  <button
                    type="submit"
                    className="cursor-pointer rounded-2xl bg-slate-900 px-7 py-3.5 text-base font-bold text-white shadow-md transition hover:bg-slate-800 focus:outline-none focus:ring-4 focus:ring-slate-200"
                  >
                    Submit Application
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
                    {portalReceipt ? "Immutable Proof Anchored" : "Awaiting Autofill Proof"}
                  </span>
                </div>

                {portalReceipt ? (
                  <div className="mt-4 space-y-2 rounded-2xl border border-emerald-200 bg-white p-4 font-mono text-xs text-slate-700 shadow-sm">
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
                        <strong className="font-sans text-slate-700">Timestamp:</strong>{" "}
                        {portalReceipt.timestamp}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-slate-500">
                    Click <strong>⚡ SecureAssist Autofill</strong> above to hash your form data with a timestamp and record an immutable Transaction Hash on Polygon Testnet.
                  </p>
                )}
              </section>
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

                <button
                  type="button"
                  onClick={() => setPortalTxPopup(null)}
                  autoFocus
                  className="mt-5 w-full cursor-pointer rounded-2xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"
                >
                  View Form &amp; Blockchain Receipt
                </button>
              </div>
            </div>
          )}

          {/* Smooth Modern Success Toast Notification */}
          {toastMessage && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-6 right-6 z-50 flex max-w-md items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-5 py-4 text-slate-900 shadow-2xl shadow-emerald-950/15 ring-1 ring-emerald-500/20 transition-all duration-300"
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
              {pendingServiceCard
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
