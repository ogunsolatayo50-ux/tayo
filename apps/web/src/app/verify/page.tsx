"use client";

import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiUrl } from "@/lib/api";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN = 60; // seconds

function readError(v: unknown, fallback: string): string {
  if (v && typeof v === "object" && "message" in v) {
    const m = (v as { message?: unknown }).message;
    if (typeof m === "string" && m.trim()) return m;
  }
  return fallback;
}

function VerifyPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuth();

  const phone = searchParams.get("phone") ?? "";

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [countdown, setCountdown] = useState(RESEND_COOLDOWN);

  const inputRefs = useRef<Array<HTMLInputElement | null>>(Array(OTP_LENGTH).fill(null));

  // Auto-send OTP on mount
  useEffect(() => {
    if (phone) sendOtp(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown timer
  useEffect(() => {
    if (countdown <= 0) return;
    const id = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(id);
  }, [countdown]);

  async function sendOtp(isResend = true) {
    if (!phone) { setError("Phone number is missing. Please go back and try again."); return; }
    setIsSending(true); setError(""); setSuccess("");
    try {
      const res = await fetch(apiUrl("/auth/otp/send"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phone }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(readError(data, "Could not send OTP"));
      if (isResend) {
        setSuccess("A new code has been sent.");
        setDigits(Array(OTP_LENGTH).fill(""));
        inputRefs.current[0]?.focus();
      }
      setCountdown(RESEND_COOLDOWN);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code");
    } finally {
      setIsSending(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const otp = digits.join("");
    if (otp.length < OTP_LENGTH) { setError("Enter the full 6-digit code."); return; }

    setIsSubmitting(true); setError(""); setSuccess("");
    try {
      const res = await fetch(apiUrl("/auth/otp/verify"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: phone, otp }),
      });
      const data = await res.json().catch(() => null) as Record<string, unknown> | null;
      if (!res.ok) throw new Error(readError(data, "Invalid or expired code"));

      // If the server returned tokens, log the user in immediately
      if (data && "accessToken" in data && "user" in data) {
        login(data.user as Parameters<typeof login>[0], data.accessToken as string);
      }
      router.push("/chats");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
      setDigits(Array(OTP_LENGTH).fill(""));
      inputRefs.current[0]?.focus();
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleDigitChange(index: number, value: string) {
    // Allow paste of full code
    if (value.length > 1) {
      const cleaned = value.replace(/\D/g, "").slice(0, OTP_LENGTH);
      const next = [...digits];
      for (let i = 0; i < OTP_LENGTH; i++) next[i] = cleaned[i] ?? "";
      setDigits(next);
      const focusIdx = Math.min(cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    const digit = value.replace(/\D/g, "");
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    if (digit && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  const otp = digits.join("");
  const isComplete = otp.length === OTP_LENGTH;

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center justify-center">
        <div className="w-full rounded-3xl border border-[#E5E7EB] bg-white p-8 shadow-sm">

          {/* Header */}
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF8FF]">
              <span className="text-2xl">📱</span>
            </div>
            <h1 className="text-2xl font-black text-[#1F2937]">Verify your number</h1>
            <p className="mt-2 text-sm text-[#6B7280]">
              We sent a 6-digit code to{" "}
              <span className="font-semibold text-[#374151]">{phone || "your phone"}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* OTP input boxes */}
            <div className="flex justify-center gap-2.5">
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => { inputRefs.current[i] = el; }}
                  type="text"
                  inputMode="numeric"
                  maxLength={OTP_LENGTH}
                  value={d}
                  onChange={(e) => handleDigitChange(i, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                  onFocus={(e) => e.target.select()}
                  className={[
                    "h-13 w-11 rounded-2xl border-2 text-center text-xl font-bold text-[#1F2937] outline-none transition",
                    d
                      ? "border-[#2A9FD6] bg-[#EFF8FF]"
                      : "border-[#E5E7EB] bg-white focus:border-[#2A9FD6] focus:ring-4 focus:ring-[#2A9FD6]/10",
                  ].join(" ")}
                />
              ))}
            </div>

            {error && (
              <p className="rounded-2xl bg-red-50 px-4 py-2.5 text-center text-sm font-medium text-red-600">
                {error}
              </p>
            )}
            {success && (
              <p className="rounded-2xl bg-emerald-50 px-4 py-2.5 text-center text-sm font-medium text-emerald-700">
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={!isComplete || isSubmitting}
              className="w-full rounded-2xl bg-[#2A9FD6] py-3.5 font-semibold text-white transition hover:bg-[#238FC1] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Verifying…" : "Verify"}
            </button>
          </form>

          {/* Resend */}
          <div className="mt-6 text-center text-sm text-[#6B7280]">
            {countdown > 0 ? (
              <span>Resend code in <span className="font-semibold text-[#374151]">{countdown}s</span></span>
            ) : (
              <button
                onClick={() => sendOtp(true)}
                disabled={isSending}
                className="font-semibold text-[#2A9FD6] hover:underline disabled:opacity-60"
              >
                {isSending ? "Sending…" : "Resend code"}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={null}>
      <VerifyPageContent />
    </Suspense>
  );
}
