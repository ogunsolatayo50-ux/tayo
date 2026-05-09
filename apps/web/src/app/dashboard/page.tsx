import AppShell from "@/components/layout/AppShell";
import AuthGuard from "@/components/auth/AuthGuard";

export default function DashboardPage() {
  return (
    <AuthGuard>
      <AppShell title="Dashboard">
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-3xl bg-white p-6 shadow-sm border border-[#E5E7EB]">
            <p className="text-sm text-[#6B7280]">Messages</p>
            <h3 className="mt-3 text-3xl font-bold text-[#2A9FD6]">1,248</h3>
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-sm border border-[#E5E7EB]">
            <p className="text-sm text-[#6B7280]">Active chats</p>
            <h3 className="mt-3 text-3xl font-bold text-[#2A9FD6]">32</h3>
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-sm border border-[#E5E7EB]">
            <p className="text-sm text-[#6B7280]">Themes saved</p>
            <h3 className="mt-3 text-3xl font-bold text-[#2A9FD6]">6</h3>
          </div>
        </div>
      </AppShell>
    </AuthGuard>
  );
}
