"use client";

import AppShell from "@/components/layout/AppShell";
import AuthGuard from "@/components/auth/AuthGuard";
import StoriesDockWrapper from "@/components/stories/StoriesDockWrapper";

export default function StoriesPage() {
  return (
    <AuthGuard>
      <AppShell title="Stories">
        <div className="mx-auto max-w-4xl">
          <StoriesDockWrapper />
        </div>
      </AppShell>
    </AuthGuard>
  );
}
