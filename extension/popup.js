const STORAGE_KEY = "profile";
const AUTOFILL_MESSAGE = "IDENTITYVAULT_AUTOFILL";

const autofillButton = document.getElementById("autofill");
const statusEl = document.getElementById("status");
const summaryEl = document.getElementById("profileSummary");
const dotEl = document.getElementById("profileDot");
const jsonEl = document.getElementById("profileJson");
const saveButton = document.getElementById("save");
const clearButton = document.getElementById("clear");

function setStatus(text, tone = "") {
  statusEl.textContent = text;
  statusEl.className = tone;
}

function maskAadhaar(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";
  return `XXXX XXXX ${digits.slice(-4)}`;
}

function describeProfile(profile) {
  if (!profile) {
    return "<strong>No profile saved</strong>Paste your profile JSON below to get started.";
  }

  const name = profile.fullName || "Unnamed profile";
  const aadhaar = maskAadhaar(profile.aadhaar);
  const details = [profile.dob, aadhaar].filter(Boolean).join(" · ");

  return `<strong>${escapeHtml(name)}</strong>${escapeHtml(details || "Profile ready for autofill")}`;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function getProfile() {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  return stored[STORAGE_KEY] || null;
}

async function refresh() {
  const profile = await getProfile();
  summaryEl.innerHTML = describeProfile(profile);
  dotEl.classList.toggle("ready", Boolean(profile));
  jsonEl.value = profile ? JSON.stringify(profile, null, 2) : "";
}

function parseProfileJson(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) throw new Error("Paste your profile JSON first.");

  const parsed = JSON.parse(trimmed);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Profile JSON must be an object.");
  }

  return parsed;
}

async function sendAutofillToTab(tabId, profile) {
  try {
    return await chrome.tabs.sendMessage(tabId, {
      type: AUTOFILL_MESSAGE,
      profile,
    });
  } catch {
    // The page was open before the extension was installed/reloaded, so the
    // declared content script is missing. Inject it once and retry.
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"],
    });

    return chrome.tabs.sendMessage(tabId, {
      type: AUTOFILL_MESSAGE,
      profile,
    });
  }
}

autofillButton.addEventListener("click", async () => {
  const profile = await getProfile();

  if (!profile) {
    setStatus("No profile saved yet. Open Extension profile below and save one.", "error");
    document.getElementById("profilePanel").open = true;
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id) {
    setStatus("No active tab found.", "error");
    return;
  }

  if (/^(chrome|edge|about|chrome-extension|devtools):/i.test(tab.url || "")) {
    setStatus("Chrome does not allow extensions on this page. Open the portal first.", "error");
    return;
  }

  autofillButton.disabled = true;
  autofillButton.textContent = "Filling…";
  setStatus("Looking for matching fields…");

  try {
    const response = await sendAutofillToTab(tab.id, profile);

    if (!response?.ok) {
      setStatus(response?.error || "Autofill failed on this page.", "error");
    } else if (response.filledCount === 0) {
      setStatus("No matching fields found. Reload the page and try again.", "warn");
    } else {
      setStatus(
        `Filled ${response.filledCount} field(s): ${response.filled.join(", ")}. Review before submitting.`,
        "success",
      );
    }
  } catch {
    setStatus("Could not reach this page. Reload the portal and try again.", "error");
  } finally {
    autofillButton.disabled = false;
    autofillButton.textContent = "Autofill Form";
  }
});

saveButton.addEventListener("click", async () => {
  try {
    const profile = parseProfileJson(jsonEl.value);
    await chrome.storage.local.set({ [STORAGE_KEY]: profile });
    await refresh();
    setStatus("Profile saved to chrome.storage.local.", "success");
  } catch (error) {
    setStatus(
      error instanceof SyntaxError ? "That is not valid JSON." : error.message,
      "error",
    );
  }
});

clearButton.addEventListener("click", async () => {
  await chrome.storage.local.remove(STORAGE_KEY);
  await refresh();
  setStatus("Stored profile cleared.");
});

refresh();
