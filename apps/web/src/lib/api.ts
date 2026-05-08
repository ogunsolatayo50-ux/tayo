import {
  expireStoredAuthSession,
  getStoredAccessToken,
} from "@/lib/auth-storage";

type ApiFetchOptions = RequestInit & {
  auth?: boolean;
};

export const API_BASE_URL =
  (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:4000").replace(
    /\/+$/,
    "",
  );

const LOCAL_API_ORIGINS = new Set([
  "http://localhost:4000",
  "http://127.0.0.1:4000",
  "http://localhost:4001",
  "http://127.0.0.1:4001",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);

export function apiUrl(path: string) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    try {
      const url = new URL(path);

      if (LOCAL_API_ORIGINS.has(url.origin)) {
        return `${API_BASE_URL}${url.pathname}${url.search}${url.hash}`;
      }
    } catch {
      return path;
    }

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

  const response = await fetch(apiUrl(input), {
    ...rest,
    headers: finalHeaders,
  });

  if (auth && response.status === 401) {
    expireStoredAuthSession();
  }

  return response;
}

export async function authenticatedFetch(
  input: string,
  options: RequestInit = {},
) {
  const { headers, ...rest } = options;
  const finalHeaders = new Headers(headers);
  const token = getStoredAccessToken();

  if (token) {
    finalHeaders.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(apiUrl(input), {
    ...rest,
    headers: finalHeaders,
  });

  if (response.status === 401) {
    expireStoredAuthSession();
  }

  return response;
}
