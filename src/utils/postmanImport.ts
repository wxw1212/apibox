import type {
  ApiRequest,
  AuthConfig,
  BodyConfig,
  CollectionFolder,
  HttpMethod,
  KeyValue,
  WorkspaceData,
} from "../types/pingbox";
import { uid } from "./urlParams";

const VALID_METHODS = new Set<HttpMethod>([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);

export function exportCollectionsJson(collections: CollectionFolder[]): string {
  return JSON.stringify(
    {
      format: "pingbox-v1",
      exportedAt: new Date().toISOString(),
      collections,
    },
    null,
    2,
  );
}

/**
 * Imports either PingBox JSON (`pingbox-v1` / WorkspaceData) or Postman Collection v2.1 JSON.
 */
export function importCollectionsFromJson(rawJson: string): CollectionFolder[] {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;

  // 1. PingBox format
  if (Array.isArray(parsed.collections)) {
    return (parsed.collections as CollectionFolder[]).map((folder) => ({
      id: folder.id || uid("col"),
      name: folder.name || "未命名集合",
      requests: Array.isArray(folder.requests) ? folder.requests : [],
    }));
  }

  // 2. Postman Collection v2.1 format
  if (Array.isArray(parsed.item)) {
    const info = (parsed.info as Record<string, unknown>) || {};
    const rootName = typeof info.name === "string" ? info.name : "Postman 导入集合";
    const folders: CollectionFolder[] = [];
    const rootRequests: ApiRequest[] = [];

    const walkItems = (items: unknown[], targetList: ApiRequest[]) => {
      for (const entry of items) {
        if (!entry || typeof entry !== "object") continue;
        const obj = entry as Record<string, unknown>;
        if (Array.isArray(obj.item)) {
          const subReqs: ApiRequest[] = [];
          walkItems(obj.item, subReqs);
          folders.push({
            id: uid("col"),
            name: typeof obj.name === "string" ? obj.name : "Folder",
            requests: subReqs,
          });
        } else if (obj.request && typeof obj.request === "object") {
          targetList.push(convertPostmanRequest(obj));
        }
      }
    };

    walkItems(parsed.item, rootRequests);
    if (rootRequests.length > 0) {
      folders.unshift({
        id: uid("col"),
        name: rootName,
        requests: rootRequests,
      });
    }
    return folders;
  }

  throw new Error("无法识别的 JSON 格式（支持 PingBox JSON 与 Postman v2.1）");
}

function convertPostmanRequest(entry: Record<string, unknown>): ApiRequest {
  const name = typeof entry.name === "string" ? entry.name : "未命名接口";
  const req = entry.request as Record<string, unknown>;
  const rawMethod =
    typeof req.method === "string" ? req.method.toUpperCase() : "GET";
  const method: HttpMethod = VALID_METHODS.has(rawMethod as HttpMethod)
    ? (rawMethod as HttpMethod)
    : "GET";

  let url = "";
  const params: KeyValue[] = [];
  if (typeof req.url === "string") {
    url = req.url;
  } else if (req.url && typeof req.url === "object") {
    const u = req.url as Record<string, unknown>;
    url = typeof u.raw === "string" ? u.raw : "";
    if (Array.isArray(u.query)) {
      for (const q of u.query) {
        if (!q || typeof q !== "object") continue;
        const qObj = q as Record<string, unknown>;
        params.push({
          id: uid("qp"),
          key: String(qObj.key ?? ""),
          value: String(qObj.value ?? ""),
          enabled: qObj.disabled !== true,
        });
      }
    }
  }

  const headers: KeyValue[] = Array.isArray(req.header)
    ? req.header.map((h) => {
        const hObj = (h || {}) as Record<string, unknown>;
        return {
          id: uid("hd"),
          key: String(hObj.key ?? ""),
          value: String(hObj.value ?? ""),
          enabled: hObj.disabled !== true,
        };
      })
    : [];

  let auth: AuthConfig = { type: "none" };
  if (req.auth && typeof req.auth === "object") {
    const a = req.auth as Record<string, unknown>;
    if (a.type === "bearer" && Array.isArray(a.bearer)) {
      const tok = a.bearer.find((x: Record<string, unknown>) => x?.key === "token");
      auth = { type: "bearer", token: String(tok?.value ?? "") };
    } else if (a.type === "basic" && Array.isArray(a.basic)) {
      const u = a.basic.find((x: Record<string, unknown>) => x?.key === "username");
      const p = a.basic.find((x: Record<string, unknown>) => x?.key === "password");
      auth = {
        type: "basic",
        username: String(u?.value ?? ""),
        password: String(p?.value ?? ""),
      };
    }
  }

  let body: BodyConfig = { type: "none" };
  if (req.body && typeof req.body === "object") {
    const b = req.body as Record<string, unknown>;
    if (b.mode === "raw" && typeof b.raw === "string") {
      const opts = b.options as Record<string, Record<string, unknown>> | undefined;
      const lang = opts?.raw?.language;
      if (lang === "json" || b.raw.trim().startsWith("{") || b.raw.trim().startsWith("[")) {
        body = { type: "json", content: b.raw };
      } else {
        body = { type: "raw", content: b.raw, contentType: "text/plain" };
      }
    } else if (b.mode === "urlencoded" && Array.isArray(b.urlencoded)) {
      body = {
        type: "formUrlEncoded",
        fields: b.urlencoded.map((f) => {
          const fObj = (f || {}) as Record<string, unknown>;
          return {
            id: uid("fe"),
            key: String(fObj.key ?? ""),
            value: String(fObj.value ?? ""),
            enabled: fObj.disabled !== true,
          };
        }),
      };
    }
  }

  return {
    id: uid("req"),
    name,
    method,
    url,
    params,
    headers,
    auth,
    body,
  };
}

export function isWorkspaceData(data: unknown): data is WorkspaceData {
  return (
    typeof data === "object" &&
    data !== null &&
    Array.isArray((data as WorkspaceData).collections) &&
    Array.isArray((data as WorkspaceData).environments)
  );
}
