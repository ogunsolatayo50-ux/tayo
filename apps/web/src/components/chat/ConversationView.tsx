type ConversationViewProps = {
  chatId: string;
};

const chatData: Record<
  string,
  {
    name: string;
    status: string;
    messages: { id: number; sender: "me" | "them"; text: string }[];
  }
> = {
  amara: {
    name: "Amara",
    status: "Online now",
    messages: [
      { id: 1, sender: "them", text: "Hey, did you test the Babble pages yet?" },
      { id: 2, sender: "me", text: "Yes, the auth flow and chats page are working." },
      { id: 3, sender: "them", text: "Nice. The layout is already starting to feel real." },
    ],
  },
  "design-team": {
    name: "Design Team",
    status: "4 members active",
    messages: [
      { id: 1, sender: "them", text: "The Tiffany and cerulean palette feels clean." },
      { id: 2, sender: "me", text: "Yes, and the white space makes it feel calm." },
      { id: 3, sender: "them", text: "Let’s keep the visual language soft and expressive." },
    ],
  },
};

export default function ConversationView({
  chatId,
}: ConversationViewProps) {
  const chat = chatData[chatId] ?? {
    name: "Unknown Chat",
    status: "Unavailable",
    messages: [
      {
        id: 1,
        sender: "them" as const,
        text: "This conversation does not exist yet.",
      },
    ],
  };

  return (
    <div className="flex h-full min-h-[520px] flex-col rounded-3xl border border-[#E5E7EB] bg-white shadow-sm">
      <div className="border-b border-[#E5E7EB] px-6 py-5">
        <h3 className="text-lg font-bold text-[#1F2937]">{chat.name}</h3>
        <p className="mt-1 text-sm text-[#6B7280]">{chat.status}</p>
      </div>

      <div className="flex-1 space-y-4 px-6 py-6">
        {chat.messages.map((message) => (
          <div
            key={message.id}
            className={
              message.sender === "me"
                ? "ml-auto max-w-[75%] rounded-3xl rounded-br-md bg-[#2A9FD6] px-5 py-4 text-white shadow-sm"
                : "max-w-[75%] rounded-3xl rounded-bl-md bg-[#EFFFFD] px-5 py-4 text-[#1F2937] shadow-sm"
            }
          >
            {message.text}
          </div>
        ))}
      </div>

      <div className="border-t border-[#E5E7EB] px-6 py-4">
        <div className="flex items-center gap-3 rounded-2xl border border-[#D1D5DB] bg-[#F9FAFB] px-4 py-3">
          <input
            type="text"
            placeholder={`Message ${chat.name}...`}
            className="flex-1 bg-transparent text-sm text-[#1F2937] outline-none"
          />
          <button className="rounded-xl bg-[#2A9FD6] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#238fc1]">
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
