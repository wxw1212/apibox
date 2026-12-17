import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Check, Copy, Plus, Trash2, X } from "lucide-react";
import type { ApiRequest, Environment, ParsedCurl } from "../types/pingbox";
import { generateCodeSnippet, type SnippetLang } from "../utils/codeGen";
import { parseQueryFromUrl, uid } from "../utils/urlParams";
import { KeyValueEditor } from "./KeyValueEditor";

/* ---------------- Environment Manager Modal ---------------- */
export function EnvModal({
  open,
  environments,
  onClose,
  onSave,
}: {
  open: boolean;
  environments: Environment[];
  onClose: () => void;
  onSave: (envs: Environment[]) => void;
}) {
  const [draft, setDraft] = useState<Environment[]>(environments);
  const [selectedId, setSelectedId] = useState<string>(
    environments[0]?.id ?? "",
  );

  if (!open) return null;

  const current = draft.find((e) => e.id === selectedId) ?? draft[0];

  const handleAddEnv = () => {
    const newEnv: Environment = {
      id: uid("env"),
      name: `环境 ${draft.length + 1}`,
      variables: [],
    };
    setDraft([...draft, newEnv]);
    setSelectedId(newEnv.id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold">环境变量管理</h2>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          <div className="w-48 border-r border-slate-200 dark:border-slate-800 p-2 space-y-1 overflow-y-auto">
            {draft.map((env) => (
              <div
                key={env.id}
                onClick={() => setSelectedId(env.id)}
                className={`group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${
                  current?.id === env.id
                    ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-medium"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <span className="truncate">{env.name}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const next = draft.filter((x) => x.id !== env.id);
                    setDraft(next);
                    if (selectedId === env.id) setSelectedId(next[0]?.id ?? "");
                  }}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            <button
              onClick={handleAddEnv}
              className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-md text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              新建环境
            </button>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {current ? (
              <>
                <input
                  type="text"
                  value={current.name}
                  onChange={(e) =>
                    setDraft(
                      draft.map((env) =>
                        env.id === current.id
                          ? { ...env, name: e.target.value }
                          : env,
                      ),
                    )
                  }
                  className="px-3 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-semibold outline-none w-64"
                />
                <KeyValueEditor
                  items={current.variables}
                  onChange={(variables) =>
                    setDraft(
                      draft.map((env) =>
                        env.id === current.id ? { ...env, variables } : env,
                      ),
                    )
                  }
                  keyPlaceholder="变量名 (如 baseUrl)"
                  valuePlaceholder="变量值"
                />
              </>
            ) : (
              <div className="text-xs text-slate-400 py-10 text-center">
                请先新建一个环境
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 cursor-pointer"
          >
            取消
          </button>
          <button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white cursor-pointer"
          >
            保存环境
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Import cURL Modal ---------------- */
export function CurlImportModal({
  open,
  onClose,
  onFillCurrent,
  onImportNewTab,
}: {
  open: boolean;
  onClose: () => void;
  onFillCurrent: (command: string) => Promise<void>;
  onImportNewTab: (command: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ParsedCurl | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const trimmed = text.trim();
    if (!trimmed) {
      setPreview(null);
      setError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const parsed = await invoke<ParsedCurl>("parse_curl", {
          command: trimmed,
        });
        setPreview(parsed);
        setError(null);
      } catch (e) {
        setPreview(null);
        setError(String(e));
      }
    }, 200);

    return () => window.clearTimeout(timer);
  }, [text, open]);

  if (!open) return null;

  const handleAction = async (fn: (cmd: string) => Promise<void>) => {
    setError(null);
    try {
      await fn(text);
      setText("");
      setPreview(null);
      onClose();
    } catch (e) {
      setError(String(e));
    }
  };

  const queryCount = preview ? parseQueryFromUrl(preview.url).length : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">导入 cURL 自动识别回填</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              支持 Bash / Windows CMD 复制的 cURL；也可直接粘贴到地址栏自动回填
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder={`curl -X POST 'https://api.example.com/login' -H 'Content-Type: application/json' -d '{"user":"demo"}'`}
            className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs outline-none focus:border-indigo-500"
          />

          {preview && (
            <div className="p-2.5 rounded-lg bg-emerald-500/8 border border-emerald-500/25 text-xs space-y-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold text-[10px] shrink-0">
                  {preview.method}
                </span>
                <span className="font-mono text-slate-800 dark:text-slate-100 truncate">
                  {preview.url}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-3">
                <span>Query 参数: {queryCount}</span>
                <span>Headers: {preview.headers.length}</span>
                <span>Auth: {preview.auth.type}</span>
                <span>Body: {preview.body.type}</span>
              </div>
            </div>
          )}

          {error && <div className="text-xs text-rose-500">{error}</div>}

          <div className="flex justify-end gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              取消
            </button>
            <button
              onClick={() => handleAction(onImportNewTab)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              新建标签页导入
            </button>
            <button
              onClick={() => handleAction(onFillCurrent)}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              回填到当前标签页
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Code Snippet Modal ---------------- */
export function CodeSnippetModal({
  open,
  request,
  envVars,
  onClose,
}: {
  open: boolean;
  request: ApiRequest;
  envVars: Record<string, string>;
  onClose: () => void;
}) {
  const [lang, setLang] = useState<SnippetLang>("curl");
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const code = generateCodeSnippet(request, envVars, lang);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold">生成请求代码片段</h2>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs">
              {(
                [
                  ["curl", "cURL"],
                  ["fetch", "JavaScript fetch"],
                  ["python", "Python requests"],
                ] as [SnippetLang, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setLang(id)}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    lang === id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              onClick={async () => {
                await navigator.clipboard.writeText(code);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  已复制
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  复制代码
                </>
              )}
            </button>
          </div>

          <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono overflow-auto max-h-80 select-text">
            {code}
          </pre>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Import / Export JSON Modal ---------------- */
export function ImportExportModal({
  open,
  exportJson,
  onClose,
  onImportJson,
}: {
  open: boolean;
  exportJson: string;
  onClose: () => void;
  onImportJson: (raw: string) => void;
}) {
  const [tab, setTab] = useState<"import" | "export">("import");
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <button
              onClick={() => setTab("import")}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                tab === "import"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500"
              }`}
            >
              导入集合 (PingBox / Postman v2.1)
            </button>
            <button
              onClick={() => setTab("export")}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                tab === "export"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-500"
              }`}
            >
              导出 JSON
            </button>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {tab === "import" ? (
            <>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={8}
                placeholder="粘贴 PingBox 导出的 JSON 或 Postman Collection v2.1 JSON..."
                className="w-full p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs outline-none focus:border-indigo-500"
              />
              {error && <div className="text-xs text-rose-500">{error}</div>}
              <div className="flex justify-end gap-2">
                <button
                  onClick={onClose}
                  className="px-3.5 py-1.5 rounded-lg text-xs bg-slate-100 dark:bg-slate-800 cursor-pointer"
                >
                  取消
                </button>
                <button
                  onClick={() => {
                    setError(null);
                    try {
                      onImportJson(input);
                      setInput("");
                      onClose();
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white cursor-pointer"
                >
                  确认导入
                </button>
              </div>
            </>
          ) : (
            <>
              <pre className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono overflow-auto max-h-72 select-text">
                {exportJson}
              </pre>
              <div className="flex justify-end gap-2">
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(exportJson);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      已复制 JSON
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      复制全部 JSON
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
