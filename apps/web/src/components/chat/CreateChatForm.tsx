"use client";

import { FormEvent, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import GroupUserPicker from "@/components/chat/GroupUserPicker";
import { useI18n } from "@/components/i18n/I18nProvider";
import { apiFetch } from "@/lib/api";
import {
  encryptChatKeyForUser,
  generateChatKey,
  getStoredPrivateIdentityKey,
  getStoredPublicIdentityKey,
  storeChatKey,
} from "@/lib/e2ee";

type User = {
  id: string;
  fullName: string;
  phoneNumber: string;
  avatarUrl?: string | null;
  publicIdentityKey?: string | null;
  createdAt: string;
};

type CreatedChat = {
  id: string;
  name: string;
  isGroup: boolean;
  members: {
    id: string;
    userId: string;
    encryptedChatKey?: string | null;
    createdAt?: string;
    user?: User;
  }[];
  createdAt: string;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
};

type CreateChatFormProps = {
  onCreated?: (chat: CreatedChat) => void;
};

async function readJsonSafely(response: Response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export default function CreateChatForm({ onCreated }: CreateChatFormProps) {
  const { user } = useAuth();
  const { t } = useI18n();

  const [name, setName] = useState("");
  const [isGroup, setIsGroup] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function handleToggleUser(userId: string) {
    setSelectedUserIds((previous) =>
      previous.includes(userId)
        ? previous.filter((id) => id !== userId)
        : [...previous, userId],
    );
  }

  async function loadUsers() {
    const response = await apiFetch("/users", {
      auth: true,
    });

    const data = await readJsonSafely(response);

    if (!response.ok || !Array.isArray(data)) {
      throw new Error("Could not load users for encryption.");
    }

    return data as User[];
  }

  async function buildEncryptedMemberKeys(memberIds: string[]) {
    if (!user) {
      throw new Error("User not found.");
    }

    const chatKey = await generateChatKey();
    const myPrivateKey = getStoredPrivateIdentityKey(user.id);
    const myPublicKey = getStoredPublicIdentityKey(user.id);

    if (!myPrivateKey || !myPublicKey) {
      throw new Error("Missing identity key. Please log out and log in again.");
    }

    const uniqueMemberIds = Array.from(new Set([...memberIds, user.id]));
    const users = await loadUsers();

    const encryptedMemberKeys = await Promise.all(
      uniqueMemberIds.map(async (userId) => {
        const matchedUser = users.find((item) => item.id === userId);
        const publicIdentityKey =
          userId === user.id ? myPublicKey : matchedUser?.publicIdentityKey;

        if (!publicIdentityKey) {
          throw new Error(
            `${matchedUser?.fullName || "A selected user"} is missing an encryption key.`,
          );
        }

        const encryptedChatKey = await encryptChatKeyForUser(
          chatKey,
          publicIdentityKey,
          myPrivateKey,
        );

        return {
          userId,
          encryptedChatKey,
        };
      }),
    );

    return {
      chatKey,
      encryptedMemberKeys,
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (!user) {
      setErrorMessage("User not found.");
      return;
    }

    if (!name.trim()) {
      setErrorMessage(t("chats.chatName"));
      return;
    }

    if (selectedUserIds.length === 0) {
      setErrorMessage(t("chats.addMembers"));
      return;
    }

    try {
      setIsSubmitting(true);

      const { chatKey, encryptedMemberKeys } = await buildEncryptedMemberKeys(
        selectedUserIds,
      );

      const response = await apiFetch("/chats", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          name: name.trim(),
          isGroup,
          members: selectedUserIds,
          encryptedMemberKeys,
        }),
      });

      const data = await readJsonSafely(response);

      if (!response.ok) {
        const message =
          data && typeof data === "object" && "message" in data
            ? data.message
            : "Could not create chat.";

        setErrorMessage(
          Array.isArray(message)
            ? message.join(", ")
            : String(message || "Could not create chat."),
        );
        return;
      }

      const createdChat = data as CreatedChat;
      storeChatKey(createdChat.id, chatKey);

      setName("");
      setIsGroup(false);
      setSelectedUserIds([]);
      onCreated?.(createdChat);
    } catch (error) {
      console.error(error);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not create encrypted chat.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="rounded-3xl bg-white">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className="mb-2 block text-sm font-medium text-[#374151]">
            {t("chats.chatName")}
          </label>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={
              isGroup ? t("chats.enterGroupName") : t("chats.enterChatName")
            }
            className="w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-[#1F2937] outline-none transition focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#81D8D0]/20"
          />
        </div>

        <label className="flex items-center gap-3 text-sm text-[#374151]">
          <input
            type="checkbox"
            checked={isGroup}
            onChange={(event) => setIsGroup(event.target.checked)}
          />
          {t("chats.makeGroup")}
        </label>

        <GroupUserPicker
          selectedUserIds={selectedUserIds}
          onToggleUser={handleToggleUser}
        />

        {errorMessage ? (
          <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-2xl bg-[#2A9FD6] px-5 py-3.5 font-semibold text-white transition hover:bg-[#238fc1] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? t("chats.creating") : t("chats.createChat")}
        </button>
      </form>
    </div>
  );
}
