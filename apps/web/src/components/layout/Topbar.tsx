"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import UserAvatar from "@/components/ui/UserAvatar";

type TopbarProps = {
  title: string;
  onNewChat?: () => void;
};

export default function Topbar({ title, onNewChat }: TopbarProps) {
  const router = useRouter();
  const { user, logout, isReady } = useAuth();
  const { t } = useI18n();

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <header className="border-b border-[#E5E7EB] bg-white px-4 py-4 md:px-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-bold text-[#1F2937]">
            {title}
          </h2>
          <p className="mt-1 truncate text-sm text-[#6B7280]">
            {isReady && user
              ? t("topbar.signedInAs", { name: user.fullName })
              : t("topbar.welcome")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:gap-3">
          {isReady && user ? (
            <>
              <div className="flex items-center gap-2">
                <UserAvatar
                  name={user.fullName}
                  avatarUrl={user.avatarUrl}
                  size="sm"
                />
              </div>
            </>
          ) : null}

          {onNewChat && isReady && user ? (
            <button
              onClick={onNewChat}
              className="rounded-2xl bg-[#2A9FD6] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#238fc1]"
            >
              {t("common.newChat")}
            </button>
          ) : null}

          {isReady && user ? (
            <button
              onClick={handleLogout}
              className="rounded-2xl border border-[#FCA5A5] bg-white px-4 py-2 text-sm font-semibold text-[#DC2626] transition hover:bg-red-50"
            >
              {t("common.logout")}
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
