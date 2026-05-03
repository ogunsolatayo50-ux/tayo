"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiUrl } from "@/lib/api";

type SignupResponse = {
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

export default function SignupPage() {
  const router = useRouter();
  const { login, user, isReady } = useAuth();

  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("+");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isReady && user) {
      router.push("/chats");
    }
  }, [isReady, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const normalizedName = fullName.trim();
    const normalizedPhone = phoneNumber.trim();

    if (!normalizedName) {
      setErrorMessage("Enter your name.");
      return;
    }

    if (!normalizedPhone || normalizedPhone === "+") {
      setErrorMessage("Enter your phone number.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage("");

      const response = await fetch(apiUrl("/auth/signup"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: normalizedName,
          phoneNumber: normalizedPhone,
        }),
      });

      const data = (await readJsonSafely(response)) as SignupResponse | null;

      if (!response.ok || !data?.accessToken || !data?.user) {
        const message =
          data && typeof data === "object" && "message" in data
            ? String(data.message)
            : "Could not create account.";

        setErrorMessage(message);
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
                Create a secure messaging profile with only your name and phone
                number.
              </p>
            </div>

            <div className="rounded-3xl bg-white/15 p-5 backdrop-blur">
              <p className="text-sm font-semibold uppercase tracking-wide text-white/80">
                Scalable foundation
              </p>
              <p className="mt-2 text-sm text-white/90">
                Built for real-time chat, encrypted messaging, private media,
                groups, and future mobile apps.
              </p>
            </div>
          </section>

          <section className="p-6 sm:p-10">
            <div className="mx-auto max-w-md">
              <div className="mb-8">
                <p className="text-sm font-semibold uppercase tracking-wide text-[#2A9FD6]">
                  Get started
                </p>
                <h2 className="mt-2 text-3xl font-black text-[#1F2937]">
                  Create account
                </h2>
                <p className="mt-2 text-sm text-[#6B7280]">
                  Register with your name and phone number.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#374151]">
                    Full name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-2xl border border-[#D1D5DB] bg-white px-4 py-3 text-[#1F2937] outline-none transition focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#81D8D0]/20"
                  />
                </div>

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
                  {isSubmitting ? "Creating account..." : "Create account"}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-[#6B7280]">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-[#2A9FD6] hover:underline"
                >
                  Log in
                </Link>
              </p>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
