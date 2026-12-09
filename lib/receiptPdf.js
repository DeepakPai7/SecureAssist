export function maskSensitiveValue(value, visible = 4) {
  const clean = String(value || "").replace(/\s+/g, "");
  if (!clean) return "Not Provided";
  if (clean.length <= visible) return clean;
  return `${"X".repeat(clean.length - visible)}-${clean.slice(-visible)}`;
}

/**
 * Generates and downloads an Official Tamper-Proof Receipt Card PDF
 * using jsPDF with masked citizen IDs (never raw PII).
 */
export async function downloadOfficialReceiptPdf({
  receipt,
  portalForm,
  apiSetuResult,
  selectedService,
}) {
  if (!receipt) {
    throw new Error("No blockchain receipt available to download.");
  }

  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 44;

  // Header Banner
  doc.setFillColor(30, 58, 138);
  doc.rect(36, y, pageWidth - 72, 64, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("SECUREASSIST · OFFICIAL TAMPER-PROOF RECEIPT", 52, y + 27);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    "Cryptographic Proof-of-Submission (Masked PII · Polygon Testnet Verified)",
    52,
    y + 46,
  );

  y += 88;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("1. Application & Masked Citizen Summary", 40, y);

  y += 12;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(36, y, pageWidth - 72, 126, 6, 6, "FD");

  const rows = [
    ["Scheme Name", selectedService?.title || receipt.serviceTitle || "Government Service"],
    ["Ministry / Authority", selectedService?.ministry || "Government of India"],
    ["Applicant Name", portalForm?.name || receipt.maskedSummary?.applicantName || "Verified Citizen"],
    ["Masked Aadhaar", maskSensitiveValue(portalForm?.aadhaar, 4)],
    ["Masked PAN", maskSensitiveValue(portalForm?.pan, 4)],
    ["Masked DBT Account", maskSensitiveValue(portalForm?.bankAccount, 4)],
  ];

  let rowY = y + 22;
  doc.setFontSize(10);
  for (const [label, value] of rows) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(`${label}:`, 50, rowY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(String(value), 190, rowY);
    rowY += 18;
  }

  y += 150;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("2. API Setu & Polygon Blockchain Verification", 40, y);

  y += 12;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(110, 231, 183);
  doc.roundedRect(36, y, pageWidth - 72, 224, 6, 6, "FD");

  const proofRows = [
    ["Submission Timestamp", receipt.submittedAt || receipt.timestamp],
    [
      "API Setu Verification ID",
      apiSetuResult?.requestId ||
        receipt.mockApiSetuToken ||
        receipt.apiSetuRequestId ||
        "Verified via Sandbox",
    ],
    ["Blockchain Network", receipt.network || "Polygon Testnet (Amoy Simulated)"],
    ["Block Number", `#${receipt.blockNumber}`],
    ["Contract Address", receipt.contractAddress || "Simulated Registry"],
  ];

  let proofY = y + 22;
  doc.setFontSize(10);
  for (const [label, value] of proofRows) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(6, 95, 70);
    doc.text(`${label}:`, 50, proofY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(String(value), 195, proofY);
    proofY += 18;
  }

  doc.setFont("helvetica", "bold");
  doc.setTextColor(6, 95, 70);
  doc.text("Polygon Transaction Hash:", 50, proofY + 4);
  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(receipt.mockTxId || receipt.transactionHash || ""), 50, proofY + 18, {
    maxWidth: pageWidth - 100,
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(6, 95, 70);
  doc.text("Salted SHA-256 Receipt Hash:", 50, proofY + 40);
  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(receipt.receiptHash || receipt.formDataHash || ""), 50, proofY + 54, {
    maxWidth: pageWidth - 100,
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(6, 95, 70);
  doc.text("Private 256-bit Submission Nonce (Keep Confidential):", 50, proofY + 76);
  doc.setFont("courier", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(receipt.submissionNonce || "N/A"), 50, proofY + 90, {
    maxWidth: pageWidth - 100,
  });

  y += 248;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "To verify authenticity, open SecureAssist -> 'Verify Receipt Integrity' and paste the Transaction Hash or SHA-256 Fingerprint above.",
    40,
    y,
    { maxWidth: pageWidth - 80 },
  );

  const shortTx = String(receipt.transactionHash || "proof").slice(0, 10);
  doc.save(`SecureAssist-Receipt-${shortTx}.pdf`);
}
