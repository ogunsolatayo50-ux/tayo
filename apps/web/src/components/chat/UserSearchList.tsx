"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "@/components/i18n/I18nProvider";
import UserAvatar from "@/components/ui/UserAvatar";
import { apiFetch } from "@/lib/api";

type User = {
  id: string;
  fullName: string;
  phoneNumber: string;
  avatarUrl?: string | null;
  publicIdentityKey?: string | null;
  createdAt: string;
};

type UsersResponse =
  | User[]
  | {
      users?: User[];
      items?: User[];
      nextCursor?: string | null;
      hasMore?: boolean;
    };

type UserSearchListProps = {
  onSelectUser?: (user: User) => void;
  onSelect?: (user: User) => void;
  selectedUserIds?: string[];
  excludeUserIds?: string[];
  requireEncryptionKey?: boolean;
  disabled?: boolean;
  maxHeightClassName?: string;
};

async function readJsonSafely(response: Response): Promise<UsersResponse | null> {
  const text = await response.text();
  return text ? (JSON.parse(text) as UsersResponse) : null;
}

function normalizeUsersResponse(data: UsersResponse | null) {
  if (Array.isArray(data)) {
    return {
      users: data,
      nextCursor: null,
      hasMore: false,
    };
  }

  return {
    users: Array.isArray(data?.users)
      ? data.users
      : Array.isArray(data?.items)
        ? data.items
        : [],
    nextCursor: typeof data?.nextCursor === "string" ? data.nextCursor : null,
    hasMore: Boolean(data?.hasMore),
  };
}

export default function UserSearchList({
  onSelectUser,
  onSelect,
  selectedUserIds = [],
  excludeUserIds = [],
  requireEncryptionKey = true,
  disabled = false,
  maxHeightClassName = "max-h-72",
}: UserSearchListProps) {
  const { t } = useI18n();

  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMoreUsers, setHasMoreUsers] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const requestIdRef = useRef(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selectedIdsSet = useMemo(
    () => new Set(selectedUserIds),
    [selectedUserIds],
  );

  const excludedIdsSet = useMemo(
    () => new Set(excludeUserIds),
    [excludeUserIds],
  );

  const handleSelect = onSelectUser ?? onSelect;

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 350);

    return () => clearTimeout(timeout);
  }, [query]);

  const buildUsersUrl = useCallback(
    (cursor?: string | null) => {
      const params = new URLSearchParams();

      if (debouncedQuery) {
        params.set("query", debouncedQuery);
      }

      params.set("limit", "30");

      if (cursor) {
        params.set("cursor", cursor);
      }

      return `/users?${params.toString()}`;
    },
    [debouncedQuery],
  );

  const loadUsers = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;

    try {
      setIsLoading(true);
      setIsSearching(Boolean(debouncedQuery));
      setErrorMessage("");

      const response = await apiFetch(buildUsersUrl(), {
        auth: true,
      });

      const data = await readJsonSafely(response);

      if (requestId !== requestIdRef.current) {
        return;
      }

      if (!response.ok) {
        setErrorMessage("Could not load users.");
        return;
      }

      const normalized = normalizeUsersResponse(data);

      setUsers(normalized.users);
      setNextCursor(normalized.nextCursor);
      setHasMoreUsers(normalized.hasMore);
    } catch (error) {
      console.error(error);

      if (requestId === requestIdRef.current) {
        setErrorMessage("Could not connect to the server.");
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        setIsSearching(false);
      }
    }
  }, [buildUsersUrl, debouncedQuery]);

  const loadMoreUsers = useCallback(async () => {
    if (!nextCursor || !hasMoreUsers || isLoadingMore || disabled) return;

    try {
      setIsLoadingMore(true);

      const response = await apiFetch(buildUsersUrl(nextCursor), {
        auth: true,
      });

      const data = await readJsonSafely(response);

      if (!response.ok) {
        return;
      }

      const normalized = normalizeUsersResponse(data);

      setUsers((previous) => {
        const existingIds = new Set(previous.map((user) => user.id));
        const uniqueNewUsers = normalized.users.filter(
          (user) => !existingIds.has(user.id),
        );

        return [...previous, ...uniqueNewUsers];
      });

      setNextCursor(normalized.nextCursor);
      setHasMoreUsers(normalized.hasMore);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [
    buildUsersUrl,
    disabled,
    hasMoreUsers,
    isLoadingMore,
    nextCursor,
  ]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const visibleUsers = useMemo(() => {
    const normalizedQuery = debouncedQuery.toLowerCase();

    return users
      .filter((user) => !excludedIdsSet.has(user.id))
      .filter((user) => {
        if (!normalizedQuery) return true;

        return (
          user.fullName.toLowerCase().includes(normalizedQuery) ||
          user.phoneNumber.toLowerCase().includes(normalizedQuery)
        );
      });
  }, [debouncedQuery, excludedIdsSet, users]);

  function handleScroll() {
    const element = listRef.current;
    if (!element) return;

    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;

    if (distanceFromBottom < 120) {
      void loadMoreUsers();
    }
  }

  function handleUserClick(user: User) {
    if (disabled || !handleSelect) return;

    if (selectedIdsSet.has(user.id)) {
      return;
    }

    if (requireEncryptionKey && !user.publicIdentityKey) {
      setErrorMessage(
        `${user.fullName} is missing an encryption key. Ask them to log in again.`,
      );
      return;
    }

    setErrorMessage("");
    handleSelect(user);
  }

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-sm font-medium text-[#374151]">
          {t("chats.searchUser")}
        </label>

        <input
          type="text"
          value={query}
          disabled={disabled}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("chats.searchByNameOrPhone")}
          className="w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-[#1F2937] outline-none transition focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#81D8D0]/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
      </div>

      {isLoading ? (
        <p className="text-sm text-[#6B7280]">
          {isSearching ? "Searching users..." : t("chats.loadingUsers")}
        </p>
      ) : null}

      {errorMessage ? (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
          {errorMessage}
        </p>
      ) : null}

      {!isLoading && !errorMessage && visibleUsers.length === 0 ? (
        <p className="text-sm text-[#6B7280]">{t("chats.noUsersMatch")}</p>
      ) : null}

      {!isLoading ? (
        <div
          ref={listRef}
          onScroll={handleScroll}
          className={`${maxHeightClassName} space-y-2 overflow-y-auto pr-1`}
        >
          {visibleUsers.map((user) => {
            const isSelected = selectedIdsSet.has(user.id);
            const missingEncryptionKey =
              requireEncryptionKey && !user.publicIdentityKey;

            return (
              <button
                key={user.id}
                type="button"
                disabled={disabled || isSelected}
                onClick={() => handleUserClick(user)}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition disabled:cursor-not-allowed ${
                  isSelected
                    ? "border-[#81D8D0] bg-[#F0FDFA]"
                    : missingEncryptionKey
                      ? "border-orange-200 bg-orange-50 hover:bg-orange-100"
                      : "border-[#E5E7EB] bg-white hover:border-[#81D8D0] hover:bg-[#F9FFFF]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar
                    name={user.fullName}
                    avatarUrl={user.avatarUrl}
                    size="sm"
                  />

                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1F2937]">
                      {user.fullName}
                    </p>

                    <p className="mt-1 truncate text-sm text-[#6B7280]">
                      {user.phoneNumber}
                    </p>

                    {missingEncryptionKey ? (
                      <p className="mt-1 text-xs text-orange-600">
                        Encryption key missing
                      </p>
                    ) : null}
                  </div>
                </div>

                <span
                  className={`shrink-0 text-xs font-medium ${
                    isSelected ? "text-[#0F766E]" : "text-[#2A9FD6]"
                  }`}
                >
                  {isSelected ? "Selected" : t("chats.startChat")}
                </span>
              </button>
            );
          })}

          {isLoadingMore ? (
            <p className="py-2 text-center text-xs text-[#6B7280]">
              Loading more users...
            </p>
          ) : null}

          {!isLoadingMore && hasMoreUsers ? (
            <button
              type="button"
              onClick={() => void loadMoreUsers()}
              className="w-full rounded-xl border border-[#E5E7EB] px-3 py-2 text-sm text-[#2A9FD6] transition hover:bg-[#F9FAFB]"
            >
              Load more
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
