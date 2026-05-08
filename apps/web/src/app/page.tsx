"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";

const COMMUNITY_PREVIEW_ITEMS = [
  "Private chats",
  "Story sharing",
  "Voice and video calls",
  "Media messages",
  "Group conversations",
  "Realtime presence",
];

export default function HomePage() {
  const router = useRouter();
  const { user, isReady } = useAuth();

  useEffect(() => {
    if (isReady && user) {
      router.push("/chats");
    }
  }, [isReady, user, router]);

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between py-4">
          <h1 className="text-2xl font-black text-[#1F2937]">Babble</h1>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl border border-[#D1D5DB] px-4 py-2 text-sm font-semibold text-[#1F2937] transition hover:bg-[#F3F4F6]"
            >
              Log in
            </Link>

            <Link
              href="/signup"
              className="rounded-xl bg-[#2A9FD6] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#238fc1]"
            >
              Sign up
            </Link>
          </div>
        </header>

        <section className="mt-12 grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="text-4xl font-black leading-tight text-[#1F2937]">
              Private messaging, built for scale
            </h2>

            <p className="mt-4 text-lg text-[#6B7280]">
              Babble is a modern chat platform with real-time messaging,
              media sharing, and group conversations designed to scale to
              millions of users.
            </p>

            <div className="mt-6 flex gap-4">
              <Link
                href="/signup"
                className="rounded-2xl bg-[#2A9FD6] px-6 py-3 font-semibold text-white transition hover:bg-[#238fc1]"
              >
                Get started
              </Link>

              <Link
                href="/login"
                className="rounded-2xl border border-[#D1D5DB] px-6 py-3 font-semibold text-[#1F2937] transition hover:bg-[#F3F4F6]"
              >
                Log in
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-sm">
            <h3 className="text-lg font-bold text-[#1F2937]">
              What you can do
            </h3>

            <div className="mt-4 space-y-3">
              {COMMUNITY_PREVIEW_ITEMS.map((item) => (
                <div
                  key={item}
                  className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-[#1F2937]">
                      {item}
                    </p>
                  </div>

                  <span className="text-xs text-green-600">Ready</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
