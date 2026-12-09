import CryptoJS from "crypto-js";

export const STORAGE_ENCRYPTED_KEY = "secureAssist.encryptedVault";
export const BROWSER_QUOTA_BYTES = 5 * 1024 * 1024; // ~5MB browser localStorage quota
export const KDF_ITERATIONS = 100000;
const SALT_BYTES = 16; // 128-bit salt
const IV_BYTES = 16; // 128-bit IV
const MASTER_KEY_WORDS = 512 / 32; // 512 bits split into 256-bit encKey + 256-bit macKey

/**
 * Constant-time string comparison to prevent timing side-channel attacks
 * during HMAC-SHA256 verification.
 */
function constantTimeEqual(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  let diff = strA.length ^ strB.length;
  const maxLen = Math.max(strA.length, strB.length);
  for (let i = 0; i < maxLen; i += 1) {
    const charA = i < strA.length ? strA.charCodeAt(i) : 0;
    const charB = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= charA ^ charB;
  }
  return diff === 0;
}

/**
 * Derives separate 256-bit AES encryption and HMAC authentication keys
 * from a user passphrase and 128-bit salt using PBKDF2-HMAC-SHA256.
 */
function deriveKeys(passphrase, saltWordArray, iterations = KDF_ITERATIONS) {
  const masterKey = CryptoJS.PBKDF2(String(passphrase), saltWordArray, {
    keySize: MASTER_KEY_WORDS,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  });

  const encKey = CryptoJS.lib.WordArray.create(masterKey.words.slice(0, 8), 32);
  const macKey = CryptoJS.lib.WordArray.create(masterKey.words.slice(8, 16), 32);

  return { encKey, macKey };
}

function computeEnvelopeMac(saltHex, ivHex, ciphertextBase64, macKey) {
  const macInput = `${saltHex}:${ivHex}:${ciphertextBase64}`;
  return CryptoJS.HmacSHA256(macInput, macKey).toString(CryptoJS.enc.Hex);
}

/**
 * Encrypts a JSON-serializable Vault payload using:
 * - PBKDF2-HMAC-SHA256 (100,000 iterations, random 128-bit salt)
 * - AES-256-CBC (random 128-bit IV)
 * - Encrypt-then-MAC (HMAC-SHA256 over salt + iv + ciphertext)
 */
export function encryptVaultPayload(profileData, passphrase) {
  if (!passphrase || !String(passphrase).trim()) {
    throw new Error("A non-empty passphrase is required for encryption.");
  }

  const salt = CryptoJS.lib.WordArray.random(SALT_BYTES);
  const iv = CryptoJS.lib.WordArray.random(IV_BYTES);
  const saltHex = salt.toString(CryptoJS.enc.Hex);
  const ivHex = iv.toString(CryptoJS.enc.Hex);

  const { encKey, macKey } = deriveKeys(passphrase, salt, KDF_ITERATIONS);

  const jsonPayload = JSON.stringify(profileData);
  const encrypted = CryptoJS.AES.encrypt(jsonPayload, encKey, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  const ciphertext = encrypted.ciphertext.toString(CryptoJS.enc.Base64);
  const mac = computeEnvelopeMac(saltHex, ivHex, ciphertext, macKey);

  return JSON.stringify({
    version: 2,
    kdf: "PBKDF2-HMAC-SHA256",
    kdfIterations: KDF_ITERATIONS,
    cipher: "AES-256-CBC",
    macAlgo: "HMAC-SHA256",
    salt: saltHex,
    iv: ivHex,
    ciphertext,
    mac,
  });
}

/**
 * Verifies the Encrypt-then-MAC tag in constant time BEFORE decrypting.
 * Throws "TAMPERING_DETECTED" if the envelope is malformed or the MAC fails.
 */
export function decryptVaultPayload(encryptedEnvelopeString, passphrase) {
  if (!encryptedEnvelopeString || !passphrase) {
    throw new Error("Passphrase and encrypted vault payload are required.");
  }

  let envelope;
  try {
    envelope = JSON.parse(encryptedEnvelopeString);
  } catch {
    throw new Error("TAMPERING_DETECTED");
  }

  if (
    !envelope ||
    typeof envelope !== "object" ||
    !envelope.salt ||
    !envelope.iv ||
    !envelope.ciphertext ||
    !envelope.mac
  ) {
    throw new Error("TAMPERING_DETECTED");
  }

  const iterations = Number(envelope.kdfIterations) || KDF_ITERATIONS;
  const saltWordArray = CryptoJS.enc.Hex.parse(envelope.salt);
  const ivWordArray = CryptoJS.enc.Hex.parse(envelope.iv);

  const { encKey, macKey } = deriveKeys(passphrase, saltWordArray, iterations);
  const expectedMac = computeEnvelopeMac(
    envelope.salt,
    envelope.iv,
    envelope.ciphertext,
    macKey,
  );

  if (!constantTimeEqual(expectedMac, envelope.mac)) {
    throw new Error("TAMPERING_DETECTED");
  }

  const cipherParams = CryptoJS.lib.CipherParams.create({
    ciphertext: CryptoJS.enc.Base64.parse(envelope.ciphertext),
  });

  const decrypted = CryptoJS.AES.decrypt(cipherParams, encKey, {
    iv: ivWordArray,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });

  const decryptedText = decrypted.toString(CryptoJS.enc.Utf8);
  if (!decryptedText) {
    throw new Error("Incorrect passphrase. Decryption failed.");
  }

  const parsed = JSON.parse(decryptedText);
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Decrypted payload is invalid.");
  }

  return { parsed, decryptedText, envelope };
}

/**
 * Generates a 0x-prefixed SHA-256 digest for integrity checks.
 */
export function sha256Hex(raw) {
  return `0x${CryptoJS.SHA256(String(raw || "")).toString(CryptoJS.enc.Hex)}`;
}

/**
 * Extracts non-sensitive cryptographic envelope metadata for the Security Inspector.
 */
export function inspectCipherEnvelope(encryptedEnvelopeString) {
  if (!encryptedEnvelopeString) return null;
  try {
    const env = JSON.parse(encryptedEnvelopeString);
    return {
      version: env.version || 2,
      kdf: env.kdf || "PBKDF2-HMAC-SHA256",
      kdfIterations: env.kdfIterations || KDF_ITERATIONS,
      cipher: env.cipher || "AES-256-CBC",
      macAlgo: env.macAlgo || "HMAC-SHA256",
      salt: env.salt || "",
      iv: env.iv || "",
      mac: env.mac || "",
      ciphertextLength: String(env.ciphertext || "").length,
      ciphertextPreview: String(env.ciphertext || "").slice(0, 140),
    };
  } catch {
    return null;
  }
}

function isQuotaExceededError(err) {
  if (!err || typeof err !== "object") return false;
  return (
    err.name === "QuotaExceededError" ||
    err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    err.code === 22 ||
    err.code === 1014
  );
}

/**
 * Safely writes to localStorage with explicit QuotaExceededError handling (~5MB limit).
 */
export function safeSetLocalStorageItem(key, value) {
  if (typeof window === "undefined") {
    throw new Error("localStorage is only available in the browser.");
  }

  try {
    window.localStorage.setItem(key, value);
  } catch (err) {
    if (isQuotaExceededError(err) || err instanceof DOMException) {
      throw new Error(
        "Browser storage quota (~5MB limit) is full. Export a .secvault backup first or compress/remove large uploaded documents before saving.",
      );
    }
    throw new Error(
      err?.message || "Failed to persist encrypted data to browser localStorage.",
    );
  }
}

/**
 * Returns the current encrypted vault payload size in KB and percentage of the 5MB quota.
 */
export function getVaultStorageUsage(encryptedOverride = "") {
  let raw = encryptedOverride;
  if (!raw && typeof window !== "undefined") {
    try {
      raw = window.localStorage.getItem(STORAGE_ENCRYPTED_KEY) || "";
    } catch {
      raw = "";
    }
  }

  const bytes = new Blob([String(raw || "")]).size;
  const sizeKB = Number((bytes / 1024).toFixed(1));
  const quotaKB = Math.round(BROWSER_QUOTA_BYTES / 1024);
  const percentUsed = Math.min(
    100,
    Number(((bytes / BROWSER_QUOTA_BYTES) * 100).toFixed(2)),
  );

  return {
    bytes,
    sizeKB,
    quotaKB,
    percentUsed,
  };
}

function validateEnvelopeStructure(envelope) {
  return Boolean(
    envelope &&
      typeof envelope === "object" &&
      envelope.version === 2 &&
      typeof envelope.salt === "string" &&
      envelope.salt.length > 0 &&
      typeof envelope.iv === "string" &&
      envelope.iv.length > 0 &&
      typeof envelope.ciphertext === "string" &&
      envelope.ciphertext.length > 0 &&
      typeof envelope.mac === "string" &&
      envelope.mac.length > 0 &&
      Number(envelope.kdfIterations) >= 100000,
  );
}

/**
 * Exports ONLY the already-encrypted v2 ciphertext envelope (zero plaintext PII)
 * as a portable `secureassist-backup-YYYY-MM-DD.secvault` file.
 */
export function exportEncryptedVaultEnvelope(encryptedOverride = "") {
  if (typeof window === "undefined") {
    throw new Error("Vault export is only supported in the browser.");
  }

  const rawEnvelope =
    encryptedOverride || window.localStorage.getItem(STORAGE_ENCRYPTED_KEY) || "";
  if (!rawEnvelope) {
    throw new Error("No encrypted Vault found in localStorage to export.");
  }

  let parsedEnvelope;
  try {
    parsedEnvelope = JSON.parse(rawEnvelope);
  } catch {
    throw new Error("Stored Vault is not a valid v2 encrypted envelope.");
  }

  if (!validateEnvelopeStructure(parsedEnvelope)) {
    throw new Error(
      "Stored Vault failed v2 schema validation. Re-save your Vault before exporting.",
    );
  }

  const backupBundle = {
    app: "SecureAssist",
    formatVersion: 2,
    exportedAt: new Date().toISOString(),
    envelope: parsedEnvelope,
  };

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `secureassist-backup-${dateStamp}.secvault`;
  const blob = new Blob([JSON.stringify(backupBundle, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);

  return { fileName, exportedAt: backupBundle.exportedAt };
}

/**
 * Parses a `.secvault` backup file, validates its v2 schema, verifies the
 * constant-time HMAC-SHA256 tag and PBKDF2/AES-256-CBC decryption BEFORE
 * persisting anything to localStorage.
 */
export function importEncryptedVaultEnvelope(fileText, passphrase) {
  if (!fileText || !String(fileText).trim()) {
    throw new Error("Selected .secvault file is empty.");
  }
  if (!passphrase || !String(passphrase).trim()) {
    throw new Error("Enter the Vault passphrase to verify and import this backup.");
  }

  let bundle;
  try {
    bundle = JSON.parse(String(fileText));
  } catch {
    throw new Error("Invalid .secvault file: malformed JSON.");
  }

  const candidateEnvelope =
    bundle?.app === "SecureAssist" && bundle?.envelope
      ? bundle.envelope
      : bundle;

  if (!validateEnvelopeStructure(candidateEnvelope)) {
    throw new Error(
      "Invalid .secvault schema: expected SecureAssist v2 encrypted envelope with salt, iv, ciphertext, mac, and kdfIterations >= 100000.",
    );
  }

  const rawEnvelope = JSON.stringify(candidateEnvelope);

  // Verify constant-time HMAC-SHA256 & decrypt BEFORE overwriting localStorage
  const { parsed } = decryptVaultPayload(rawEnvelope, passphrase);

  safeSetLocalStorageItem(STORAGE_ENCRYPTED_KEY, rawEnvelope);

  return {
    rawEnvelope,
    parsedProfile: parsed,
    exportedAt: bundle?.exportedAt || null,
  };
}
