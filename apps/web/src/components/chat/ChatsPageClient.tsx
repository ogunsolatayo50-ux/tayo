"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ChatList from "@/components/chat/ChatList";
import CreateChatForm from "@/components/chat/CreateChatForm";
import SharedContentSidebar from "@/components/chat/SharedContentSidebar";
import UserSearchList from "@/components/chat/UserSearchList";
import MainUserProfilePanel from "@/components/profile/MainUserProfilePanel";
import StoriesDock from "@/components/stories/StoriesDock";
import { useAuth } from "@/components/auth/AuthProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import AppShell from "@/components/layout/AppShell";
import { apiFetch } from "@/lib/api";

type ChatMember = {
  id: string;
  userId: string;
  createdAt?: string;
  user?: {
    id: string;
    fullName: string;
    phoneNumber: string;
    createdAt?: string;
    avatarUrl?: string | null;
    username?: string | null;
    bio?: string | null;
  };
};

type CreatedChat = {
  id: string;
  name: string;
  isGroup: boolean;
  members: ChatMember[];
  createdAt: string;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
};

type User = {
  id: string;
  fullName: string;
  phoneNumber: string;
  avatarUrl?: string | null;
  username?: string | null;
  bio?: string | null;
  createdAt?: string;
};

type ApiErrorResponse = {
  message?: string | string[];
};

async function readJsonSafely(response: Response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function getApiErrorMessage(data: unknown, fallbackMessage: string) {
  if (!data || typeof data !== "object" || !("message" in data)) {
    return fallbackMessage;
  }

  const { message } = data as ApiErrorResponse;

  if (Array.isArray(message)) {
    return message.join(", ");
  }

  if (typeof message === "string") {
    return message;
  }

  return fallbackMessage;
}

export default function ChatsPageClient() {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useI18n();

  const [refreshKey, setRefreshKey] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function handleCreated(chat: CreatedChat) {
    setRefreshKey((value) => value + 1);
    setIsModalOpen(false);
    router.push(`/chats/${chat.id}`);
  }

  async function createDirectChat(selectedUser: User) {
    if (!user) {
      throw new Error("User not found.");
    }

    const response = await apiFetch("/chats", {
      method: "POST",
      auth: true,
      body: JSON.stringify({
        name: selectedUser.fullName,
        isGroup: false,
        members: [selectedUser.id],
      }),
    });

    const data = await readJsonSafely(response);

    if (!response.ok) {
      throw new Error(getApiErrorMessage(data, "Could not create chat."));
    }

    return data as CreatedChat;
  }

  async function handleSelectUser(selectedUser: User) {
    try {
      setErrorMessage("");
      const createdChat = await createDirectChat(selectedUser);
      handleCreated(createdChat);
    } catch (error) {
      console.error(error);
      setErrorMessage(
        error instanceof Error ? error.message : "Could not create chat.",
      );
    }
  }

  return (
    <AppShell title={t("chats.title")} onNewChat={() => setIsModalOpen(true)}>
      <div className="grid gap-6 px-4 pb-6 pt-4 md:px-6 xl:grid-cols-[360px_minmax(0,1fr)_360px]">
        <div className="hidden h-[calc(100vh-170px)] min-h-[520px] min-w-0 flex-col gap-4 xl:flex xl:h-[calc(100vh-140px)]">
          <div className="min-h-[260px] max-h-[50%] shrink-0 overflow-y-auto rounded-[28px]">
            <ChatList
              refreshKey={refreshKey}
              activeChatId={undefined}
              showStoriesInline={false}
            />
          </div>
          <SharedContentSidebar
            variant="desktop"
            className="min-h-[320px] flex-1"
          />
        </div>

        <div className="xl:hidden">
          <ChatList refreshKey={refreshKey} activeChatId={undefined} />
        </div>

        <SharedContentSidebar variant="drawer" />

        <div className="hidden min-w-0 flex-col gap-4 xl:flex">
          <StoriesDock variant="desktop" className="shrink-0" />

          <div className="flex min-h-[400px] flex-1 items-center justify-center rounded-3xl border border-dashed border-[#D1D5DB] bg-white text-center text-[#9CA3AF] shadow-sm">
            <div className="px-8">
              <p className="text-lg font-semibold text-[#6B7280]">
                {t("chats.selectOrCreate")}
              </p>
              <p className="mt-2 text-sm">{t("chats.startConversationHint")}</p>

              {errorMessage ? (
                <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                  {errorMessage}
                </p>
              ) : null}
            </div>
          </div>
        </div>

        <MainUserProfilePanel />
      </div>

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 py-6">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl md:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[#1F2937]">
                  {t("chats.startNewChat")}
                </h3>
                <p className="mt-1 text-sm text-[#6B7280]">
                  {t("chats.selectOrCreate")}
                </p>
              </div>

              <button
                onClick={() => {
                  setErrorMessage("");
                  setIsModalOpen(false);
                }}
                className="rounded-xl px-3 py-1.5 text-sm text-[#6B7280] transition hover:bg-[#F3F4F6] hover:text-[#111827]"
              >
                {t("common.close")}
              </button>
            </div>

            {errorMessage ? (
              <p className="mb-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                {errorMessage}
              </p>
            ) : null}

            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#6B7280]">
                  {t("chats.searchUsers")}
                </h4>
                <UserSearchList onSelectUser={handleSelectUser} />
              </div>

              <div>
                <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[#6B7280]">
                  {t("chats.orCreateManually")}
                </h4>
                <CreateChatForm onCreated={handleCreated} />
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
