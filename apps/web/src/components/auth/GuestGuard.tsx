"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";

type GuestGuardProps = {
  children: ReactNode;
  redirectTo?: string;
};

export default function GuestGuard({
  children,
  redirectTo = "/chats",
}: GuestGuardProps) {
  const router = useRouter();
  const { user, isReady } = useAuth();

  useEffect(() => {
    if (isReady && user) {
      router.push(redirectTo);
    }
  }, [isReady, user, router, redirectTo]);

  if (!isReady) {
    return null;
  }

  if (user) {
    return null;
  }

  return <>{children}</>;
}
