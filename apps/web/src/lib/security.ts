/**
 * Frontend Security Utilities
 * XSS protection, CSRF tokens, input sanitization
 */

// ─── XSS / DOMPurify ──────────────────────────────────────────────────────
// Lazy-load DOMPurify to avoid SSR issues
type DOMPurify = typeof import('dompurify').default;

let DOMPurifyInstance: DOMPurify | null = null;

async function getDOMPurify() {
  if (typeof window === 'undefined') return null;
  if (!DOMPurifyInstance) {
    const mod = await import('dompurify');
    DOMPurifyInstance = mod.default;
  }
  return DOMPurifyInstance;
}

export async function sanitizeHTML(dirty: string): Promise<string> {
  const purify = await getDOMPurify();
  if (!purify) return dirty; // SSR: skip (never render HTML server-side)
  return purify.sanitize(dirty, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'br', 'p', 'span'],
    ALLOWED_ATTR: ['href', 'title', 'target', 'rel'],
    FORCE_BODY: false,
  });
}

/** Escape HTML entities — use for plain text content */
export function escapeHTML(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ─── CSRF Token ────────────────────────────────────────────────────────────
let csrfToken: string | null = null;

export async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  try {
    const res = await fetch('/api/auth/csrf', { credentials: 'include' });
    if (res.ok) {
      const data = await res.json();
      csrfToken = data.token;
      return csrfToken!;
    }
  } catch {
    // Fallback: generate client-side token (weaker but functional)
  }
  csrfToken = crypto.randomUUID();
  sessionStorage.setItem('csrf_token', csrfToken);
  return csrfToken;
}

export function invalidateCsrfToken() {
  csrfToken = null;
  sessionStorage.removeItem('csrf_token');
}

// ─── Secure Cookie helpers ─────────────────────────────────────────────────
export const COOKIE_OPTIONS = {
  httpOnly: true,    // not accessible via JS
  secure: true,      // HTTPS only
  sameSite: 'strict' as const,
  path: '/',
} as const;

// ─── Input Sanitization ────────────────────────────────────────────────────
export function sanitizeUsername(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 32);
}

export function sanitizePhoneNumber(input: string): string {
  const digits = input.replace(/[^\d+]/g, '');
  // E.164 format
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export function sanitizeMessage(input: string): string {
  return input.trim().slice(0, 10_000);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function isValidPhoneE164(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone);
}

export function isStrongPassword(password: string): {
  valid: boolean;
  message?: string;
} {
  if (password.length < 8) return { valid: false, message: 'At least 8 characters required' };
  if (!/[A-Z]/.test(password)) return { valid: false, message: 'At least one uppercase letter' };
  if (!/[a-z]/.test(password)) return { valid: false, message: 'At least one lowercase letter' };
  if (!/[0-9]/.test(password)) return { valid: false, message: 'At least one number' };
  return { valid: true };
}

// ─── Content Security Policy headers (for middleware/next.config) ──────────
export const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-eval' 'unsafe-inline'",   // Next.js needs unsafe-eval in dev
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob:",
  "connect-src 'self' wss: https:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
