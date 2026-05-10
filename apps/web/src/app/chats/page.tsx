'use client';

import ChatSidebar from '../../components/ChatSidebar';

export default function ChatsIndexPage() {
  return (
    <div className="h-screen flex">
      <ChatSidebar />
      <main className="flex-1 flex items-center justify-center text-slate-500">
        <div className="text-center max-w-sm">
          <div className="text-6xl mb-4">💬</div>
          <h2 className="text-xl font-medium mb-2 text-slate-300">
            Select a chat
          </h2>
          <p className="text-sm">
            Or tap the ＋ icon to start a new direct conversation.
          </p>
        </div>
      </main>
    </div>
  );
}
