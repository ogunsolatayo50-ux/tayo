"use client";

import { ReactNode } from "react";
import Topbar from "./Topbar";

type AppShellProps = {
  title: string;
  children: ReactNode;
  onNewChat?: () => void;
};

export default function AppShell({
  title,
  children,
  onNewChat,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#F5F7FA]">
      <div className="flex min-h-screen flex-col">
        <Topbar title={title} onNewChat={onNewChat} />
        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
