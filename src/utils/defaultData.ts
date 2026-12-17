import type { ApiRequest, RequestTab, WorkspaceData } from "../types/pingbox";
import { uid } from "./urlParams";

export function createBlankRequest(name = "未命名接口"): ApiRequest {
  return {
    id: uid("req"),
    name,
    method: "GET",
    url: "",
    params: [],
    headers: [],
    auth: { type: "none" },
    body: { type: "none" },
  };
}

export function createDefaultWorkspace(): WorkspaceData {
  const sampleGet: ApiRequest = {
    id: "req-sample-get",
    name: "获取文章示例 (GET)",
    method: "GET",
    url: "{{baseUrl}}/posts/1",
    params: [],
    headers: [{ id: "h-1", key: "Accept", value: "application/json", enabled: true }],
    auth: { type: "none" },
    body: { type: "none" },
  };

  const samplePost: ApiRequest = {
    id: "req-sample-post",
    name: "创建文章示例 (POST)",
    method: "POST",
    url: "{{baseUrl}}/posts",
    params: [],
    headers: [
      { id: "h-2", key: "Content-Type", value: "application/json", enabled: true },
    ],
    auth: { type: "none" },
    body: {
      type: "json",
      content: JSON.stringify(
        {
          title: "Hello PingBox",
          body: "Lightweight API debugging with Rust & Tauri",
          userId: 1,
        },
        null,
        2,
      ),
    },
  };

  return {
    collections: [
      {
        id: "col-starter",
        name: "快速上手示例",
        requests: [sampleGet, samplePost],
      },
    ],
    environments: [
      {
        id: "env-dev",
        name: "Dev (示例环境)",
        variables: [
          {
            id: "ev-1",
            key: "baseUrl",
            value: "https://jsonplaceholder.typicode.com",
            enabled: true,
          },
        ],
      },
    ],
    activeEnvId: "env-dev",
    history: [],
    settings: {
      theme: "dark",
      splitDirection: "vertical",
      timeoutMs: 30000,
      ignoreSsl: true,
    },
  };
}

export function createTabFromRequest(
  request: ApiRequest,
  collectionId: string | null = null,
  savedRequestId: string | null = null,
): RequestTab {
  return {
    tabId: uid("tab"),
    collectionId,
    savedRequestId,
    dirty: false,
    request: structuredClone(request),
    loading: false,
    response: null,
    error: null,
  };
}

export function methodBadgeColor(method: string): string {
  switch (method.toUpperCase()) {
    case "GET":
      return "text-emerald-600 dark:text-emerald-400";
    case "POST":
      return "text-amber-600 dark:text-amber-400";
    case "PUT":
      return "text-blue-600 dark:text-blue-400";
    case "PATCH":
      return "text-violet-600 dark:text-violet-400";
    case "DELETE":
      return "text-rose-600 dark:text-rose-400";
    default:
      return "text-slate-600 dark:text-slate-400";
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
