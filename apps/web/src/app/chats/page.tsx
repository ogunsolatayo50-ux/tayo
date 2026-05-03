import AuthGuard from "@/components/auth/AuthGuard";
import ChatsPageClient from "@/components/chat/ChatsPageClient";

export default function ChatsPage() {
  return (
    <AuthGuard>
      <ChatsPageClient />
    </AuthGuard>
  );
}
