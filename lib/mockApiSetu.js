function maskId(value, visible = 4) {
  const clean = String(value || "").replace(/\s+/g, "");
  if (!clean) return "Not provided";
  if (clean.length <= visible) return clean;
  return `${"X".repeat(clean.length - visible)}-${clean.slice(-visible)}`;
}

export const SCHEME_CATALOG = [
  {
    id: "ncs",
    title: "NCS Job Application",
    subtitle: "Employment exchange & national career seeker registration",
    ministry: "Ministry of Labour & Employment",
    portalTitle: "National Career Service - Registration Form",
    formCode: "PART A: APPLICANT IDENTITY PARTICULARS (FORM NCS-REG-2009)",
    badge: "Employment",
    eligibilityCriteria: {
      allowedCategories: ["General", "OBC", "SC", "ST"],
      minPercentage: 45,
      requiredFields: [
        { key: "fullName", label: "Full Name", section: "identity", inputId: "sa_full_name" },
        { key: "dob", label: "Date of Birth", section: "identity", inputId: "sa_dob" },
        { key: "aadhaar", label: "Aadhaar", section: "identity", inputId: "sa_aadhaar" },
        { key: "pan", label: "PAN", section: "identity", inputId: "sa_pan" },
        { key: "domicileState", label: "Domicile State", section: "family", inputId: "sa_domicile" },
      ],
      requiredDocs: [
        { key: "passportPhoto", label: "Passport Photo", section: "documents" },
        { key: "aadhaarCard", label: "Aadhaar Card", section: "documents" },
        { key: "marks10th", label: "10th Marks Card", section: "documents" },
      ],
    },
  },
  {
    id: "eshram",
    title: "e-Shram Registration",
    subtitle: "National database registration for unorganised sector workers",
    ministry: "Ministry of Labour & Employment",
    portalTitle: "e-Shram - Unorganised Worker Registration Form",
    formCode: "PART A: WORKER KYC & UAN LINKING (FORM ESHRAM-UWS-2021)",
    badge: "Welfare",
    eligibilityCriteria: {
      maxIncome: 300000,
      allowedCategories: ["General", "OBC", "SC", "ST"],
      requiredFields: [
        { key: "fullName", label: "Full Name", section: "identity", inputId: "sa_full_name" },
        { key: "dob", label: "Date of Birth", section: "identity", inputId: "sa_dob" },
        { key: "aadhaar", label: "Aadhaar", section: "identity", inputId: "sa_aadhaar" },
        { key: "bankAccount", label: "Bank Account (DBT)", section: "academic", inputId: "sa_bank_account" },
        { key: "ifscCode", label: "IFSC Code", section: "academic", inputId: "sa_ifsc" },
      ],
      requiredDocs: [
        { key: "aadhaarCard", label: "Aadhaar Card", section: "documents" },
      ],
    },
  },
  {
    id: "voter",
    title: "Voter ID Application",
    subtitle: "New elector enrollment & constituency photo ID request",
    ministry: "Election Commission of India",
    portalTitle: "National Voters' Service Portal - Form 6 Application",
    formCode: "PART A: ELECTOR PERSONAL DETAILS (FORM-6 / NVSP-2009)",
    badge: "Identity",
    eligibilityCriteria: {
      minAge: 18,
      allowedCategories: ["General", "OBC", "SC", "ST"],
      requiredFields: [
        { key: "fullName", label: "Full Name", section: "identity", inputId: "sa_full_name" },
        { key: "dob", label: "Date of Birth", section: "identity", inputId: "sa_dob" },
        { key: "aadhaar", label: "Aadhaar", section: "identity", inputId: "sa_aadhaar" },
        { key: "address", label: "Address", section: "family", inputId: "sa_address" },
        { key: "domicileState", label: "Domicile State", section: "family", inputId: "sa_domicile" },
      ],
      requiredDocs: [
        { key: "passportPhoto", label: "Passport Photo", section: "documents" },
        { key: "aadhaarCard", label: "Aadhaar Card", section: "documents" },
      ],
    },
  },
];

function calculateAgeFromIso(dobString) {
  const match = String(dobString || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const dob = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

/**
 * Evaluates a citizen's decrypted Vault profile and uploaded documents
 * against a scheme's structured eligibility criteria and identifies gaps.
 */
export function evaluateSchemeEligibility(profile, documents = {}, scheme) {
  if (!profile) {
    return {
      locked: true,
      statusType: "locked",
      statusLabel: "Unlock Vault to Check Eligibility",
      scorePercent: 0,
      gaps: [],
      warnings: [],
    };
  }

  const criteria = scheme?.eligibilityCriteria || {};
  const gaps = [];
  const warnings = [];
  let totalChecks = 0;
  let passedChecks = 0;

  for (const field of criteria.requiredFields || []) {
    totalChecks += 1;
    const val = String(profile[field.key] || "").trim();
    if (val) {
      passedChecks += 1;
    } else {
      gaps.push({
        type: "field",
        key: field.key,
        label: field.label,
        section: field.section,
        inputId: field.inputId,
      });
    }
  }

  for (const doc of criteria.requiredDocs || []) {
    totalChecks += 1;
    if (documents?.[doc.key]?.dataUrl) {
      passedChecks += 1;
    } else {
      gaps.push({
        type: "document",
        key: doc.key,
        label: doc.label,
        section: doc.section,
        inputId: null,
      });
    }
  }

  if (typeof criteria.maxIncome === "number") {
    totalChecks += 1;
    const incomeVal = Number(profile.annualIncome);
    if (!String(profile.annualIncome || "").trim()) {
      gaps.push({
        type: "field",
        key: "annualIncome",
        label: "Annual Family Income",
        section: "family",
        inputId: "sa_income",
      });
    } else if (Number.isFinite(incomeVal) && incomeVal <= criteria.maxIncome) {
      passedChecks += 1;
    } else {
      warnings.push(
        `Annual income ₹${incomeVal.toLocaleString()} exceeds ₹${criteria.maxIncome.toLocaleString()} limit`,
      );
    }
  }

  if (typeof criteria.minPercentage === "number") {
    totalChecks += 1;
    const pct = Number(profile.percent10th);
    if (!String(profile.percent10th || "").trim()) {
      gaps.push({
        type: "field",
        key: "percent10th",
        label: "10th Percentage",
        section: "academic",
        inputId: "sa_percent_10",
      });
    } else if (Number.isFinite(pct) && pct >= criteria.minPercentage) {
      passedChecks += 1;
    } else {
      warnings.push(`10th percentage (${pct}%) below ${criteria.minPercentage}% threshold`);
    }
  }

  if (typeof criteria.minAge === "number") {
    totalChecks += 1;
    const age = calculateAgeFromIso(profile.dob);
    if (age === null) {
      // DOB gap already listed if missing
    } else if (age >= criteria.minAge) {
      passedChecks += 1;
    } else {
      warnings.push(`Minimum age requirement is ${criteria.minAge} years (currently ${age})`);
    }
  }

  if (
    Array.isArray(criteria.allowedCategories) &&
    profile.category &&
    !criteria.allowedCategories.includes(profile.category)
  ) {
    warnings.push(`Category ${profile.category} is outside scheme criteria`);
  }

  const scorePercent =
    totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 100;

  let statusType = "eligible";
  let statusLabel = "100% Eligible";

  if (warnings.length > 0 || (gaps.length > 0 && passedChecks > 0)) {
    statusType = gaps.length === 1 && warnings.length === 0 ? "missing" : "partial";
    statusLabel =
      gaps.length === 1 && warnings.length === 0
        ? `Missing ${gaps[0].label}`
        : "Partially Eligible";
  } else if (gaps.length > 0) {
    statusType = "missing";
    statusLabel = `Missing ${gaps[0].label}`;
  }

  return {
    locked: false,
    statusType,
    statusLabel,
    scorePercent,
    gaps,
    warnings,
  };
}

/**
 * Simulates an instant verification check against API Setu / DigiLocker
 * for Aadhaar (UIDAI), PAN (Income Tax), and Academic Marks Cards.
 */
export async function verifyCitizenDocuments({ profile, documents = {}, service }) {
  await new Promise((resolve) => setTimeout(resolve, 520));

  const timestamp = new Date().toISOString();
  const requestId = `APIS-${Date.now().toString(36).toUpperCase()}-${Math.floor(
    1000 + Math.random() * 9000,
  )}`;

  const cleanAadhaar = String(profile?.aadhaar || "").replace(/\D/g, "");
  const aadhaarValid = /^\d{12}$/.test(cleanAadhaar);

  const cleanPan = String(profile?.pan || "").trim().toUpperCase();
  const panValid = /^[A-Z]{5}\d{4}[A-Z]$/.test(cleanPan);

  const hasMarksData = Boolean(
    profile?.board10th?.trim() ||
      profile?.percent10th?.trim() ||
      profile?.board12th?.trim() ||
      profile?.percent12th?.trim() ||
      documents?.marks10th?.dataUrl ||
      documents?.marks12th?.dataUrl,
  );

  const checks = [
    {
      id: "aadhaar",
      title: "Aadhaar e-KYC",
      issuer: "UIDAI · API Setu",
      endpoint: "https://apisetu.gov.in/uidai/v3/ekyc/verify",
      verified: aadhaarValid,
      status: aadhaarValid ? "VERIFIED" : "ACTION_NEEDED",
      summary: aadhaarValid
        ? `UIDAI token matched for ${profile?.fullName || "Applicant"} (${maskId(cleanAadhaar)})`
        : "12-digit Aadhaar number required for UIDAI match",
      artifactAttached: Boolean(documents?.aadhaarCard?.dataUrl),
    },
    {
      id: "pan",
      title: "PAN Demographic Check",
      issuer: "Income Tax Dept · CBDT",
      endpoint: "https://apisetu.gov.in/cbdt/v2/pan/verify",
      verified: panValid,
      status: panValid ? "VERIFIED" : "ACTION_NEEDED",
      summary: panValid
        ? `Active PAN confirmed (${maskId(cleanPan, 4)})`
        : "Valid 10-character PAN required for CBDT check",
      artifactAttached: Boolean(documents?.panCard?.dataUrl),
    },
    {
      id: "marks",
      title: "Academic Marks Card",
      issuer: "DigiLocker · NAD",
      endpoint: "https://apisetu.gov.in/digilocker/v2/nad/marks/verify",
      verified: hasMarksData,
      status: hasMarksData ? "VERIFIED" : "OPTIONAL_MISSING",
      summary: hasMarksData
        ? `Academic record attested (${[
            profile?.board10th && `10th: ${profile.board10th} (${profile.percent10th || "N/A"}%)`,
            profile?.board12th && `12th: ${profile.board12th} (${profile.percent12th || "N/A"}%)`,
          ]
            .filter(Boolean)
            .join(" · ") || "Uploaded Marks Card verified"})`
        : "Add 10th/12th academic info or upload marks card in Vault",
      artifactAttached: Boolean(
        documents?.marks10th?.dataUrl || documents?.marks12th?.dataUrl,
      ),
    },
  ];

  const verifiedCount = checks.filter((c) => c.verified).length;
  const overallStatus =
    verifiedCount === checks.length
      ? "ALL_VERIFIED"
      : verifiedCount >= 2
        ? "PARTIALLY_VERIFIED"
        : "REVIEW_REQUIRED";

  return {
    provider: "API Setu / DigiLocker Instant Gateway (Mock)",
    requestId,
    serviceId: service?.id || "ncs",
    serviceTitle: service?.title || "Government Service",
    verifiedAt: timestamp,
    overallStatus,
    checks,
    rawResponse: {
      gateway: "API Setu v3 Sandbox",
      requestId,
      consentArtifact: "DPDP-2023-CITIZEN-CONSENT-GRANTED",
      timestamp,
      status: overallStatus,
      results: checks.map((c) => ({
        credential: c.id,
        issuer: c.issuer,
        status: c.status,
        documentAttached: c.artifactAttached,
      })),
    },
  };
}
