// Input sanitization utilities — strip control chars, truncate, validate patterns.

const CONTROL_CHAR_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

export function stripControlChars(value: string): string {
  return value.replace(CONTROL_CHAR_RE, "");
}

export function sanitizeText(value: string, maxLength = 10_000): string {
  if (typeof value !== "string") return "";
  return stripControlChars(value).trim().slice(0, maxLength);
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^\w\s.\-()[\]]/g, "")
    .replace(/\.{2,}/g, ".")
    .trim()
    .slice(0, 255);
}

export function isValidE164Phone(value: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(value);
}

export function isValidUsername(value: string): boolean {
  return /^[a-zA-Z0-9_]{3,30}$/.test(value);
}

export function isValidUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function sanitizeChatInput(value: string): string {
  return sanitizeText(value, 4_000);
}

export function sanitizeBio(value: string): string {
  return sanitizeText(value, 160);
}

export function sanitizeDisplayName(value: string): string {
  return sanitizeText(value, 100);
}
