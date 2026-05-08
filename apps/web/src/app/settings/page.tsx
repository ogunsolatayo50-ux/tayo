"use client";

import AuthGuard from "@/components/auth/AuthGuard";
import AppShell from "@/components/layout/AppShell";
import { useI18n } from "@/components/i18n/I18nProvider";
import {
  APP_FRAME_STYLES,
  APP_LANGUAGES,
  APP_THEMES,
  ProfileFrameStyle,
  useAppSettings,
} from "@/components/settings/AppSettingsProvider";

function SettingsPageContent() {
  const { settings, updateSettings, isLoading } = useAppSettings();
  const { t } = useI18n();

  return (
    <AppShell title={t("settings.title")}>
      <div className="mx-auto max-w-3xl px-6 pb-10 pt-6">
        <div className="space-y-6 rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
          <div>
            <h3 className="text-lg font-semibold text-[#1F2937]">
              {t("settings.languageTitle")}
            </h3>
            <p className="mt-1 text-sm text-[#6B7280]">
              {t("settings.languageDescription")}
            </p>

            <select
              value={settings.languageCode}
              onChange={(event) =>
                void updateSettings({ languageCode: event.target.value })
              }
              className="mt-4 w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none"
              disabled={isLoading}
            >
              {APP_LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.label}
                </option>
              ))}
            </select>
          </div>

          <div className="border-t border-[#E5E7EB] pt-6">
            <h3 className="text-lg font-semibold text-[#1F2937]">
              {t("settings.themeTitle")}
            </h3>
            <p className="mt-1 text-sm text-[#6B7280]">
              {t("settings.themeDescription")}
            </p>

            <select
              value={settings.themeCode}
              onChange={(event) =>
                void updateSettings({ themeCode: event.target.value })
              }
              className="mt-4 w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none"
              disabled={isLoading}
            >
              {APP_THEMES.map((theme) => (
                <option key={theme.code} value={theme.code}>
                  {theme.label}
                </option>
              ))}
            </select>
          </div>

          <div className="border-t border-[#E5E7EB] pt-6">
            <h3 className="text-lg font-semibold text-[#1F2937]">
              Avatar and video frame
            </h3>
            <p className="mt-1 text-sm text-[#6B7280]">
              Choose the shared shape style for avatars and video message
              frames.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {APP_FRAME_STYLES.map((frameStyle) => {
                const isSelected =
                  settings.profileFrameStyle === frameStyle.code;

                return (
                  <button
                    key={frameStyle.code}
                    type="button"
                    disabled={isLoading}
                    onClick={() =>
                      void updateSettings({
                        profileFrameStyle: frameStyle.code as ProfileFrameStyle,
                      })
                    }
                    className={`rounded-2xl border px-2 py-2 text-left text-xs transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected
                        ? "border-sky-400 bg-sky-50 shadow-sm"
                        : "border-sky-200 bg-white hover:bg-sky-50"
                    }`}
                  >
                    <div className="mb-2 flex h-12 items-center justify-center">
                      {frameStyle.code === "circle" ? (
                        <span className="block h-9 w-9 rounded-full bg-sky-400" />
                      ) : frameStyle.code === "curved-rhombus" ? (
                        <span className="block h-9 w-9 rotate-45 rounded-[10px] bg-sky-400" />
                      ) : (
                        <span className="block h-9 w-9 rounded-[12px] bg-sky-400" />
                      )}
                    </div>

                    <p className="sr-only">
                      {frameStyle.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function SettingsPage() {
  return (
    <AuthGuard>
      <SettingsPageContent />
    </AuthGuard>
  );
}
