"use client";

import { ReactNode } from "react";
import Topbar from "./Topbar";
import Sidebar from "./Sidebar";

type AppShellProps = {
  title?: string;
  children: ReactNode;
  onNewChat?: () => void;
};

export default function AppShell({ title, children, onNewChat }: AppShellProps) {
  return (
    <div className="flex h-screen flex-col bg-[#F5F7FA]">
      <Topbar title={title} onNewChat={onNewChat} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
