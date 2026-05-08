"use client";

import { MoreHorizontal, Pencil, SmilePlus, Trash2 } from "lucide-react";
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
      <div className="flex min-w-0 max-w-[86%] items-end gap-2 sm:max-w-[68%]">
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
              ? "group relative min-h-[42px] min-w-0 w-fit max-w-full animate-fadeInUp overflow-visible rounded-[21px] border border-white/20 bg-[linear-gradient(180deg,#38B3E6_0%,#2A9FD6_100%)] px-3.5 pb-2 pt-2.5 text-white shadow-[0_6px_14px_rgba(15,120,180,0.18),inset_0_1px_0_rgba(255,255,255,0.25)] md:px-4"
              : "group relative min-h-[42px] min-w-0 w-fit max-w-full animate-fadeInUp overflow-visible rounded-[21px] border border-[#128C7E]/[0.08] bg-[linear-gradient(180deg,#F2FFFD_0%,#E8FBF8_100%)] px-3.5 pb-2 pt-2.5 text-[#1F2937] shadow-[0_5px_12px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] md:px-4"
          }
        >
          {canManageMessage ? (
            <div
              className="absolute right-1 top-1 z-30"
              data-message-popover-root
            >
                <button
                  type="button"
                  onClick={() =>
                    onSetActiveMessageMenuId((current) =>
                      current === message.id ? null : message.id,
                    )
                  }
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition focus:outline-none focus:ring-2 focus:ring-[#2A9FD6]/40 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 ${
                    isMine
                      ? "text-white/85 hover:bg-white/15"
                      : "text-[#6B7280] hover:bg-white"
                  }`}
                  aria-label="Message options"
                  title="Message options"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>

                {isMessageMenuOpen ? (
                  <div className="absolute right-0 top-7 z-30 min-w-28 rounded-2xl border border-[#E5E7EB] bg-white p-1 text-[#1F2937] shadow-lg">
                    {canEditMessage ? (
                      <button
                        type="button"
                        onClick={() => onStartEditingMessage(message)}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-[#F3F4F6]"
                      >
                        <Pencil className="h-4 w-4" />
                        Edit message
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={isDeletingMessageId === message.id}
                      onClick={() => onDeleteMessage(message)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Trash2 className="h-4 w-4" />
                      {isDeletingMessageId === message.id
                        ? "Deleting..."
                        : "Delete message"}
                    </button>
                  </div>
                ) : null}
            </div>
          ) : null}

          {!message.isDeleted && !isFileMessage(message) ? (
            <div
              className={`absolute top-2 z-20 ${
                isMine ? "left-2" : "right-2"
              }`}
              data-message-popover-root
            >
              <button
                type="button"
                onClick={() =>
                  onSetActiveReactionPickerMessageId((current) =>
                    current === message.id ? null : message.id,
                  )
                }
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-900/[0.08] text-[#2A9FD6] shadow-[0_3px_8px_rgba(15,23,42,0.10)] transition-[opacity,transform,background-color,box-shadow] hover:scale-[1.05] hover:bg-white hover:shadow-[0_5px_12px_rgba(15,23,42,0.14)] active:scale-[0.96] focus:outline-none focus:ring-2 focus:ring-[#2A9FD6]/40 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 ${
                  isMine ? "bg-white/90" : "bg-white/95"
                } ${isReactionPickerOpen ? "opacity-100" : ""}`}
                aria-label="Add reaction"
                title="Add reaction"
              >
                <SmilePlus className="h-3.5 w-3.5" />
              </button>

              {isReactionPickerOpen ? (
                <div
                  className={`absolute bottom-7 z-50 flex w-max max-w-[min(18rem,calc(100vw-3rem))] flex-wrap items-center gap-1.5 rounded-full border border-slate-900/[0.08] bg-white/95 px-2 py-1.5 text-[#1F2937] shadow-[0_8px_24px_rgba(15,23,42,0.12)] ${
                    isMine ? "right-0 justify-end" : "left-0 justify-start"
                  }`}
                >
                  {quickReactions.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onReaction(message, emoji)}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-xl transition-[transform,background-color] hover:scale-[1.12] hover:bg-[#EFFFFD] focus:outline-none focus:ring-2 focus:ring-[#2A9FD6]/30"
                      aria-label={`React with ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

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
              fileName={message.fileName}
              isMine={isMine}
            />
          ) : (
            <p
              className={`relative z-10 max-w-full whitespace-pre-wrap break-words text-[14.5px] leading-[1.4] [overflow-wrap:anywhere] sm:text-[15px] ${
                isMine ? "pl-7 pr-10" : "pr-9"
              }`}
            >
              {message.content}
            </p>
          )}

          {!message.isDeleted && groupedReactions.length > 0 ? (
            <div className="relative z-10 mt-2 flex flex-wrap gap-1">
              {groupedReactions.map((group) => {
                const reactedByMe = group.reactions.some(
                  (reaction) => reaction.userId === currentUserId,
                );

                return (
                  <button
                    key={group.emoji}
                    type="button"
                    onClick={() => onReaction(message, group.emoji)}
                    className={`inline-flex min-h-6 min-w-8 items-center justify-center gap-1 rounded-full px-2 text-sm leading-none ring-2 transition ${
                      isMine
                        ? reactedByMe
                          ? "bg-white/30 text-white ring-[#2A9FD6] hover:bg-white/35"
                          : "bg-white/20 text-white ring-[#2A9FD6] hover:bg-white/25"
                        : reactedByMe
                          ? "bg-[#CCFBF1] text-[#0F766E] ring-[#EFFFFD] hover:bg-[#C5F7EE]"
                          : "bg-[#D9F7F2] text-[#0F766E] ring-[#EFFFFD] hover:bg-[#CCFBF1]"
                    }`}
                    title={group.reactions
                      .map((reaction) => reaction.user?.fullName || "Someone")
                      .join(", ")}
                  >
                    <span className="text-base">{group.emoji}</span>
                    {group.count > 1 ? (
                      <span className="text-[11px] font-bold">
                        {group.count}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div
            className={`relative z-10 mt-1.5 flex items-center justify-end gap-1.5 pl-8 ${
              isMine ? "text-white/70" : "text-[#6B7280]/75"
            }`}
          >
            {!message.isDeleted && message.editedAt ? (
              <p className="text-[10.5px] leading-none opacity-80">
                Edited
              </p>
            ) : null}

            <p
              className="text-[10.5px] leading-none opacity-90"
            >
              {new Date(message.createdAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>

            {isMine && receiptLabel ? (
              <p className="text-[10.5px] leading-none text-white/75">
                {receiptLabel}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
