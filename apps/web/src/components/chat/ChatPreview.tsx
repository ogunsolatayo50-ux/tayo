export default function ChatPreview() {
  return (
    <div className="flex h-full min-h-[520px] flex-col rounded-[28px] border border-[#E5E7EB] bg-white shadow-sm">
      <div className="border-b border-[#E5E7EB] px-6 py-5">
        <h3 className="text-lg font-bold text-[#1F2937]">Amara</h3>
        <p className="mt-1 text-base text-[#6B7280]">Online now</p>
      </div>

      <div className="flex-1 space-y-4 px-6 py-6">
        <div className="max-w-[75%] rounded-[28px] rounded-bl-md bg-[#EFFFFD] px-6 py-5 text-[#1F2937] shadow-sm">
          Hey, did you test the Babble pages yet?
        </div>

        <div className="ml-auto max-w-[75%] rounded-[28px] rounded-br-md bg-[#2A9FD6] px-6 py-5 text-white shadow-sm">
          Yes, the auth flow pages are loading well.
        </div>

        <div className="max-w-[75%] rounded-[28px] rounded-bl-md bg-[#F9FAFB] px-6 py-5 text-[#374151] shadow-sm">
          Nice. Next we should build the real chat screen and connect the API.
        </div>
      </div>

      <div className="border-t border-[#E5E7EB] px-6 py-4">
        <div className="flex items-center gap-3 rounded-2xl border border-[#D1D5DB] bg-[#F9FAFB] px-4 py-3">
          <input
            type="text"
            placeholder="Write a message..."
            className="flex-1 bg-transparent text-base text-[#1F2937] outline-none"
          />
          <button className="rounded-xl bg-[#2A9FD6] px-4 py-2 text-base font-semibold text-white transition hover:bg-[#238fc1]">
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
