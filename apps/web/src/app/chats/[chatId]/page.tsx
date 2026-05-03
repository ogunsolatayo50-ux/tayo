import AuthGuard from "@/components/auth/AuthGuard";
import ChatConversationClient from "@/components/chat/ChatConversationClient";

type ChatPageProps = {
  params: Promise<{
    chatId: string;
  }>;
};

export default async function ChatPage({ params }: ChatPageProps) {
  const { chatId } = await params;

  return (
    <AuthGuard>
      <ChatConversationClient chatId={chatId} />
    </AuthGuard>
  );
}
