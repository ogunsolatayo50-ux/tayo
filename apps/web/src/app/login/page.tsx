"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import LanguageSelector from "@/components/i18n/LanguageSelector";
import { apiUrl } from "@/lib/api";

type LoginResponse = {
  accessToken: string;
  user: {
    id: string;
    fullName: string;
    phoneNumber: string;
    username?: string | null;
    avatarUrl?: string | null;
    createdAt: string;
    updatedAt?: string;
    settings?: {
      id: string;
      userId: string;
      languageCode: string;
      themeCode: string;
      createdAt: string;
      updatedAt?: string;
    } | null;
  };
};

async function readJsonSafely(response: Response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, user, isReady } = useAuth();
  const { t, dir } = useI18n();

  // identifier can be phone (+123…) or @username or just username
  const [identifier, setIdentifier] = useState(searchParams.get("phone") || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isPhone = identifier.startsWith("+");

  useEffect(() => {
    if (isReady && user) router.push("/chats");
  }, [isReady, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedId = identifier.trim();
    if (!normalizedId) {
      setErrorMessage(t("auth.loginWith"));
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage("");

      const response = await fetch(apiUrl("/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: normalizedId,
          password: password || undefined,
        }),
      });

      const data = (await readJsonSafely(response)) as LoginResponse | null;

      if (!response.ok || !data?.accessToken || !data?.user) {
        const msg =
          data && typeof data === "object" && "message" in data
            ? String((data as { message: string }).message)
            : t("auth.invalidCredentials") ?? "Invalid credentials.";
        setErrorMessage(msg);
        return;
      }

      login(data.user, data.accessToken);
      router.push("/chats");
    } catch {
      setErrorMessage(t("common.error") ?? "Could not connect to the server.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-8" dir={dir}>
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-[2rem] bg-white shadow-xl md:grid-cols-2">

          {/* ── Brand panel ── */}
          <section className="hidden bg-gradient-to-br from-[#2A9FD6] via-[#81D8D0] to-[#EFFFFD] p-10 text-white md:flex md:flex-col md:justify-between">
            <div>
              <h1 className="text-4xl font-black tracking-tight">Babble</h1>
              <p className="mt-4 max-w-sm text-lg font-medium text-white/90">
                {t("auth.signupSubtitle")}
              </p>
            </div>
            <div className="rounded-3xl bg-white/15 p-5 backdrop-blur">
              <p className="text-sm font-semibold uppercase tracking-wide text-white/80">
                Private by design
              </p>
              <p className="mt-2 text-sm text-white/90">
                End-to-end encrypted · Zero ads · Open protocol
              </p>
            </div>
          </section>

          {/* ── Form panel ── */}
          <section className="p-6 sm:p-10">
            <div className="mx-auto max-w-md">

              {/* Language selector top-right */}
              <div className="mb-6 flex justify-end">
                <LanguageSelector variant="compact" />
              </div>

              <div className="mb-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#2A9FD6]">
                  {t("auth.welcomeBack") ?? "Welcome back"}
                </p>
                <h2 className="mt-2 text-3xl font-black text-[#1F2937]">
                  {t("auth.login")}
                </h2>
                <p className="mt-2 text-sm text-[#6B7280]">
                  {t("auth.loginWith")}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">

                {/* Identifier */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#374151]">
                    {isPhone ? t("auth.phone") : t("auth.username")}
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t("auth.loginWith")}
                    autoComplete="username tel"
                    className="w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-[#1F2937] outline-none transition focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#81D8D0]/20"
                  />
                  <p className="mt-1 text-xs text-[#9CA3AF]">
                    e.g. +2348012345678 or @johndoe
                  </p>
                </div>

                {/* Password */}
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#374151]">
                    {t("auth.password")}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="current-password"
                      className="w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 pr-12 text-[#1F2937] outline-none transition focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#81D8D0]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute inset-y-0 right-3 flex items-center text-[#9CA3AF] hover:text-[#374151]"
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" strokeLinecap="round" strokeLinejoin="round"/>
                          <line x1="1" y1="1" x2="23" y2="23" strokeLinecap="round"/>
                        </svg>
                      ) : (
                        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" strokeLinecap="round" strokeLinejoin="round"/>
                          <circle cx="12" cy="12" r="3"/>
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {errorMessage && (
                  <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-2xl bg-[#2A9FD6] px-5 py-3.5 font-semibold text-white transition hover:bg-[#238fc1] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? `${t("common.loading")}` : t("auth.login")}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-[#6B7280]">
                {t("auth.noAccount")}{" "}
                <Link href="/signup" className="font-semibold text-[#2A9FD6] hover:underline">
                  {t("auth.signup")}
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
