import Link from "next/link";

const navItems = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Chats", href: "/chats" },
  { label: "Stories", href: "#" },
  { label: "Settings", href: "#" },
];

export default function Sidebar() {
  return (
    <aside className="hidden w-72 border-r border-[#E5E7EB] bg-white lg:flex lg:flex-col">
      <div className="border-b border-[#E5E7EB] px-6 py-6">
        <div className="inline-flex items-center rounded-full bg-[#EFFFFD] px-4 py-2 text-sm font-semibold text-[#2A9FD6]">
          Babble
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#1F2937]">Your space</h1>
        <p className="mt-2 text-sm text-[#6B7280]">
          Calm conversations, expressive messaging.
        </p>
      </div>

      <nav className="flex-1 space-y-2 px-4 py-6">
        {navItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="block rounded-2xl px-4 py-3 text-sm font-medium text-[#374151] transition hover:bg-[#F0FDFA] hover:text-[#2A9FD6]"
          >
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="border-t border-[#E5E7EB] px-6 py-5">
        <div className="rounded-2xl bg-[#F9FAFB] p-4">
          <p className="text-sm font-semibold text-[#1F2937]">Babble Theme</p>
          <p className="mt-1 text-xs text-[#6B7280]">
            Tiffany, cerulean, grey, and white.
          </p>
        </div>
      </div>
    </aside>
  );
}
