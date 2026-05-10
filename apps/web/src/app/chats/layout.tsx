'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../lib/store';
import { connectSocket, disconnectSocket } from '../../lib/socket';
import { tokenStorage } from '../../lib/api';

export default function ChatsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const hydrate = useAuthStore((s) => s.hydrate);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const user = useAuthStore((s) => s.user);
  const [bootChecked, setBootChecked] = useState(false);

  useEffect(() => {
    hydrate();
    setBootChecked(true);
  }, [hydrate]);

  useEffect(() => {
    if (!bootChecked) return;
    const access = tokenStorage.getAccess();
    if (!access || !user) {
      router.replace('/login');
      return;
    }
    const socket = connectSocket();
    return () => {
      if (socket) disconnectSocket();
    };
  }, [bootChecked, user, router]);

  if (!isHydrated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Loading…
      </div>
    );
  }

  return <>{children}</>;
}
