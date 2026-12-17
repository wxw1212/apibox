import { useMemo, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  CheckCircle2,
  Code2,
  FileUp,
  Plus,
  Save,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import type {
  ApiRequest,
  FormDataField,
  HttpMethod,
  KeyValue,
} from "../types/pingbox";
import { methodBadgeColor } from "../utils/defaultData";
import { parseQueryFromUrl, syncUrlWithParams, uid } from "../utils/urlParams";
import { KeyValueEditor } from "./KeyValueEditor";

interface RequestPaneProps {
  request: ApiRequest;
  loading: boolean;
  dirty: boolean;
  curlNotice?: string | null;
  onDismissCurlNotice?: () => void;
  onPasteCurl: (command: string) => Promise<void>;
  onChange: (next: ApiRequest) => void;
  onSend: () => void;
  onCancel: () => void;
  onSave: () => void;
  onOpenCodeModal: () => void;
}

const METHODS: HttpMethod[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
];

type SubTab = "params" | "headers" | "auth" | "body";

export function RequestPane({
  request,
  loading,
  dirty,
  curlNotice,
  onDismissCurlNotice,
  onPasteCurl,
  onChange,
  onSend,
  onCancel,
  onSave,
  onOpenCodeModal,
}: RequestPaneProps) {
  const [subTab, setSubTab] = useState<SubTab>("params");

  const jsonError = useMemo(() => {
    if (request.body.type !== "json") return null;
    const trimmed = request.body.content.trim();
    if (!trimmed) return null;
    try {
      // Allow {{var}} placeholders by replacing them with placeholder strings before validation
      const sanitized = trimmed.replace(/\{\{\s*[^}]+\s*\}\}/g, '"__var__"');
      JSON.parse(sanitized);
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }, [request.body]);

  const handleUrlChange = (newUrl: string) => {
    const parsedParams = parseQueryFromUrl(newUrl);
    const disabledParams = request.params.filter((p) => !p.enabled);
    onChange({
      ...request,
      url: newUrl,
      params: [...parsedParams, ...disabledParams],
    });
  };

  const handleParamsChange = (nextParams: KeyValue[]) => {
    const nextUrl = syncUrlWithParams(request.url, nextParams);
    onChange({
      ...request,
      url: nextUrl,
      params: nextParams,
    });
  };

  const handleFormatJson = () => {
    if (request.body.type !== "json") return;
    try {
      const parsed = JSON.parse(request.body.content);
      onChange({
        ...request,
        body: { type: "json", content: JSON.stringify(parsed, null, 2) },
      });
    } catch {
      // Ignore if invalid JSON (live error badge already warns the user)
    }
  };

  const handlePickMultipartFile = async (fieldId: string) => {
    if (request.body.type !== "multipart") return;
    const selected = await openDialog({ multiple: false });
    if (!selected || Array.isArray(selected)) return;
    const fields = request.body.fields.map((f) =>
      f.id === fieldId ? { ...f, value: selected } : f,
    );
    onChange({ ...request, body: { type: "multipart", fields } });
  };

  const activeParamsCount = request.params.filter(
    (p) => p.enabled && p.key.trim(),
  ).length;
  const activeHeadersCount = request.headers.filter(
    (h) => h.enabled && h.key.trim(),
  ).length;

  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-slate-950">
      {/* URL Bar */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={request.name}
            onChange={(e) => onChange({ ...request, name: e.target.value })}
            placeholder="接口名称"
            className="text-xs font-medium bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 focus:bg-slate-100 dark:focus:bg-slate-900 px-2 py-1 rounded outline-none flex-1 max-w-xs"
          />
          <div className="flex-1" />
          <button
            onClick={onOpenCodeModal}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5" />
            生成代码
          </button>
          <button
            onClick={onSave}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              dirty
                ? "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            保存
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex-1 flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus-within:border-indigo-500 transition overflow-hidden">
            <select
              value={request.method}
              onChange={(e) =>
                onChange({ ...request, method: e.target.value as HttpMethod })
              }
              className={`px-3 py-2 text-xs font-bold bg-transparent outline-none cursor-pointer border-r border-slate-200 dark:border-slate-700 ${methodBadgeColor(request.method)}`}
            >
              {METHODS.map((m) => (
                <option
                  key={m}
                  value={m}
                  className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {m}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={request.url}
              onChange={(e) => handleUrlChange(e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData("text");
                if (/^\s*curl(\.exe)?(\s|$)/i.test(pasted)) {
                  e.preventDefault();
                  void onPasteCurl(pasted);
                }
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  onSend();
                }
              }}
              placeholder="输入请求 URL，或直接粘贴 cURL 命令自动识别回填..."
              className="flex-1 px-3 py-2 text-xs font-mono bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none"
            />
          </div>

          {loading ? (
            <button
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-xs transition cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              取消
            </button>
          ) : (
            <button
              onClick={onSend}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              发送
            </button>
          )}
        </div>

        {curlNotice && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300">
            <div className="flex items-center gap-1.5 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{curlNotice}</span>
            </div>
            {onDismissCurlNotice && (
              <button
                onClick={onDismissCurlNotice}
                className="p-0.5 hover:opacity-70 cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="px-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-4 text-xs select-none">
        {(
          [
            ["params", `Params${activeParamsCount ? ` (${activeParamsCount})` : ""}`],
            ["headers", `Headers${activeHeadersCount ? ` (${activeHeadersCount})` : ""}`],
            ["auth", `Auth${request.auth.type !== "none" ? " •" : ""}`],
            ["body", `Body${request.body.type !== "none" ? " •" : ""}`],
          ] as [SubTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSubTab(id)}
            className={`py-2.5 border-b-2 font-medium transition cursor-pointer ${
              subTab === id
                ? "border-indigo-500 text-indigo-600 dark:text-indigo-400"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-auto p-3">
        {subTab === "params" && (
          <KeyValueEditor
            items={request.params}
            onChange={handleParamsChange}
            keyPlaceholder="参数名 (Query)"
            valuePlaceholder="参数值"
          />
        )}

        {subTab === "headers" && (
          <KeyValueEditor
            items={request.headers}
            onChange={(headers) => onChange({ ...request, headers })}
            keyPlaceholder="Header 名称"
            valuePlaceholder="Header 值"
          />
        )}

        {subTab === "auth" && (
          <div className="space-y-3 max-w-lg text-xs">
            <div className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400 w-20">
                认证方式
              </span>
              <select
                value={request.auth.type}
                onChange={(e) => {
                  const t = e.target.value;
                  if (t === "none") onChange({ ...request, auth: { type: "none" } });
                  else if (t === "bearer")
                    onChange({ ...request, auth: { type: "bearer", token: "" } });
                  else if (t === "basic")
                    onChange({
                      ...request,
                      auth: { type: "basic", username: "", password: "" },
                    });
                  else
                    onChange({
                      ...request,
                      auth: {
                        type: "apiKey",
                        key: "X-API-Key",
                        value: "",
                        addTo: "header",
                      },
                    });
                }}
                className="px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
              >
                <option value="none">无认证 (None)</option>
                <option value="bearer">Bearer Token</option>
                <option value="basic">Basic Auth</option>
                <option value="apiKey">API Key</option>
              </select>
            </div>

            {request.auth.type === "bearer" && (
              <div className="flex items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400 w-20">
                  Token
                </span>
                <input
                  type="text"
                  value={request.auth.token}
                  onChange={(e) =>
                    onChange({
                      ...request,
                      auth: { type: "bearer", token: e.target.value },
                    })
                  }
                  placeholder="输入 Token 或 {{token}}"
                  className="flex-1 px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            )}

            {request.auth.type === "basic" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400 w-20">
                    Username
                  </span>
                  <input
                    type="text"
                    value={request.auth.username}
                    onChange={(e) =>
                      onChange({
                        ...request,
                        auth: {
                          type: "basic",
                          username: e.target.value,
                          password:
                            request.auth.type === "basic"
                              ? request.auth.password
                              : "",
                        },
                      })
                    }
                    className="flex-1 px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400 w-20">
                    Password
                  </span>
                  <input
                    type="password"
                    value={request.auth.password}
                    onChange={(e) =>
                      onChange({
                        ...request,
                        auth: {
                          type: "basic",
                          username:
                            request.auth.type === "basic"
                              ? request.auth.username
                              : "",
                          password: e.target.value,
                        },
                      })
                    }
                    className="flex-1 px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono outline-none"
                  />
                </div>
              </div>
            )}

            {request.auth.type === "apiKey" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400 w-20">
                    Key
                  </span>
                  <input
                    type="text"
                    value={request.auth.key}
                    onChange={(e) =>
                      onChange({
                        ...request,
                        auth: {
                          ...(request.auth as Extract<
                            ApiRequest["auth"],
                            { type: "apiKey" }
                          >),
                          key: e.target.value,
                        },
                      })
                    }
                    className="flex-1 px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400 w-20">
                    Value
                  </span>
                  <input
                    type="text"
                    value={request.auth.value}
                    onChange={(e) =>
                      onChange({
                        ...request,
                        auth: {
                          ...(request.auth as Extract<
                            ApiRequest["auth"],
                            { type: "apiKey" }
                          >),
                          value: e.target.value,
                        },
                      })
                    }
                    className="flex-1 px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400 w-20">
                    添加到
                  </span>
                  <select
                    value={request.auth.addTo}
                    onChange={(e) =>
                      onChange({
                        ...request,
                        auth: {
                          ...(request.auth as Extract<
                            ApiRequest["auth"],
                            { type: "apiKey" }
                          >),
                          addTo: e.target.value as "header" | "query",
                        },
                      })
                    }
                    className="px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                  >
                    <option value="header">Header</option>
                    <option value="query">Query Params</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {subTab === "body" && (
          <div className="flex flex-col h-full gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ["none", "none"],
                    ["json", "JSON"],
                    ["formUrlEncoded", "x-www-form-urlencoded"],
                    ["multipart", "form-data"],
                    ["raw", "raw"],
                  ] as const
                ).map(([type, label]) => (
                  <button
                    key={type}
                    onClick={() => {
                      if (request.body.type === type) return;
                      if (type === "none")
                        onChange({ ...request, body: { type: "none" } });
                      else if (type === "json")
                        onChange({
                          ...request,
                          body: { type: "json", content: "{\n  \n}" },
                        });
                      else if (type === "formUrlEncoded")
                        onChange({
                          ...request,
                          body: { type: "formUrlEncoded", fields: [] },
                        });
                      else if (type === "multipart")
                        onChange({
                          ...request,
                          body: { type: "multipart", fields: [] },
                        });
                      else
                        onChange({
                          ...request,
                          body: {
                            type: "raw",
                            content: "",
                            contentType: "text/plain",
                          },
                        });
                    }}
                    className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition ${
                      request.body.type === type
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {request.body.type === "json" && (
                <div className="flex items-center gap-2">
                  {jsonError && (
                    <span
                      title={jsonError}
                      className="text-[11px] text-rose-500 truncate max-w-[200px]"
                    >
                      JSON 语法有误
                    </span>
                  )}
                  <button
                    onClick={handleFormatJson}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    格式化 JSON
                  </button>
                </div>
              )}
            </div>

            {request.body.type === "none" && (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                当前请求不包含 Body
              </div>
            )}

            {request.body.type === "json" && (
              <textarea
                value={request.body.content}
                onChange={(e) =>
                  onChange({
                    ...request,
                    body: { type: "json", content: e.target.value },
                  })
                }
                spellCheck={false}
                placeholder='{"key": "value"}'
                className="flex-1 min-h-[140px] w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 resize-none"
              />
            )}

            {request.body.type === "raw" && (
              <div className="flex-1 flex flex-col gap-2">
                <input
                  type="text"
                  value={request.body.contentType}
                  onChange={(e) =>
                    onChange({
                      ...request,
                      body: {
                        type: "raw",
                        content:
                          request.body.type === "raw"
                            ? request.body.content
                            : "",
                        contentType: e.target.value,
                      },
                    })
                  }
                  placeholder="Content-Type (如 text/plain)"
                  className="w-56 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-mono outline-none"
                />
                <textarea
                  value={request.body.content}
                  onChange={(e) =>
                    onChange({
                      ...request,
                      body: {
                        type: "raw",
                        content: e.target.value,
                        contentType:
                          request.body.type === "raw"
                            ? request.body.contentType
                            : "text/plain",
                      },
                    })
                  }
                  spellCheck={false}
                  className="flex-1 min-h-[120px] w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            )}

            {request.body.type === "formUrlEncoded" && (
              <KeyValueEditor
                items={request.body.fields}
                onChange={(fields) =>
                  onChange({
                    ...request,
                    body: { type: "formUrlEncoded", fields },
                  })
                }
              />
            )}

            {request.body.type === "multipart" && (
              <div className="space-y-2 text-xs">
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="w-8 py-1.5 px-2" />
                        <th className="py-1.5 px-2 text-left">Key</th>
                        <th className="w-20 py-1.5 px-2 text-left">类型</th>
                        <th className="py-1.5 px-2 text-left">Value / 文件</th>
                        <th className="w-8 py-1.5 px-2" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {request.body.fields.map((field: FormDataField) => (
                        <tr key={field.id}>
                          <td className="py-1 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={field.enabled}
                              onChange={(e) => {
                                if (request.body.type !== "multipart") return;
                                const fields = request.body.fields.map((f) =>
                                  f.id === field.id
                                    ? { ...f, enabled: e.target.checked }
                                    : f,
                                );
                                onChange({
                                  ...request,
                                  body: { type: "multipart", fields },
                                });
                              }}
                              className="accent-indigo-600"
                            />
                          </td>
                          <td className="py-1 px-1.5">
                            <input
                              type="text"
                              value={field.key}
                              onChange={(e) => {
                                if (request.body.type !== "multipart") return;
                                const fields = request.body.fields.map((f) =>
                                  f.id === field.id
                                    ? { ...f, key: e.target.value }
                                    : f,
                                );
                                onChange({
                                  ...request,
                                  body: { type: "multipart", fields },
                                });
                              }}
                              placeholder="字段名"
                              className="w-full px-2 py-1 rounded bg-transparent font-mono outline-none"
                            />
                          </td>
                          <td className="py-1 px-1.5">
                            <select
                              value={field.fieldType}
                              onChange={(e) => {
                                if (request.body.type !== "multipart") return;
                                const fields = request.body.fields.map((f) =>
                                  f.id === field.id
                                    ? {
                                        ...f,
                                        fieldType: e.target.value as
                                          | "text"
                                          | "file",
                                        value: "",
                                      }
                                    : f,
                                );
                                onChange({
                                  ...request,
                                  body: { type: "multipart", fields },
                                });
                              }}
                              className="px-1.5 py-1 rounded bg-slate-100 dark:bg-slate-800 outline-none"
                            >
                              <option value="text">Text</option>
                              <option value="file">File</option>
                            </select>
                          </td>
                          <td className="py-1 px-1.5">
                            {field.fieldType === "file" ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() =>
                                    handlePickMultipartFile(field.id)
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
                                >
                                  <FileUp className="w-3 h-3" />
                                  选文件
                                </button>
                                <span className="truncate font-mono text-slate-500">
                                  {field.value || "未选择"}
                                </span>
                              </div>
                            ) : (
                              <input
                                type="text"
                                value={field.value}
                                onChange={(e) => {
                                  if (request.body.type !== "multipart") return;
                                  const fields = request.body.fields.map((f) =>
                                    f.id === field.id
                                      ? { ...f, value: e.target.value }
                                      : f,
                                  );
                                  onChange({
                                    ...request,
                                    body: { type: "multipart", fields },
                                  });
                                }}
                                placeholder="字段值"
                                className="w-full px-2 py-1 rounded bg-transparent font-mono outline-none"
                              />
                            )}
                          </td>
                          <td className="py-1 px-1.5 text-center">
                            <button
                              onClick={() => {
                                if (request.body.type !== "multipart") return;
                                onChange({
                                  ...request,
                                  body: {
                                    type: "multipart",
                                    fields: request.body.fields.filter(
                                      (f) => f.id !== field.id,
                                    ),
                                  },
                                });
                              }}
                              className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  onClick={() => {
                    if (request.body.type !== "multipart") return;
                    onChange({
                      ...request,
                      body: {
                        type: "multipart",
                        fields: [
                          ...request.body.fields,
                          {
                            id: uid("mp"),
                            key: "",
                            value: "",
                            fieldType: "text",
                            enabled: true,
                          },
                        ],
                      },
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加表单字段
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
