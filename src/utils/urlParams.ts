import type { KeyValue } from "../types/pingbox";

export function uid(prefix = "id"): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`;
}

/**
 * Extracts query parameters from a URL string while preserving `{{var}}` placeholders.
 */
export function parseQueryFromUrl(rawUrl: string): KeyValue[] {
  const qIndex = rawUrl.indexOf("?");
  if (qIndex === -1) return [];
  const queryStr = rawUrl.slice(qIndex + 1).split("#")[0];
  if (!queryStr) return [];

  return queryStr
    .split("&")
    .filter((part) => part.length > 0)
    .map((part) => {
      const eq = part.indexOf("=");
      if (eq === -1) {
        return {
          id: uid("qp"),
          key: safeDecode(part),
          value: "",
          enabled: true,
        };
      }
      return {
        id: uid("qp"),
        key: safeDecode(part.slice(0, eq)),
        value: safeDecode(part.slice(eq + 1)),
        enabled: true,
      };
    });
}

/**
 * Rebuilds the URL query string from enabled KeyValue params while keeping disabled rows in state.
 */
export function syncUrlWithParams(rawUrl: string, params: KeyValue[]): string {
  const hashIdx = rawUrl.indexOf("#");
  const hash = hashIdx !== -1 ? rawUrl.slice(hashIdx) : "";
  const withoutHash = hashIdx !== -1 ? rawUrl.slice(0, hashIdx) : rawUrl;
  const qIdx = withoutHash.indexOf("?");
  const base = qIdx !== -1 ? withoutHash.slice(0, qIdx) : withoutHash;

  const active = params.filter((p) => p.enabled && p.key.trim().length > 0);
  if (active.length === 0) {
    return `${base}${hash}`;
  }

  const query = active
    .map((p) => `${encodePreservingVars(p.key)}=${encodePreservingVars(p.value)}`)
    .join("&");

  return `${base}?${query}${hash}`;
}

function safeDecode(s: string): string {
  if (s.includes("{{")) return s;
  try {
    return decodeURIComponent(s.replace(/\+/g, " "));
  } catch {
    return s;
  }
}

function encodePreservingVars(s: string): string {
  if (s.includes("{{")) return s;
  return encodeURIComponent(s);
}
