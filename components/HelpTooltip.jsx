"use client";

import React, { useState } from "react";
import { getTranslation } from "@/lib/i18n";

/**
 * Plain-English Help (?) toggle button with localized explanations (English / Kannada / Hindi).
 */
export default function HelpTooltip({ topicKey, label, lang = "en" }) {
  const [open, setOpen] = useState(false);
  const dict = getTranslation(lang);
  const entry = dict?.help?.[topicKey] || getTranslation("en").help[topicKey];

  if (!entry) return null;

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Help for ${label || entry.term}`}
        title={entry.term}
        className="ml-1.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-blue-300 bg-blue-50 text-[10px] font-bold text-blue-700 transition hover:bg-blue-600 hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-300"
      >
        ?
      </button>

      {open && (
        <span
          role="note"
          className="absolute left-0 top-6 z-30 w-64 rounded-xl border border-blue-200 bg-slate-900 p-3 text-[11px] font-normal normal-case leading-relaxed text-slate-100 shadow-xl"
        >
          <span className="mb-1 flex items-center justify-between font-semibold text-blue-300">
            <span>{entry.term}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer text-slate-400 hover:text-white"
              aria-label="Close help"
            >
              ✕
            </button>
          </span>
          <span className="block text-slate-200">{entry.explanation}</span>
        </span>
      )}
    </span>
  );
}
