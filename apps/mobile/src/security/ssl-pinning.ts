/**
 * SSL Certificate Pinning configuration.
 *
 * Pins the public key of babble.app's TLS certificate to prevent MITM attacks.
 * Uses react-native-ssl-pinning for fetch interception.
 * Install: npm install react-native-ssl-pinning
 *
 * To update pins: run `openssl s_client -connect babble.app:443 | openssl x509 -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64`
 */
import { fetch as pinnedFetch } from "react-native-ssl-pinning";

// SHA-256 hashes of the server's Subject Public Key Info (SPKI)
// Update these when renewing the TLS certificate.
const PINNED_HASHES = [
  // Primary certificate (update when cert rotates)
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", // placeholder — replace with real hash
  // Backup / intermediate
  "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=", // placeholder — replace with real hash
];

const PINNED_DOMAINS = ["babble.app", "api.babble.app", "app.babble.app"];

export interface PinnedRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE" | "PUT";
  headers?: Record<string, string>;
  body?: string;
  timeoutInterval?: number;
}

/**
 * Fetch wrapper that enforces SSL pinning.
 * Drop-in replacement for `fetch()` in API calls.
 */
export async function pinnedApiFetch(
  url: string,
  options: PinnedRequestOptions = {},
): Promise<Response> {
  const hostname = new URL(url).hostname;

  if (!PINNED_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`))) {
    // Not a pinned domain — use normal fetch
    return fetch(url, options as RequestInit);
  }

  const result = await pinnedFetch(url, {
    method: options.method ?? "GET",
    headers: options.headers ?? {},
    body: options.body,
    timeoutInterval: options.timeoutInterval ?? 30_000,
    sslPinning: {
      certs: PINNED_HASHES,
    },
  });

  // Adapt to standard Response interface
  return new Response(JSON.stringify(result.bodyString), {
    status: result.status,
    headers: result.headers as HeadersInit,
  });
}

export function getPinnedDomains(): string[] {
  return [...PINNED_DOMAINS];
}
