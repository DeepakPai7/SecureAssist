/**
 * IdentityVault Autofill — content script (Manifest V3)
 *
 * Government portals use unpredictable ids, so every field is scored against
 * attribute hints (id / name / placeholder / label) and nearby visible text.
 * Only text-like fields are filled; the script never clicks submit, never
 * touches OTP fields, and never overwrites a field the user already filled.
 */
(() => {
  if (window.__identityVaultAutofillLoaded) return;
  window.__identityVaultAutofillLoaded = true;

  const RULES = [
    {
      key: "fullName",
      label: "Full Name",
      keywords: [
        /full\s*name/,
        /applicant\s*name/,
        /candidate\s*name/,
        /voter\s*name/,
        /student\s*name/,
        /\bfname\b/,
        /\bname\b/,
      ],
      negatives: [/father/, /mother/, /guardian/, /spouse/, /husband/, /wife/, /nominee/, /organisation/, /organization/, /bank/, /school/],
    },
    {
      key: "dob",
      label: "Date of Birth",
      keywords: [
        /date\s*of\s*birth/,
        /\bdob\b/,
        /\bbirth\s*date\b/,
        /\bbirthdate\b/,
        /\bd\s*o\s*b\b/,
      ],
      negatives: [/issue/, /submission/, /application\s*date/, /registration\s*date/, /appointment/, /expiry/],
      hints: (el) => (el.type === "date" ? 2 : 0),
    },
    {
      key: "aadhaar",
      label: "Aadhaar Number",
      keywords: [/aadhaar/, /aadhar/, /\badhar\b/, /uidai/, /\buid\b/],
      negatives: [/vid\b/, /enrol+ment/],
      hints: (el) => {
        let score = 0;
        if (String(el.maxLength) === "12") score += 1;
        if (el.inputMode === "numeric") score += 1;
        return score;
      },
    },
    {
      key: "pan",
      label: "PAN Number",
      keywords: [/\bpan\b/, /pan\s*(number|no|card)/, /income\s*tax/],
      negatives: [/panchayat/, /pancard\s*holder\s*name/],
      hints: (el) => (String(el.maxLength) === "10" ? 1 : 0),
    },
    {
      key: "phone",
      label: "Phone Number",
      keywords: [/phone/, /mobile/, /contact\s*(number|no)?/, /\bcell\b/, /telephone/, /whatsapp/],
      negatives: [/otp/, /\boffice\b/, /landline/, /parent/, /guardian/],
      hints: (el) => (el.type === "tel" ? 2 : 0),
    },
    {
      key: "gender",
      label: "Gender",
      keywords: [/\bgender\b/, /\bsex\b/],
      negatives: [],
    },
    {
      key: "address",
      label: "Address",
      keywords: [/address/, /\baddr\b/, /residence/, /street/, /locality/, /permanent/, /communication/],
      negatives: [/email/, /pin\s*code/, /pincode/, /post\s*office/, /district/, /state\b/, /country/],
    },
    {
      key: "education",
      label: "Education Level",
      keywords: [/education/, /qualification/, /highest\s*degree/, /academic/],
      negatives: [],
    },
  ];

  const SKIP_INPUT_TYPES = new Set([
    "submit",
    "button",
    "reset",
    "image",
    "hidden",
    "file",
    "checkbox",
    "radio",
    "password",
    "range",
    "color",
  ]);

  function normalize(text) {
    return String(text || "")
      .replace(/[_\-.:/\\]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function labelTextsFor(el) {
    const texts = [];

    if (el.labels) {
      for (const label of el.labels) texts.push(label.textContent);
    }

    if (el.id) {
      try {
        document
          .querySelectorAll(`label[for="${CSS.escape(el.id)}"]`)
          .forEach((label) => texts.push(label.textContent));
      } catch {
        /* ignore invalid selectors */
      }
    }

    const wrappingLabel = el.closest("label");
    if (wrappingLabel) texts.push(wrappingLabel.textContent);

    // Old table layouts: <tr><td>Full Name</td><td><input ...></td></tr>
    const cell = el.closest("td, th");
    if (cell?.previousElementSibling) {
      texts.push(cell.previousElementSibling.textContent);
    }

    const row = el.closest("tr");
    if (row) texts.push(row.textContent);

    if (el.parentElement) texts.push(el.parentElement.textContent);

    return texts.join(" ");
  }

  function signalsFor(el) {
    const dataset = Object.values(el.dataset || {}).join(" ");
    const attrs = [
      el.id,
      el.className,
      el.getAttribute("name"),
      el.getAttribute("placeholder"),
      el.getAttribute("aria-label"),
      el.getAttribute("title"),
      el.getAttribute("autocomplete"),
      el.getAttribute("formcontrolname"),
      el.getAttribute("ng-model"),
      dataset,
    ]
      .filter(Boolean)
      .join(" ");

    return {
      attrs: normalize(attrs),
      near: normalize(labelTextsFor(el)),
    };
  }

  function scoreRule(rule, el, signals) {
    let score = 0;

    for (const keyword of rule.keywords) {
      if (keyword.test(signals.attrs)) score += 4;
      if (keyword.test(signals.near)) score += 3;
    }

    for (const negative of rule.negatives || []) {
      if (negative.test(signals.attrs)) score -= 6;
      if (negative.test(signals.near)) score -= 2;
    }

    if (typeof rule.hints === "function") score += rule.hints(el);

    return score;
  }

  function bestRuleFor(el) {
    const signals = signalsFor(el);
    let best = null;

    for (const rule of RULES) {
      const score = scoreRule(rule, el, signals);
      if (score >= 3 && (!best || score > best.score)) {
        best = { rule, score };
      }
    }

    return best?.rule || null;
  }

  function isFillable(el) {
    if (el.disabled || el.readOnly) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    if (el.tagName === "INPUT" && SKIP_INPUT_TYPES.has(el.type)) return false;

    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;

    const current = String(el.value ?? "").trim();
    return current === "";
  }

  function normalizeDate(value) {
    const text = String(value || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;

    const match = text.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
    if (match) {
      const [, day, month, year] = match;
      return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }

    return text;
  }

  function formatDateFor(el, isoDate) {
    const formatHint = `${el.getAttribute("placeholder") || ""} ${el.getAttribute("data-format") || ""}`;

    if (el.type === "date") return isoDate;

    if (/dd[/\-.]mm[/\-.]yyyy/i.test(formatHint)) {
      const [year, month, day] = isoDate.split("-");
      if (year && month && day) return `${day}/${month}/${year}`;
    }

    return isoDate;
  }

  function valueFor(rule, el, profile) {
    const raw = profile?.[rule.key];
    if (raw === undefined || raw === null || String(raw).trim() === "") return "";

    const value = String(raw).trim();

    switch (rule.key) {
      case "dob":
        return formatDateFor(el, normalizeDate(value));
      case "aadhaar":
        return value.replace(/\D/g, "").slice(0, 12);
      case "phone":
        return value.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "").slice(-10);
      case "pan":
        return value.toUpperCase().replace(/\s+/g, "");
      default:
        return value;
    }
  }

  function setInputValue(el, value) {
    const prototype =
      el.tagName === "TEXTAREA"
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;

    if (setter) setter.call(el, value);
    else el.value = value;

    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function setSelectValue(el, value) {
    const target = normalize(value);
    const options = Array.from(el.options || []);
    if (!options.length || !target) return false;

    const match =
      options.find((option) => normalize(option.value) === target) ||
      options.find((option) => normalize(option.textContent) === target) ||
      options.find(
        (option) =>
          normalize(option.textContent).includes(target) ||
          target.includes(normalize(option.textContent)),
      );

    if (!match) return false;

    const setter = Object.getOwnPropertyDescriptor(
      window.HTMLSelectElement.prototype,
      "value",
    )?.set;

    if (setter) setter.call(el, match.value);
    else el.value = match.value;

    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    return true;
  }

  function fillField(el, rule, profile) {
    const value = valueFor(rule, el, profile);
    if (!value) return false;

    if (el.tagName === "SELECT") return setSelectValue(el, value);

    try {
      el.focus({ preventScroll: true });
    } catch {
      /* older browsers */
    }
    setInputValue(el, value);
    return true;
  }

  function autofill(profile) {
    if (!profile || typeof profile !== "object") {
      return { ok: false, error: "No profile found. Save your profile in the extension first." };
    }

    const elements = document.querySelectorAll("input, select, textarea");
    const filledKeys = new Set();
    const filledLabels = [];

    for (const el of elements) {
      if (!isFillable(el)) continue;

      const rule = bestRuleFor(el);
      if (!rule || filledKeys.has(rule.key)) continue;

      if (fillField(el, rule, profile)) {
        filledKeys.add(rule.key);
        filledLabels.push(rule.label);
      }
    }

    if (filledLabels.length > 0) {
      console.log(
        `[IdentityVault] Autofill complete — ${filledLabels.length} field(s): ${filledLabels.join(", ")}`,
      );
    } else {
      console.warn(
        "[IdentityVault] No matching fields found. The page may load the form in an iframe or render it later.",
      );
    }

    return {
      ok: true,
      filledCount: filledLabels.length,
      filled: filledLabels,
      url: window.location.href,
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "IDENTITYVAULT_AUTOFILL") return undefined;

    try {
      sendResponse(autofill(message.profile));
    } catch (error) {
      sendResponse({ ok: false, error: error?.message || "Autofill failed." });
    }

    return undefined;
  });
})();
