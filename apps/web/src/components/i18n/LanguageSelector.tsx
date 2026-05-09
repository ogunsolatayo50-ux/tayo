"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_LOCALE, LANGUAGES, LocaleCode } from "@/i18n/config";
import { useAppSettings } from "@/components/settings/AppSettingsProvider";
import { useI18n } from "./I18nProvider";

type Props = {
  /** If provided, component is uncontrolled from outside */
  value?: LocaleCode;
  onChange?: (code: LocaleCode) => void;
  /** Compact = just flag + code, full = flag + native label */
  variant?: "compact" | "full";
  className?: string;
};

export default function LanguageSelector({
  value: controlledValue,
  onChange,
  variant = "full",
  className = "",
}: Props) {
  const { languageCode } = useI18n();
  const { updateSettings } = useAppSettings();
  const activeCode = controlledValue ?? normalizeLocaleCode(languageCode);

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const active = LANGUAGES.find((l) => l.code === activeCode) ?? LANGUAGES[0];

  function select(code: LocaleCode) {
    if (onChange) onChange(code);
    else void updateSettings({ languageCode: code });
    setOpen(false);
  }

  return (
    <div ref={ref} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-xl border border-[#D1D5DB] bg-white px-3 py-2 text-sm font-medium text-[#374151] shadow-sm transition hover:border-[#2A9FD6] hover:text-[#2A9FD6] focus:outline-none focus:ring-2 focus:ring-[#81D8D0]/40"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="text-base leading-none">{active.flag}</span>
        {variant === "full" && (
          <span className="max-w-[120px] truncate">{active.label}</span>
        )}
        {variant === "compact" && (
          <span className="uppercase">{active.code}</span>
        )}
        <svg
          className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
        >
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-50 mt-1 max-h-64 w-52 overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white shadow-xl"
          style={{ [activeCode === "ar" || activeCode === "he" ? "right" : "left"]: 0 }}
        >
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              role="option"
              aria-selected={lang.code === activeCode}
              type="button"
              onClick={() => select(lang.code)}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-sm transition hover:bg-[#F0F9FF] ${
                lang.code === activeCode
                  ? "bg-[#EFF6FF] font-semibold text-[#2A9FD6]"
                  : "text-[#374151]"
              }`}
            >
              <span className="text-base">{lang.flag}</span>
              <span className="flex-1 text-start">{lang.label}</span>
              <span className="text-xs text-[#9CA3AF]">{lang.english}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function isLocaleCode(code: string): code is LocaleCode {
  return LANGUAGES.some((language) => language.code === code);
}

function normalizeLocaleCode(code: string): LocaleCode {
  return isLocaleCode(code) ? code : DEFAULT_LOCALE;
}
