"use client";

import { useCallback, useMemo, useState } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import UserAvatar from "@/components/ui/UserAvatar";
import UserSearchList from "@/components/chat/UserSearchList";

type User = {
  id: string;
  fullName: string;
  phoneNumber: string;
  avatarUrl?: string | null;
  publicIdentityKey?: string | null;
  createdAt?: string;
};

type GroupUserPickerProps = {
  selectedUserIds?: string[];
  selectedUsers?: User[];
  excludeUserIds?: string[];
  maxUsers?: number;
  disabled?: boolean;
  requireEncryptionKey?: boolean;
  onToggleUser?: (userId: string) => void;
  onChange?: (users: User[]) => void;
};

export default function GroupUserPicker({
  selectedUserIds = [],
  selectedUsers = [],
  excludeUserIds = [],
  maxUsers,
  disabled = false,
  requireEncryptionKey = true,
  onToggleUser,
  onChange,
}: GroupUserPickerProps) {
  const { t } = useI18n();

  const [localSelectedUsers, setLocalSelectedUsers] =
    useState<User[]>(selectedUsers);
  const [warningMessage, setWarningMessage] = useState("");

  const selectedIds = useMemo(() => {
    const ids = new Set<string>();

    selectedUserIds.forEach((id) => ids.add(id));
    localSelectedUsers.forEach((user) => ids.add(user.id));

    return Array.from(ids);
  }, [localSelectedUsers, selectedUserIds]);

  const selectedUsersById = useMemo(() => {
    const map = new Map<string, User>();

    selectedUsers.forEach((user) => map.set(user.id, user));
    localSelectedUsers.forEach((user) => map.set(user.id, user));

    return map;
  }, [localSelectedUsers, selectedUsers]);

  const selectedUsersForDisplay = useMemo(() => {
    return selectedIds
      .map((id) => selectedUsersById.get(id))
      .filter((user): user is User => Boolean(user));
  }, [selectedIds, selectedUsersById]);

  const selectedCountLabel =
    selectedIds.length === 1
      ? t("chats.selectedMembers", { count: selectedIds.length })
      : t("chats.selectedMembersPlural", { count: selectedIds.length });

  const handleSelectUser = useCallback(
    (user: User) => {
      setWarningMessage("");

      if (disabled) return;

      if (selectedIds.includes(user.id)) {
        return;
      }

      if (typeof maxUsers === "number" && selectedIds.length >= maxUsers) {
        setWarningMessage(`You can select up to ${maxUsers} users.`);
        return;
      }

      if (requireEncryptionKey && !user.publicIdentityKey) {
        setWarningMessage(
          `${user.fullName} is missing an encryption key. Ask them to log in again.`,
        );
        return;
      }

      const updatedUsers = [...localSelectedUsers, user];

      setLocalSelectedUsers(updatedUsers);
      onToggleUser?.(user.id);
      onChange?.(updatedUsers);
    },
    [
      disabled,
      localSelectedUsers,
      maxUsers,
      onChange,
      onToggleUser,
      requireEncryptionKey,
      selectedIds,
    ],
  );

  const handleRemoveUser = useCallback(
    (userId: string) => {
      setWarningMessage("");

      if (disabled) return;

      const updatedUsers = localSelectedUsers.filter(
        (user) => user.id !== userId,
      );

      setLocalSelectedUsers(updatedUsers);
      onToggleUser?.(userId);
      onChange?.(updatedUsers);
    },
    [disabled, localSelectedUsers, onChange, onToggleUser],
  );

  return (
    <div className="space-y-4">
      <UserSearchList
        selectedUserIds={selectedIds}
        excludeUserIds={excludeUserIds}
        requireEncryptionKey={requireEncryptionKey}
        disabled={disabled}
        onSelectUser={handleSelectUser}
      />

      {selectedIds.length > 0 ? (
        <div className="space-y-3">
          <p className="text-sm font-medium text-[#2A9FD6]">
            {selectedCountLabel}
          </p>

          <div className="flex flex-wrap gap-2">
            {selectedUsersForDisplay.map((user) => (
              <div
                key={user.id}
                className="flex max-w-full items-center gap-2 rounded-full border border-[#81D8D0] bg-[#F0FDFA] px-3 py-2"
              >
                <UserAvatar
                  name={user.fullName}
                  avatarUrl={user.avatarUrl}
                  size="sm"
                />

                <span className="max-w-[160px] truncate text-sm font-medium text-[#0F766E]">
                  {user.fullName}
                </span>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleRemoveUser(user.id)}
                  className="rounded-full px-2 text-sm font-bold text-[#DC2626] transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label={`Remove ${user.fullName}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {warningMessage ? (
        <p className="rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-700">
          {warningMessage}
        </p>
      ) : null}
    </div>
  );
}
