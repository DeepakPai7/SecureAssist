export const PROFILE_STORAGE_KEY = "identityVault.profile";

export const EMPTY_PROFILE = {
  fullName: "",
  dob: "",
  gender: "",
  aadhaar: "",
  pan: "",
  phone: "",
  address: "",
  education: "",
};

export const GENDERS = ["Female", "Male", "Other", "Prefer not to say"];

export const EDUCATION_LEVELS = [
  "Below 10th",
  "10th Pass",
  "12th Pass",
  "Diploma",
  "Graduate",
  "Post Graduate",
  "Doctorate",
];

/**
 * Reads the vault profile from localStorage. Safe to call on the client only.
 */
export function loadProfile() {
  if (typeof window === "undefined") return { ...EMPTY_PROFILE };

  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { ...EMPTY_PROFILE };
    return { ...EMPTY_PROFILE, ...JSON.parse(raw) };
  } catch {
    return { ...EMPTY_PROFILE };
  }
}

export function saveProfile(profile) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export function profileCompletion(profile) {
  const fields = Object.keys(EMPTY_PROFILE);
  const filled = fields.filter((key) => String(profile[key] ?? "").trim()).length;
  return Math.round((filled / fields.length) * 100);
}

export function maskSecret(value, visible = 4) {
  const text = String(value ?? "").replace(/\s+/g, "");
  if (!text) return "Not provided";
  if (text.length <= visible) return text;
  return `${"•".repeat(text.length - visible)}${text.slice(-visible)}`;
}
