export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "hi", label: "हिन्दी" },
];

export const TRANSLATIONS = {
  en: {
    appName: "SecureAssist Profile Vault",
    dashboardTitle: "Services Dashboard",
    wipeSession: "Wipe Local Session (Shared Device Mode)",
    verifyReceipt: "Verify Receipt Integrity",
    vaultSubtitle:
      "Plaintext is never saved to localStorage. Fill your details, auto-extract from documents via client-side OCR, and encrypt with AES-256.",
    dashboardSubtitle:
      "Compare your eligibility in real time and select a government portal. Your passphrase verifies blockchain integrity before opening.",
    tabs: {
      identity: "1. Core ID",
      family: "2. Family",
      academic: "3. Academic/DBT",
      documents: "4. Doc Locker",
    },
    sections: {
      identity: "1. Core Identity (Name, DOB, Aadhaar, PAN)",
      family: "2. Family & Category Details",
      academic: "3. Academic & Bank Details (DBT Ready)",
      documents: "4. Encrypted Document Locker & Auto-Sizer",
    },
    fields: {
      fullName: "Full Name",
      dob: "Date of Birth",
      pan: "PAN Number",
      aadhaar: "Aadhaar Number",
      parentName: "Father's / Mother's Name",
      gender: "Gender",
      category: "Category",
      annualIncome: "Annual Family Income (₹)",
      domicileState: "Domicile State",
      address: "Address",
      board10th: "10th Board",
      percent10th: "10th %",
      year10th: "10th Passing Year",
      board12th: "12th Board",
      percent12th: "12th %",
      year12th: "12th Passing Year",
      bankAccount: "Bank Account (DBT)",
      ifscCode: "IFSC Code",
      passphrase: "Passphrase",
      saveBtn: "Save",
    },
    help: {
      domicile: {
        term: "Domicile State",
        explanation:
          "The Indian state where you permanently live or have resided long-term (usually 5–15 years). State scholarships and domicile quotas check this.",
      },
      ifsc: {
        term: "IFSC Code",
        explanation:
          "An 11-character bank branch code (for example, SBIN0001234) printed on your cheque book or passbook. It routes scholarship or subsidy money to your exact branch.",
      },
      dbt: {
        term: "DBT (Direct Benefit Transfer)",
        explanation:
          "Direct Benefit Transfer sends government subsidies, stipends, or scholarships straight into your Aadhaar-seeded bank account without middlemen.",
      },
      category: {
        term: "Reservation Category",
        explanation:
          "Your official social category (General, OBC, SC, or ST) as listed on your government caste certificate, used for fee waivers and reservation benefits.",
      },
    },
    schemes: {
      ncs: {
        title: "NCS Job Application",
        subtitle: "Employment exchange & national career seeker registration",
      },
      eshram: {
        title: "e-Shram Registration",
        subtitle: "National database registration for unorganised sector workers",
      },
      voter: {
        title: "Voter ID Application",
        subtitle: "New elector enrollment & constituency photo ID request",
      },
    },
    eligibility: {
      eligible: "100% Eligible",
      partial: "Partially Eligible",
      missingPrefix: "Missing",
      locked: "Unlock Vault to Check Eligibility",
      unlockBtn: "Unlock Eligibility Preview",
      fixMissing: "Fix Missing Requirement",
      unlockAndAutofill: "Unlock & Autofill",
    },
    portal: {
      backToDashboard: "Back to Services Dashboard",
      autofillBtn: "SecureAssist Autofill",
      submitBtn: "Submit Application",
      downloadPdf: "Download Official Receipt (PDF)",
      printReceipt: "Print Receipt",
      blockchainReceipt: "Blockchain Receipt",
    },
  },

  kn: {
    appName: "ಸೆಕ್ಯೂರ್‌ಅಸಿಸ್ಟ್ ಪ್ರೊಫೈಲ್ ವಾಲ್ಟ್",
    dashboardTitle: "ಸೇವೆಗಳ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
    wipeSession: "ಸ್ಥಳೀಯ ಸೆಷನ್ ಅಳಿಸಿ (ಹಂಚಿದ ಸಾಧನ ಮೋಡ್)",
    verifyReceipt: "ರಸೀದಿ ಸತ್ಯಾಸತ್ಯತೆ ಪರಿಶೀಲಿಸಿ",
    vaultSubtitle:
      "ಸರಳ ಪಠ್ಯವನ್ನು localStorage ನಲ್ಲಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ. ವಿವರಗಳನ್ನು ಭರ್ತಿ ಮಾಡಿ, OCR ಮೂಲಕ ದಾಖಲೆಗಳಿಂದ ಸ್ವಯಂ-ಪಡೆಯಿರಿ ಮತ್ತು AES-256 ನಿಂದ ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿ.",
    dashboardSubtitle:
      "ನೈಜ ಸಮಯದಲ್ಲಿ ಅರ್ಹತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತು ಸರ್ಕಾರಿ ಪೋರ್ಟಲ್ ಆಯ್ಕೆಮಾಡಿ. ತೆರೆಯುವ ಮೊದಲು ನಿಮ್ಮ ಪಾಸ್‌ಫ್ರೇಸ್ ಬ್ಲಾಕ್‌ಚೈನ್ ದೃಢೀಕರಣವನ್ನು ಪರಿಶೀಲಿಸುತ್ತದೆ.",
    tabs: {
      identity: "1. ಮೂಲ ಗುರುತು",
      family: "2. ಕುಟುಂಬ",
      academic: "3. ಶೈಕ್ಷಣಿಕ/DBT",
      documents: "4. ದಾಖಲೆ ಲಾಕರ್",
    },
    sections: {
      identity: "1. ಮೂಲ ಗುರುತು (ಹೆಸರು, ಜನ್ಮ ದಿನಾಂಕ, ಆಧಾರ್, ಪ್ಯಾನ್)",
      family: "2. ಕುಟುಂಬ ಮತ್ತು ವರ್ಗದ ವಿವರಗಳು",
      academic: "3. ಶೈಕ್ಷಣಿಕ ಮತ್ತು ಬ್ಯಾಂಕ್ ವಿವರಗಳು (DBT ಸಿದ್ಧ)",
      documents: "4. ಎನ್‌ಕ್ರಿಪ್ಟ್ ಮಾಡಿದ ದಾಖಲೆ ಲಾಕರ್ ಮತ್ತು ಆಟೋ-ಸೈಜರ್",
    },
    fields: {
      fullName: "ಪೂರ್ಣ ಹೆಸರು",
      dob: "ಜನ್ಮ ದಿನಾಂಕ",
      pan: "ಪ್ಯಾನ್ (PAN) ಸಂಖ್ಯೆ",
      aadhaar: "ಆಧಾರ್ ಸಂಖ್ಯೆ",
      parentName: "ತಂದೆ / ತಾಯಿಯ ಹೆಸರು",
      gender: "ಲಿಂಗ",
      category: "ವರ್ಗ (Category)",
      annualIncome: "ವಾರ್ಷಿಕ ಕುಟುಂಬ ಆದಾಯ (₹)",
      domicileState: "ನಿವಾಸಿ ರಾಜ್ಯ (Domicile)",
      address: "ವಿಳಾಸ",
      board10th: "10ನೇ ತರಗತಿ ಬೋರ್ಡ್",
      percent10th: "10ನೇ ಶೇಕಡಾವಾರು %",
      year10th: "10ನೇ ತೇರ್ಗಡೆ ವರ್ಷ",
      board12th: "12ನೇ ತರಗತಿ ಬೋರ್ಡ್",
      percent12th: "12ನೇ ಶೇಕಡಾವಾರು %",
      year12th: "12ನೇ ತೇರ್ಗಡೆ ವರ್ಷ",
      bankAccount: "ಬ್ಯಾಂಕ್ ಖಾತೆ (DBT)",
      ifscCode: "IFSC ಕೋಡ್",
      passphrase: "ಗೌಪ್ಯ ಪಾಸ್‌ಫ್ರೇಸ್",
      saveBtn: "ಉಳಿಸಿ (Save)",
    },
    help: {
      domicile: {
        term: "ನಿವಾಸಿ ರಾಜ್ಯ (Domicile State)",
        explanation:
          "ನೀವು ಶಾಶ್ವತವಾಗಿ ವಾಸಿಸುವ ಭಾರತೀಯ ರಾಜ್ಯ (ಸಾಮಾನ್ಯವಾಗಿ 5–15 ವರ್ಷಗಳು). ರಾಜ್ಯ ವಿದ್ಯಾರ್ಥಿವೇತನ ಮತ್ತು ಮೀಸಲಾತಿಗೆ ಇದು ಅಗತ್ಯ.",
      },
      ifsc: {
        term: "IFSC ಕೋಡ್",
        explanation:
          "ನಿಮ್ಮ ಚೆಕ್‌ಬುಕ್ ಅಥವಾ ಪಾಸ್‌ಬುಕ್‌ನಲ್ಲಿರುವ 11 ಅಕ್ಷರಗಳ ಬ್ಯಾಂಕ್ ಶಾಖೆ ಕೋಡ್ (ಉದಾ: SBIN0001234). ಹಣವನ್ನು ಸರಿಯಾದ ಶಾಖೆಗೆ ಕಳುಹಿಸಲು ಬಳಸಲಾಗುತ್ತದೆ.",
      },
      dbt: {
        term: "DBT (ನೇರ ಲಾಭ ವರ್ಗಾವಣೆ)",
        explanation:
          "ಮಧ್ಯವರ್ತಿಗಳಿಲ್ಲದೆ ಸರ್ಕಾರಿ ಸಹಾಯಧನ ಮತ್ತು ವಿದ್ಯಾರ್ಥಿವೇತನವನ್ನು ನೇರವಾಗಿ ನಿಮ್ಮ ಆಧಾರ್-ಲಿಂಕ್ ಬ್ಯಾಂಕ್ ಖಾತೆಗೆ ಕಳುಹಿಸುವ ವ್ಯವಸ್ಥೆ.",
      },
      category: {
        term: "ಮೀಸಲಾತಿ ವರ್ಗ (Category)",
        explanation:
          "ನಿಮ್ಮ ಜಾತಿ ಪ್ರಮಾಣಪತ್ರದಲ್ಲಿರುವ ಅಧಿಕೃತ ಸಾಮಾಜಿಕ ವರ್ಗ (General, OBC, SC, ಅಥವಾ ST), ಶುಲ್ಕ ರಿಯಾಯಿತಿಗೆ ಬಳಸಲಾಗುತ್ತದೆ.",
      },
    },
    schemes: {
      ncs: {
        title: "NCS ಉದ್ಯೋಗ ಅರ್ಜಿ",
        subtitle: "ಉದ್ಯೋಗ ವಿನಿಮಯ ಮತ್ತು ರಾಷ್ಟ್ರೀಯ ವೃತ್ತಿ ನೋಂದಣಿ",
      },
      eshram: {
        title: "ಇ-ಶ್ರಮ್ (e-Shram) ನೋಂದಣಿ",
        subtitle: "ಅಸಂಘಟಿತ ವಲಯದ ಕಾರ್ಮಿಕರ ರಾಷ್ಟ್ರೀಯ ಡೇಟಾಬೇಸ್ ನೋಂದಣಿ",
      },
      voter: {
        title: "ಮತದಾರರ ಗುರುತಿನ ಚೀಟಿ ಅರ್ಜಿ",
        subtitle: "ಹೊಸ ಮತದಾರರ ನೋಂದಣಿ ಮತ್ತು ಗುರುತಿನ ಚೀಟಿ ಅರ್ಜಿ",
      },
    },
    eligibility: {
      eligible: "100% ಅರ್ಹರು",
      partial: "ಭಾಗಶಃ ಅರ್ಹರು",
      missingPrefix: "ಕೊರತೆ:",
      locked: "ಅರ್ಹತೆ ಪರಿಶೀಲಿಸಲು ವಾಲ್ಟ್ ಅನ್‌ಲಾಕ್ ಮಾಡಿ",
      unlockBtn: "ಅರ್ಹತೆ ಪೂರ್ವವೀಕ್ಷಣೆ ಅನ್‌ಲಾಕ್ ಮಾಡಿ",
      fixMissing: "ಕೊರತೆಯಿರುವ ವಿವರ ಸರಿಪಡಿಸಿ",
      unlockAndAutofill: "ಅನ್‌ಲಾಕ್ ಮತ್ತು ಆಟೋಫಿಲ್",
    },
    portal: {
      backToDashboard: "ಸೇವೆಗಳ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಹಿಂತಿರುಗಿ",
      autofillBtn: "SecureAssist ಆಟೋಫಿಲ್",
      submitBtn: "ಅರ್ಜಿ ಸಲ್ಲಿಸಿ",
      downloadPdf: "ಅಧಿಕೃತ ರಸೀದಿ ಡೌನ್‌ಲೋಡ್ (PDF)",
      printReceipt: "ರಸೀದಿ ಮುದ್ರಿಸಿ",
      blockchainReceipt: "ಬ್ಲಾಕ್‌ಚೈನ್ ರಸೀದಿ",
    },
  },

  hi: {
    appName: "सिक्योरअसिस्ट प्रोफ़ाइल वॉल्ट",
    dashboardTitle: "सेवा डैशबोर्ड",
    wipeSession: "स्थानीय सत्र साफ़ करें (शेयर्ड डिवाइस मोड)",
    verifyReceipt: "रसीद की सत्यता जांचें",
    vaultSubtitle:
      "सादा टेक्स्ट कभी भी localStorage में सेव नहीं होता। अपना विवरण भरें, दस्तावेज़ों से OCR द्वारा स्वतः निकालें और AES-256 से एन्क्रिप्ट करें।",
    dashboardSubtitle:
      "रीयल टाइम में अपनी पात्रता जांचें और सरकारी पोर्टल चुनें। खोलने से पहले आपका पासफ़्रेज़ ब्लॉकचेन अखंडता की पुष्टि करता है।",
    tabs: {
      identity: "1. मुख्य पहचान",
      family: "2. परिवार",
      academic: "3. शिक्षा/DBT",
      documents: "4. दस्तावेज़ लॉकर",
    },
    sections: {
      identity: "1. मुख्य पहचान (नाम, जन्म तिथि, आधार, पैन)",
      family: "2. परिवार और श्रेणी विवरण",
      academic: "3. शैक्षणिक और बैंक विवरण (DBT तैयार)",
      documents: "4. एन्क्रिप्टेड दस्तावेज़ लॉकर और ऑटो-साइज़र",
    },
    fields: {
      fullName: "पूरा नाम",
      dob: "जन्म तिथि",
      pan: "पैन (PAN) नंबर",
      aadhaar: "आधार नंबर",
      parentName: "पिता / माता का नाम",
      gender: "लिंग",
      category: "श्रेणी (Category)",
      annualIncome: "वार्षिक पारिवारिक आय (₹)",
      domicileState: "निवास राज्य (Domicile)",
      address: "पता",
      board10th: "10वीं बोर्ड",
      percent10th: "10वीं प्रतिशत %",
      year10th: "10वीं उत्तीर्ण वर्ष",
      board12th: "12वीं बोर्ड",
      percent12th: "12वीं प्रतिशत %",
      year12th: "12वीं उत्तीर्ण वर्ष",
      bankAccount: "बैंक खाता (DBT)",
      ifscCode: "IFSC कोड",
      passphrase: "गुप्त पासफ़्रेज़",
      saveBtn: "सेव करें (Save)",
    },
    help: {
      domicile: {
        term: "निवास राज्य (Domicile State)",
        explanation:
          "वह भारतीय राज्य जहाँ आप स्थायी रूप से रहते हैं (आमतौर पर 5–15 वर्ष)। राज्य छात्रवृत्ति और कोटा के लिए यह आवश्यक होता है।",
      },
      ifsc: {
        term: "IFSC कोड",
        explanation:
          "आपकी चेकबुक या पासबुक पर छपा 11-अक्षरों का बैंक शाखा कोड (जैसे SBIN0001234)। यह सही बैंक शाखा में पैसे भेजने के लिए होता है।",
      },
      dbt: {
        term: "DBT (प्रत्यक्ष लाभ अंतरण)",
        explanation:
          "डायरेक्ट बेनिफिट ट्रांसफर बिना बिचौलियों के सरकारी सब्सिडी या छात्रवृत्ति सीधे आपके आधार-लिंक्ड बैंक खाते में भेजता है।",
      },
      category: {
        term: "आरक्षण श्रेणी (Category)",
        explanation:
          "आपके जाति प्रमाणपत्र में दर्ज आधिकारिक सामाजिक वर्ग (General, OBC, SC, या ST), शुल्क छूट और आरक्षण के लिए उपयोग होता है।",
      },
    },
    schemes: {
      ncs: {
        title: "NCS नौकरी आवेदन",
        subtitle: "रोजगार कार्यालय और राष्ट्रीय करियर पंजीकरण",
      },
      eshram: {
        title: "ई-श्रम (e-Shram) पंजीकरण",
        subtitle: "असंगठित क्षेत्र के श्रमिकों का राष्ट्रीय डेटाबेस पंजीकरण",
      },
      voter: {
        title: "मतदाता पहचान पत्र आवेदन",
        subtitle: "नया मतदाता नामांकन और फोटो पहचान पत्र अनुरोध",
      },
    },
    eligibility: {
      eligible: "100% पात्र",
      partial: "आंशिक रूप से पात्र",
      missingPrefix: "अनुपलब्ध:",
      locked: "पात्रता जांचने के लिए वॉल्ट अनलॉक करें",
      unlockBtn: "पात्रता पूर्वावलोकन अनलॉक करें",
      fixMissing: "अधूरी जानकारी सुधारें",
      unlockAndAutofill: "अनलॉक और ऑटोफ़िल",
    },
    portal: {
      backToDashboard: "सेवा डैशबोर्ड पर वापस जाएं",
      autofillBtn: "SecureAssist ऑटोफ़िल",
      submitBtn: "आवेदन जमा करें",
      downloadPdf: "आधिकारिक रसीद डाउनलोड करें (PDF)",
      printReceipt: "रसीद प्रिंट करें",
      blockchainReceipt: "ब्लॉकचेन रसीद",
    },
  },
};

export function getTranslation(lang) {
  return TRANSLATIONS[lang] || TRANSLATIONS.en;
}
