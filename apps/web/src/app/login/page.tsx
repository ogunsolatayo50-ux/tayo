"use client";

import Link from "next/link";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiUrl } from "@/lib/api";

type LoginResponse = {
  accessToken: string;
  user: {
    id: string;
    fullName: string;
    phoneNumber: string;
    avatarUrl?: string | null;
    publicIdentityKey?: string | null;
    createdAt: string;
    updatedAt?: string;
    settings?: {
      id: string;
      userId: string;
      languageCode: string;
      themeCode: string;
      createdAt: string;
      updatedAt?: string;
    } | null;
  };
};

async function readJsonSafely(response: Response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, user, isReady } = useAuth();

  const [phoneNumber, setPhoneNumber] = useState(
    searchParams.get("phone") || "+",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isReady && user) {
      router.push("/chats");
    }
  }, [isReady, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedPhone = phoneNumber.trim();

    if (!normalizedPhone || normalizedPhone === "+") {
      setErrorMessage("Enter your phone number.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage("");

      const response = await fetch(apiUrl("/auth/login"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phoneNumber: normalizedPhone,
        }),
      });

      const data = (await readJsonSafely(response)) as LoginResponse | null;

      if (!response.ok || !data?.accessToken || !data?.user) {
        setErrorMessage("Could not log in. Please check your phone number.");
        return;
      }

      login(data.user, data.accessToken);
      router.push("/chats");
    } catch (error) {
      console.error(error);
      setErrorMessage("Could not connect to the server.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-[2rem] bg-white shadow-xl md:grid-cols-2">
          <section className="hidden bg-gradient-to-br from-[#2A9FD6] via-[#81D8D0] to-[#EFFFFD] p-10 text-white md:flex md:flex-col md:justify-between">
            <div>
              <h1 className="text-4xl font-black tracking-tight">Babble</h1>
              <p className="mt-4 max-w-sm text-lg font-medium text-white/90">
                Secure, expressive messaging with encrypted chats, media, and
                real-time conversations.
              </p>
            </div>

            <div className="rounded-3xl bg-white/15 p-5 backdrop-blur">
              <p className="text-sm font-semibold uppercase tracking-wide text-white/80">
                Private by design
              </p>
              <p className="mt-2 text-sm text-white/90">
                Your messages are prepared for end-to-end encryption and routed
                through a scalable real-time foundation.
              </p>
            </div>
          </section>

          <section className="p-6 sm:p-10">
            <div className="mx-auto max-w-md">
              <div className="mb-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#2A9FD6]">
                  Welcome back
                </p>
                <h2 className="mt-2 text-3xl font-black text-[#1F2937]">
                  Log in
                </h2>
                <p className="mt-2 text-sm text-[#6B7280]">
                  Enter your phone number to continue.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#374151]">
                    Phone number
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                    placeholder="+123456789"
                    className="w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-[#1F2937] outline-none transition focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#81D8D0]/20"
                  />
                </div>

                {errorMessage ? (
                  <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-2xl bg-[#2A9FD6] px-5 py-3.5 font-semibold text-white transition hover:bg-[#238fc1] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isSubmitting ? "Logging in..." : "Log in"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-[#6B7280]">
                New to Babble?{" "}
                <Link
                  href="/signup"
                  className="font-semibold text-[#2A9FD6] hover:underline"
                >
                  Create account
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageContent />
    </Suspense>
  );
}
