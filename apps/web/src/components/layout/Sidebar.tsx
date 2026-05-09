"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare, Settings, User, Users, BookOpen, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import FloatingBar from "./FloatingBar";

const NAV_ITEMS = [
  { href: "/chats",     icon: MessageSquare, label: "Chats"    },
  { href: "/contacts",  icon: Users,         label: "Contacts" },
  { href: "/calls",     icon: Phone,         label: "Calls"    },
  { href: "/stories",   icon: BookOpen,      label: "Stories"  },
  { href: "/profile",   icon: User,          label: "Profile"  },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <FloatingBar
      position="side"
      className="flex h-[calc(100vh-2rem)] w-[72px] flex-col items-center gap-1 px-2 py-4 my-4 ml-4"
    >
      {/* Logo */}
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#2A9FD6]">
        <span className="text-lg font-black text-white">B</span>
      </div>

      {/* Nav */}
      <nav className="flex flex-1 flex-col gap-1">
        {NAV_ITEMS.map(({ href, icon: Icon, label }) => {
          const active = pathname?.startsWith(href);
          return (
            <Link key={href} href={href} title={label}>
              <div className={cn(
                "flex h-11 w-11 items-center justify-center rounded-xl transition-all",
                active
                  ? "bg-[#EFF9FF] text-[#2A9FD6]"
                  : "text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#374151]"
              )}>
                <Icon size={20} />
              </div>
            </Link>
          );
        })}
      </nav>

      {/* Settings at bottom */}
      <Link href="/settings" title="Settings">
        <div className={cn(
          "flex h-11 w-11 items-center justify-center rounded-xl transition-all",
          pathname?.startsWith("/settings")
            ? "bg-[#EFF9FF] text-[#2A9FD6]"
            : "text-[#9CA3AF] hover:bg-[#F3F4F6] hover:text-[#374151]"
        )}>
          <Settings size={20} />
        </div>
      </Link>
    </FloatingBar>
  );
}
