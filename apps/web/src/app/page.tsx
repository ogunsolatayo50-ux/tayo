"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiUrl } from "@/lib/api";

type User = {
  id: string;
  fullName: string;
  phoneNumber: string;
  avatarUrl?: string | null;
  publicIdentityKey?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

async function readJsonSafely(response: Response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export default function HomePage() {
  const router = useRouter();
  const { user, isReady } = useAuth();

  const [users, setUsers] = useState<User[]>([]);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isReady && user) {
      router.push("/chats");
    }
  }, [isReady, user, router]);

  useEffect(() => {
    async function loadUsersPreview() {
      try {
        setIsLoadingUsers(true);
        setErrorMessage("");

        const response = await fetch(apiUrl("/users"), {
          method: "GET",
        });

        const data = (await readJsonSafely(response)) as User[] | null;

        if (!response.ok) {
          setErrorMessage("Could not load users preview.");
          return;
        }

        setUsers(Array.isArray(data) ? data.slice(0, 6) : []);
      } catch (error) {
        console.error(error);
        setErrorMessage("Could not connect to the server.");
      } finally {
        setIsLoadingUsers(false);
      }
    }

    loadUsersPreview();
  }, []);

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
              Babble is a modern chat platform with real-time messaging, media
              sharing, and end-to-end encryption — designed to scale to millions
              of users.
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
              Community preview
            </h3>

            {isLoadingUsers ? (
              <p className="mt-4 text-sm text-[#6B7280]">
                Loading users...
              </p>
            ) : null}

            {errorMessage ? (
              <p className="mt-4 text-sm text-red-600">{errorMessage}</p>
            ) : null}

            {!isLoadingUsers && !errorMessage && users.length === 0 ? (
              <p className="mt-4 text-sm text-[#6B7280]">
                No users available yet.
              </p>
            ) : null}

            <div className="mt-4 space-y-3">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between rounded-2xl border border-[#E5E7EB] px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-[#1F2937]">
                      {u.fullName}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {u.phoneNumber}
                    </p>
                  </div>

                  {u.publicIdentityKey ? (
                    <span className="text-xs text-green-600">
                      Encryption ready
                    </span>
                  ) : (
                    <span className="text-xs text-orange-500">
                      No key
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
