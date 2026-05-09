"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import GuestGuard from "@/components/auth/GuestGuard";
import { useI18n } from "@/components/i18n/I18nProvider";

function VerifyPageContent() {
  const searchParams = useSearchParams();
  const { t } = useI18n();

  const phone = searchParams.get("phone") || "";

  return (
    <GuestGuard redirectTo="/chats">
      <main className="min-h-screen bg-[#F5F7FA] px-6 py-10">
        <div className="mx-auto flex min-h-screen max-w-3xl items-center justify-center">
          <div className="w-full rounded-3xl border border-[#E5E7EB] bg-white p-8 text-center shadow-sm">
            <h1 className="text-3xl font-bold text-[#1F2937]">
              {t("auth.sendCode")}
            </h1>

            <p className="mt-4 text-sm text-[#6B7280]">
              {phone
                ? `${t("auth.phoneNumber")}: ${phone}`
                : t("auth.phoneNumber")}
            </p>

            <p className="mt-6 text-[#374151]">
              {t("auth.verifyStepInfo")}
            </p>

            <div className="mt-8">
              <Link
                href="/chats"
                className="inline-flex rounded-2xl bg-[#2A9FD6] px-5 py-3 font-semibold text-white transition hover:bg-[#238fc1]"
              >
                {t("chats.title")}
              </Link>
            </div>
          </div>
        </div>
      </main>
    </GuestGuard>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={null}>
      <VerifyPageContent />
    </Suspense>
  );
}
