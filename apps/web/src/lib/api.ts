import { getStoredAccessToken } from "@/lib/auth-storage";

type ApiFetchOptions = RequestInit & {
  auth?: boolean;
};

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

export function apiUrl(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function apiFetch(input: string, options: ApiFetchOptions = {}) {
  const { auth, headers, ...rest } = options;

  const finalHeaders = new Headers(headers);

  if (!(rest.body instanceof FormData) && !finalHeaders.has("Content-Type")) {
    finalHeaders.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getStoredAccessToken();

    if (token) {
      finalHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  return fetch(apiUrl(input), {
    ...rest,
    headers: finalHeaders,
  });
}
