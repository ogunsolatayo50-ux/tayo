"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { PhoneCall, Video } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { io, Socket } from "socket.io-client";
import { useAuth } from "@/components/auth/AuthProvider";
import { API_BASE_URL, apiFetch } from "@/lib/api";
import {
  expireStoredAuthSession,
  isAuthSessionError,
} from "@/lib/auth-storage";
import { clearCallHandoffStorage } from "@/lib/call-handoff-storage";

type CallType = "voice" | "video";

type CallSignalPayload = {
  chatId: string;
  callId?: string;
  callType?: CallType;
  fromUserId?: string;
  fromUserName?: string;
  toUserId?: string;
  signal?: unknown;
  reason?: string;
};

type CallProviderProps = {
  children: ReactNode;
};

const GLOBAL_PENDING_CALL_KEY = "babble:pending-call";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = `${base64String}${padding}`
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index);
  }

  return outputArray;
}


function getPendingCallSignalKey(callId: string) {
  return `babble:pending-call-signals:${callId}`;
}

function isBrowser() {
  return typeof window !== "undefined";
}

function storePendingCall(payload: CallSignalPayload) {
  if (!isBrowser() || !payload.callId) return;

  window.sessionStorage.setItem(GLOBAL_PENDING_CALL_KEY, JSON.stringify(payload));
}

function clearPendingCall(callId?: string) {
  if (!isBrowser()) return;

  if (!callId) {
    window.sessionStorage.removeItem(GLOBAL_PENDING_CALL_KEY);
    return;
  }

  const existing = window.sessionStorage.getItem(GLOBAL_PENDING_CALL_KEY);

  if (!existing) return;

  try {
    const parsed = JSON.parse(existing) as CallSignalPayload;

    if (parsed.callId === callId) {
      window.sessionStorage.removeItem(GLOBAL_PENDING_CALL_KEY);
    }
  } catch {
    window.sessionStorage.removeItem(GLOBAL_PENDING_CALL_KEY);
  }
}

function storePendingCallSignal(payload: CallSignalPayload) {
  if (!isBrowser() || !payload.callId || !payload.signal) return;

  const storageKey = getPendingCallSignalKey(payload.callId);
  const existing = window.sessionStorage.getItem(storageKey);

  let signals: unknown[] = [];

  if (existing) {
    try {
      const parsed = JSON.parse(existing);

      if (Array.isArray(parsed)) {
        signals = parsed;
      }
    } catch {
      signals = [];
    }
  }

  signals.push(payload.signal);
  window.sessionStorage.setItem(storageKey, JSON.stringify(signals.slice(-20)));
}

function clearPendingCallSignals(callId?: string) {
  if (!isBrowser() || !callId) return;

  window.sessionStorage.removeItem(getPendingCallSignalKey(callId));
}

export default function CallProvider({ children }: CallProviderProps) {
  const { user, accessToken, isReady } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const socketRef = useRef<Socket | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallSignalPayload | null>(
    null,
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported"
  >(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      return "unsupported";
    }

    return Notification.permission;
  });
  const [isPushSubscriptionSaved, setIsPushSubscriptionSaved] = useState(false);

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const registerPushSubscription = useCallback(
    async (shouldRequestPermission = false) => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setNotificationPermission("unsupported");
        return;
      }

      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

      if (!vapidPublicKey) {
        console.error("NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing.");
        return;
      }

      if (Notification.permission === "denied") {
        setNotificationPermission("denied");
        return;
      }

      if (Notification.permission === "default" && !shouldRequestPermission) {
        setNotificationPermission("default");
        return;
      }

      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();

      setNotificationPermission(permission);

      if (permission !== "granted") {
        return;
      }

      await navigator.serviceWorker.register("/sw.js");

      const registration = await navigator.serviceWorker.ready;
      const existingSubscription =
        await registration.pushManager.getSubscription();

      const subscription =
        existingSubscription ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      const response = await apiFetch("/users/me/push-subscriptions", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          ...subscription.toJSON(),
          userAgent: navigator.userAgent,
        }),
      });

      if (!response.ok) {
        console.error("Could not save push subscription.");
        setIsPushSubscriptionSaved(false);
        return;
      }

      setIsPushSubscriptionSaved(true);
    },
    [],
  );

  useEffect(() => {
    if (!isReady || !user || !accessToken) {
      socketRef.current?.disconnect();
      socketRef.current = null;

      if (isReady) {
        clearCallHandoffStorage();
        queueMicrotask(() => setIncomingCall(null));
      }

      return;
    }

    const socket = io(API_BASE_URL, {
      transports: ["websocket"],
      auth: {
        token: accessToken,
      },
    });

    socketRef.current = socket;

    socket.on("connect_error", (error) => {
      if (isAuthSessionError(error)) {
        expireStoredAuthSession();
        socket.disconnect();
      }
    });

    socket.emit("registerUser");

    socket.on("call:ring", (payload: CallSignalPayload) => {
      if (
        payload.fromUserId === user.id ||
        (payload.toUserId && payload.toUserId !== user.id) ||
        !payload.chatId ||
        !payload.callId ||
        !payload.callType
      ) {
        return;
      }

      storePendingCall(payload);

      if (pathnameRef.current === `/chats/${payload.chatId}`) {
        return;
      }

      setIncomingCall(payload);
    });

    socket.on("call:offer", (payload: CallSignalPayload) => {
      if (
        payload.fromUserId === user.id ||
        (payload.toUserId && payload.toUserId !== user.id)
      ) {
        return;
      }

      if (pathnameRef.current === `/chats/${payload.chatId}`) {
        return;
      }

      storePendingCallSignal(payload);
    });

    socket.on("call:answer", (payload: CallSignalPayload) => {
      if (
        payload.fromUserId === user.id ||
        (payload.toUserId && payload.toUserId !== user.id)
      ) {
        return;
      }

      if (pathnameRef.current === `/chats/${payload.chatId}`) {
        return;
      }

      storePendingCallSignal(payload);
    });

    socket.on("call:reject", (payload: CallSignalPayload) => {
      clearPendingCall(payload.callId);
      clearPendingCallSignals(payload.callId);

      setIncomingCall((current) =>
        current?.callId === payload.callId ? null : current,
      );
    });

    socket.on("call:end", (payload: CallSignalPayload) => {
      clearPendingCall(payload.callId);
      clearPendingCallSignals(payload.callId);

      setIncomingCall((current) =>
        current?.callId === payload.callId ? null : current,
      );
    });

    return () => {
      socket.off("connect_error");
      socket.off("call:ring");
      socket.off("call:offer");
      socket.off("call:answer");
      socket.off("call:reject");
      socket.off("call:end");
      socket.disconnect();

      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [accessToken, isReady, user]);

  function handleOpenIncomingCall() {
    if (!incomingCall) return;

    storePendingCall(incomingCall);
    router.push(`/chats/${incomingCall.chatId}`);
    setIncomingCall(null);
  }

  function handleDeclineIncomingCall() {
    if (!incomingCall || !user) return;

    socketRef.current?.emit("call:reject", {
      ...incomingCall,
      fromUserId: user.id,
      fromUserName: user.fullName,
      toUserId: incomingCall.fromUserId,
    } satisfies CallSignalPayload);

    clearPendingCall(incomingCall.callId);
    clearPendingCallSignals(incomingCall.callId);
    setIncomingCall(null);
  }

  return (
    <>
      {children}

      {user &&
      notificationPermission !== "unsupported" &&
      notificationPermission !== "denied" &&
      !isPushSubscriptionSaved ? (
        <button
          type="button"
          onClick={() => {
            void registerPushSubscription(true).catch((error) => {
              setIsPushSubscriptionSaved(false);
              console.error("Could not register push subscription.", error);
            });
          }}
          className="fixed bottom-5 left-5 z-[80] rounded-full bg-[#111827] px-4 py-3 text-sm font-semibold text-white shadow-xl transition hover:bg-[#1F2937]"
        >
          {notificationPermission === "granted"
            ? "Finish call notifications setup"
            : "Enable call notifications"}
        </button>
      ) : null}

      {incomingCall ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-white/80 px-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-[2rem] border border-[#E5E7EB] bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F3F4F6] text-[#374151]">
              {incomingCall.callType === "video" ? (
                <Video className="h-7 w-7" strokeWidth={1.45} />
              ) : (
                <PhoneCall className="h-7 w-7" strokeWidth={1.45} />
              )}
            </div>

            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.24em] text-[#6B7280]">
              Incoming call
            </p>

            <h3 className="mt-2 text-2xl font-bold text-[#111827]">
              {incomingCall.fromUserName || "Babble user"}
            </h3>

            <p className="mt-2 text-sm text-[#6B7280]">
              {incomingCall.callType === "video" ? "Video call" : "Voice call"}
            </p>

            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={handleDeclineIncomingCall}
                className="rounded-full bg-[#EF4444] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#DC2626]"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={handleOpenIncomingCall}
                className="rounded-full bg-[#111827] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1F2937]"
              >
                Open call
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
