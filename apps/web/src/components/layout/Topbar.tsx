"use client";

import { FormEvent, useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import UserAvatar from "@/components/ui/UserAvatar";

type TopbarProps = {
  onNewChat?: () => void;
};

export default function Topbar({ onNewChat }: TopbarProps) {
  const router = useRouter();
  const { user, logout, isReady } = useAuth();
  const { t } = useI18n();
  const [globalQuery, setGlobalQuery] = useState("");

  function handleLogout() {
    logout();
    router.push("/login");
  }

  function handleGlobalSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const query = globalQuery.trim();

    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("babbleGlobalSearch", query);
      window.dispatchEvent(
        new CustomEvent("babble:global-search", { detail: query }),
      );
    }

    router.push("/chats");
  }

  return (
    <header className="border-b border-[#E5E7EB] bg-white px-4 py-3 md:px-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-end">
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
          <form
            onSubmit={handleGlobalSearch}
            className="flex h-10 min-w-[170px] max-w-xs flex-1 items-center gap-2 rounded-full bg-[#F5F7FA] px-3 ring-1 ring-[#E5E7EB] focus-within:ring-[#2A9FD6]"
            role="search"
          >
            <Search className="h-4 w-4 shrink-0 text-[#6B7280]" />
            <input
              value={globalQuery}
              onChange={(event) => setGlobalQuery(event.target.value)}
              placeholder={t("common.search")}
              className="min-w-0 flex-1 bg-transparent text-sm text-[#1F2937] outline-none placeholder:text-[#9CA3AF]"
              aria-label="Global search"
            />
          </form>

          {isReady && user ? (
            <p className="truncate text-sm font-semibold text-[#1F2937]">
              {t("topbar.signedInAs", { name: user.fullName })}
            </p>
          ) : (
            <p className="truncate text-sm font-semibold text-[#6B7280]">
              {t("topbar.welcome")}
            </p>
          )}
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
