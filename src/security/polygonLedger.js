import CryptoJS from "crypto-js";
import { Interface, keccak256, toUtf8Bytes } from "ethers";

export const MOCK_CONTRACT_ADDRESS = "0x71C9A84F3E12b409D8f21A6E5C03b981F44d9A4F";

export const IDENTITY_REGISTRY_ABI = [
  "function storeIdentityHash(bytes32 dataHash) external",
  "function verifyIdentityHash(address owner, bytes32 dataHash) external view returns (bool)",
  "event IdentityHashStored(address indexed owner, bytes32 indexed dataHash, uint256 timestamp)",
];

/**
 * Generates a cryptographically random 256-bit Submission Nonce (hex).
 */
export function generateSubmissionNonce() {
  return CryptoJS.lib.WordArray.random(32).toString(CryptoJS.enc.Hex);
}

/**
 * Computes the Zero-Knowledge Salted SHA-256 Receipt Hash:
 * receiptHash = SHA256(encryptedPayload + mockApiSetuToken + submissionNonce)
 */
export function computeSaltedReceiptHash(
  encryptedPayload,
  mockApiSetuToken,
  submissionNonce,
) {
  const input = `${String(encryptedPayload || "")}${String(
    mockApiSetuToken || "",
  )}${String(submissionNonce || "")}`;
  return `0x${CryptoJS.SHA256(input).toString(CryptoJS.enc.Hex)}`;
}

/**
 * Anchors a zero-PII salted SHA-256 receipt hash onto the simulated Polygon Amoy ledger.
 * Returns both the full private receipt (containing the private submissionNonce) and
 * the zero-PII public ledger entry { receiptHash, timestamp, mockTxId, schemeId }.
 */
export async function anchorSaltedSubmissionReceipt({
  encryptedPayload,
  mockApiSetuToken,
  schemeId,
  schemeTitle,
  signerAddress,
}) {
  const submissionNonce = generateSubmissionNonce();
  const receiptHash = computeSaltedReceiptHash(
    encryptedPayload,
    mockApiSetuToken,
    submissionNonce,
  );

  const contractInterface = new Interface(IDENTITY_REGISTRY_ABI);
  const encodedCallData = contractInterface.encodeFunctionData("storeIdentityHash", [
    receiptHash,
  ]);

  await new Promise((resolve) => setTimeout(resolve, 600));

  const mockTxId = keccak256(
    toUtf8Bytes(`${signerAddress}:${receiptHash}:${Date.now()}:${Math.random()}`),
  );
  const blockHash = keccak256(toUtf8Bytes(`block:${mockTxId}`));
  const blockNumber = 64812000 + Math.floor(Math.random() * 9000);
  const timestamp = new Date().toISOString();

  const receipt = {
    status: 1,
    immutable: true,
    network: "Polygon Testnet (Amoy Simulated)",
    chainId: 80002,
    contractAddress: MOCK_CONTRACT_ADDRESS,
    from: signerAddress,
    to: MOCK_CONTRACT_ADDRESS,
    transactionHash: mockTxId,
    mockTxId,
    blockHash,
    blockNumber,
    gasUsed: "42,180",
    storedHash: receiptHash,
    receiptHash,
    formDataHash: receiptHash,
    schemeId: schemeId || "ncs",
    serviceTitle: schemeTitle || "Government Service",
    apiSetuRequestId: mockApiSetuToken || "APIS-SANDBOX",
    mockApiSetuToken: mockApiSetuToken || "APIS-SANDBOX",
    submissionNonce,
    encryptedPayloadDigest: `0x${CryptoJS.SHA256(String(encryptedPayload || "")).toString(
      CryptoJS.enc.Hex,
    )}`,
    encodedCallData,
    timestamp,
    submittedAt: timestamp,
  };

  // Zero-PII ledger record: contains NO citizen names, masked IDs, or linkable hashes
  const ledgerEntry = {
    receiptHash,
    timestamp,
    mockTxId,
    schemeId: schemeId || "ncs",
    schemeTitle: schemeTitle || "Government Service",
    blockNumber,
    network: receipt.network,
    contractAddress: MOCK_CONTRACT_ADDRESS,
  };

  return { receipt, ledgerEntry };
}

/**
 * Verifies a Receipt Hash, Mock Tx ID, or full Receipt JSON against
 * the simulated Polygon ledger and/or recomputes the salted SHA-256 fingerprint.
 */
export function verifyReceiptIntegrity({
  receiptHashInput = "",
  receiptJsonInput = "",
  encryptedPayloadInput = "",
  apiSetuTokenInput = "",
  submissionNonceInput = "",
  ledgerRecords = [],
}) {
  let targetHash = String(receiptHashInput || "").trim();
  let encPayload = String(encryptedPayloadInput || "").trim();
  let apiToken = String(apiSetuTokenInput || "").trim();
  let nonce = String(submissionNonceInput || "").trim();
  let parsedReceipt = null;

  if (receiptJsonInput && String(receiptJsonInput).trim()) {
    try {
      parsedReceipt = JSON.parse(String(receiptJsonInput).trim());
      targetHash =
        targetHash ||
        parsedReceipt.receiptHash ||
        parsedReceipt.formDataHash ||
        parsedReceipt.mockTxId ||
        parsedReceipt.transactionHash ||
        "";
      encPayload = encPayload || parsedReceipt.encryptedPayload || "";
      apiToken =
        apiToken ||
        parsedReceipt.mockApiSetuToken ||
        parsedReceipt.apiSetuRequestId ||
        "";
      nonce = nonce || parsedReceipt.submissionNonce || "";
    } catch {
      return {
        valid: false,
        title: "Invalid Receipt JSON",
        detail: "Could not parse the provided Receipt JSON. Check formatting and try again.",
      };
    }
  }

  const normalizedTarget = targetHash.toLowerCase();
  const hasRecomputeInputs = Boolean(encPayload && apiToken && nonce);
  const recomputedHash = hasRecomputeInputs
    ? computeSaltedReceiptHash(encPayload, apiToken, nonce)
    : "";

  const matchedRecord = ledgerRecords.find((item) => {
    const hashMatch =
      normalizedTarget &&
      String(item.receiptHash || "").toLowerCase() === normalizedTarget;
    const txMatch =
      normalizedTarget &&
      String(item.mockTxId || item.transactionHash || "").toLowerCase() === normalizedTarget;
    const recomputedMatch =
      recomputedHash &&
      String(item.receiptHash || "").toLowerCase() === recomputedHash.toLowerCase();
    return hashMatch || txMatch || recomputedMatch;
  });

  if (hasRecomputeInputs) {
    const matchesTarget =
      !normalizedTarget ||
      recomputedHash.toLowerCase() === normalizedTarget ||
      (matchedRecord &&
        String(matchedRecord.receiptHash || "").toLowerCase() ===
          recomputedHash.toLowerCase());

    if (matchesTarget && (matchedRecord || normalizedTarget)) {
      return {
        valid: true,
        title: "✅ Salted SHA-256 Receipt Verified",
        detail: `Recomputed SHA256(encryptedPayload + mockApiSetuToken + submissionNonce) = ${recomputedHash}${
          matchedRecord ? ` and confirmed on Polygon Block #${matchedRecord.blockNumber}` : ""
        }. Zero PII exposed on ledger.`,
        recomputedHash,
        record: matchedRecord || parsedReceipt,
      };
    }

    return {
      valid: false,
      title: "❌ Tamper Alert: Salted Fingerprint Mismatch",
      detail: `Recomputed SHA-256 (${recomputedHash}) does NOT match the expected ledger receipt hash (${targetHash || "not found on ledger"}).`,
      recomputedHash,
    };
  }

  if (matchedRecord) {
    return {
      valid: true,
      title: "✅ Verified on Simulated Polygon Ledger",
      detail: `Zero-knowledge receipt hash confirmed for scheme "${matchedRecord.schemeId}" on Block #${matchedRecord.blockNumber}.`,
      record: matchedRecord,
    };
  }

  if (!normalizedTarget) {
    return {
      valid: false,
      title: "Missing Verification Input",
      detail:
        "Provide a Receipt Hash / Polygon Tx ID, a Receipt JSON, or the (encryptedPayload + mockApiSetuToken + submissionNonce) inputs.",
    };
  }

  return {
    valid: false,
    title: "❌ Receipt Hash Not Found",
    detail:
      "The provided Receipt Hash or Transaction ID does not match any zero-PII anchor on the simulated Polygon ledger.",
  };
}
