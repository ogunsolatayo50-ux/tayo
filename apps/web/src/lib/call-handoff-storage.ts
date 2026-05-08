const GLOBAL_PENDING_CALL_KEY = "babble:pending-call";
const PENDING_CALL_SIGNAL_KEY_PREFIX = "babble:pending-call-signals:";

export function clearCallHandoffStorage() {
  if (typeof window === "undefined") return;

  window.sessionStorage.removeItem(GLOBAL_PENDING_CALL_KEY);

  for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = window.sessionStorage.key(index);

    if (key?.startsWith(PENDING_CALL_SIGNAL_KEY_PREFIX)) {
      window.sessionStorage.removeItem(key);
    }
  }
}
