"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";

type AuthGuardProps = {
  children: ReactNode;
  redirectTo?: string;
};

export default function AuthGuard({
  children,
  redirectTo = "/login",
}: AuthGuardProps) {
  const router = useRouter();
  const { user, accessToken, isReady } = useAuth();

  useEffect(() => {
    if (isReady && (!user || !accessToken)) {
      router.push(redirectTo);
    }
  }, [accessToken, isReady, user, router, redirectTo]);

  if (!isReady) {
    return null;
  }

  if (!user || !accessToken) {
    return null;
  }

  return <>{children}</>;
}
