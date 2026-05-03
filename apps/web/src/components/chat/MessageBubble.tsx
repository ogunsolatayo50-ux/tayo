"use client";

import SecureMediaPreview from "@/components/chat/SecureMediaPreview";
import UserAvatar from "@/components/ui/UserAvatar";

export type MessageReaction = {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: string;
  user?: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
  };
};

export type MessageReceipt = {
  id: string;
  messageId: string;
  userId: string;
  deliveredAt?: string | null;
  readAt?: string | null;
};

export type Message = {
  id: string;
  chatId: string;
  content: string;
  sender: string;
  senderId?: string | null;
  fileName?: string | null;
  type?: string;
  mediaStorageKey?: string | null;
  mediaMimeType?: string | null;
  mediaSize?: number | null;
  isSeen?: boolean;
  isDeleted?: boolean;
  deletedById?: string | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  reactions?: MessageReaction[];
  receipts?: MessageReceipt[];
};

type GroupedReaction = {
  emoji: string;
  count: number;
  reactions: MessageReaction[];
};

type MessageBubbleProps = {
  message: Message;
  currentUserId: string;
  currentUserFullName: string;
  senderAvatarUrl?: string | null;
  chatKey: string | null;
  quickReactions: string[];
  activeReactionPickerMessageId: string | null;
  activeMessageMenuId: string | null;
  editingMessageId: string | null;
  editingContent: string;
  isEditingMessage: boolean;
  isDeletingMessageId: string | null;
  groupedReactions: GroupedReaction[];
  receiptLabel: string;
  isFileMessage: (message: Message) => boolean;
  onSetActiveMessageMenuId: (
    value: string | null | ((current: string | null) => string | null),
  ) => void;
  onSetActiveReactionPickerMessageId: (
    value: string | null | ((current: string | null) => string | null),
  ) => void;
  onSetEditingContent: (value: string) => void;
  onStartEditingMessage: (message: Message) => void;
  onCancelEditingMessage: () => void;
  onEditMessage: (message: Message) => void;
  onDeleteMessage: (message: Message) => void;
  onReaction: (message: Message, emoji: string) => void;
};

export default function MessageBubble({
  message,
  currentUserId,
  currentUserFullName,
  senderAvatarUrl,
  chatKey,
  quickReactions,
  activeReactionPickerMessageId,
  activeMessageMenuId,
  editingMessageId,
  editingContent,
  isEditingMessage,
  isDeletingMessageId,
  groupedReactions,
  receiptLabel,
  isFileMessage,
  onSetActiveMessageMenuId,
  onSetActiveReactionPickerMessageId,
  onSetEditingContent,
  onStartEditingMessage,
  onCancelEditingMessage,
  onEditMessage,
  onDeleteMessage,
  onReaction,
}: MessageBubbleProps) {
  const isMine = message.sender === currentUserFullName;
  const isReactionPickerOpen = activeReactionPickerMessageId === message.id;
  const isMessageMenuOpen = activeMessageMenuId === message.id;
  const isEditingThisMessage = editingMessageId === message.id;

  const canManageMessage =
    isMine && !message.isDeleted && message.senderId === currentUserId;

  const canEditMessage = canManageMessage && !isFileMessage(message);

  return (
    <div className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
      <div className="flex max-w-[90%] items-end gap-2 sm:max-w-[75%]">
        {!isMine ? (
          <UserAvatar
            name={message.sender}
            avatarUrl={senderAvatarUrl || null}
            size="sm"
          />
        ) : null}

        <div
          className={
            isMine
              ? "animate-fadeInUp rounded-3xl rounded-br-md bg-[#2A9FD6] px-4 py-3 text-white shadow-sm md:px-5 md:py-4"
              : "animate-fadeInUp rounded-3xl rounded-bl-md bg-[#EFFFFD] px-4 py-3 text-[#1F2937] shadow-sm md:px-5 md:py-4"
          }
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold opacity-80">
              {message.sender}
            </p>

            {canManageMessage ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    onSetActiveMessageMenuId((current) =>
                      current === message.id ? null : message.id,
                    )
                  }
                  className={`rounded-full px-2 py-0.5 text-xs transition ${
                    isMine
                      ? "text-white/80 hover:bg-white/15"
                      : "text-[#6B7280] hover:bg-white"
                  }`}
                  aria-label="Message options"
                  title="Message options"
                >
                  ⋯
                </button>

                {isMessageMenuOpen ? (
                  <div
                    className={`absolute top-6 z-30 min-w-28 rounded-2xl border border-[#E5E7EB] bg-white p-1 text-[#1F2937] shadow-lg ${
                      isMine ? "right-0" : "left-0"
                    }`}
                  >
                    {canEditMessage ? (
                      <button
                        type="button"
                        onClick={() => onStartEditingMessage(message)}
                        className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-[#F3F4F6]"
                      >
                        Edit
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={isDeletingMessageId === message.id}
                      onClick={() => onDeleteMessage(message)}
                      className="block w-full rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isDeletingMessageId === message.id
                        ? "Deleting..."
                        : "Delete"}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {message.isDeleted ? (
            <p className="mt-1 italic opacity-75">
              This message was deleted.
            </p>
          ) : isEditingThisMessage ? (
            <div className="mt-2 space-y-2">
              <textarea
                value={editingContent}
                onChange={(event) => onSetEditingContent(event.target.value)}
                className="min-h-20 w-full rounded-2xl border border-[#D1D5DB] bg-white px-3 py-2 text-sm text-[#1F2937] outline-none"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onCancelEditingMessage}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    isMine
                      ? "bg-white/15 text-white hover:bg-white/25"
                      : "bg-[#F3F4F6] text-[#374151]"
                  }`}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={isEditingMessage}
                  onClick={() => onEditMessage(message)}
                  className="rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-[#2A9FD6] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isEditingMessage ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          ) : isFileMessage(message) ? (
            <SecureMediaPreview
              url={message.content}
              encryptedMetadata={message.fileName}
              chatKey={chatKey}
              isMine={isMine}
            />
          ) : (
            <p className="mt-1 break-words">{message.content}</p>
          )}

          {!message.isDeleted && message.editedAt ? (
            <p
              className={`mt-1 text-[11px] ${
                isMine ? "text-white/65" : "text-[#6B7280]"
              }`}
            >
              Edited
            </p>
          ) : null}

          {!message.isDeleted && groupedReactions.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {groupedReactions.map((group) => {
                const reactedByMe = group.reactions.some(
                  (reaction) => reaction.userId === currentUserId,
                );

                return (
                  <button
                    key={group.emoji}
                    type="button"
                    onClick={() => onReaction(message, group.emoji)}
                    className={`rounded-full px-2 py-1 text-xs transition ${
                      reactedByMe
                        ? isMine
                          ? "bg-white/25 text-white"
                          : "bg-[#CCFBF1] text-[#0F766E]"
                        : isMine
                          ? "bg-white/15 text-white/90 hover:bg-white/25"
                          : "bg-white text-[#374151] hover:bg-[#F3F4F6]"
                    }`}
                    title={group.reactions
                      .map((reaction) => reaction.user?.fullName || "Someone")
                      .join(", ")}
                  >
                    {group.emoji} {group.count}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="mt-2 flex items-center justify-between gap-3">
            <p
              className={`text-xs ${
                isMine ? "text-white/75" : "text-[#6B7280]"
              }`}
            >
              {new Date(message.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>

            <div className="flex items-center gap-2">
              {!message.isDeleted ? (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() =>
                      onSetActiveReactionPickerMessageId((current) =>
                        current === message.id ? null : message.id,
                      )
                    }
                    className={`rounded-full px-2 py-1 text-xs transition ${
                      isMine
                        ? "text-white/80 hover:bg-white/15"
                        : "text-[#6B7280] hover:bg-white"
                    }`}
                    aria-label="React to message"
                    title="React"
                  >
                    ☺
                  </button>

                  {isReactionPickerOpen ? (
                    <div
                      className={`absolute bottom-7 z-20 flex gap-1 rounded-2xl border border-[#E5E7EB] bg-white p-2 shadow-lg ${
                        isMine ? "right-0" : "left-0"
                      }`}
                    >
                      {quickReactions.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => onReaction(message, emoji)}
                          className="rounded-xl px-2 py-1 text-lg transition hover:bg-[#F3F4F6]"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {isMine && receiptLabel ? (
                <p className="text-xs text-white/80">{receiptLabel}</p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
