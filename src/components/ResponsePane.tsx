import { useMemo, useState } from "react";
import { AlertCircle, Check, Copy, Loader2, Search, Zap } from "lucide-react";
import type { HttpResponsePayload } from "../types/pingbox";
import { formatBytes } from "../utils/defaultData";
import { MOD_KEY } from "../utils/platform";

interface ResponsePaneProps {
  loading: boolean;
  response: HttpResponsePayload | null;
  error: string | null;
}

type RespTab = "pretty" | "raw" | "headers";

export function ResponsePane({ loading, response, error }: ResponsePaneProps) {
  const [tab, setTab] = useState<RespTab>("pretty");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);

  const formattedBody = useMemo(() => {
    if (!response) return "";
    const trimmed = response.body.trim();
    if (!trimmed) return "";
    try {
      const parsed = JSON.parse(trimmed);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return response.body;
    }
  }, [response]);

  const filteredLines = useMemo(() => {
    const text = tab === "pretty" ? formattedBody : response?.body ?? "";
    const q = search.trim().toLowerCase();
    if (!q) return text;
    return text
      .split("\n")
      .filter((line) => line.toLowerCase().includes(q))
      .join("\n");
  }, [tab, formattedBody, response, search]);

  const handleCopy = async () => {
    if (!response) return;
    await navigator.clipboard.writeText(
      tab === "pretty" ? formattedBody : response.body,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-50/50 dark:bg-slate-950 text-slate-500 gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
        <span className="text-xs">正在发送请求...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-50/50 dark:bg-slate-950 p-6 text-center">
        <div className="h-10 w-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center mb-3">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div className="text-sm font-semibold text-slate-900 dark:text-white">
          请求未能完成
        </div>
        <div className="mt-1 text-xs text-rose-600 dark:text-rose-400 max-w-md break-all font-mono">
          {error}
        </div>
      </div>
    );
  }

  if (!response) {
    return (
      <div className="h-full flex flex-col items-center justify-center bg-slate-50/40 dark:bg-slate-950 text-slate-400 p-6 text-center select-none">
        <Zap className="w-7 h-7 mb-2 opacity-40" />
        <div className="text-xs">
          点击「发送」或按{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
            {MOD_KEY}+Enter
          </kbd>{" "}
          发起请求
        </div>
      </div>
    );
  }

  const statusColor =
    response.status < 300
      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
      : response.status < 400
        ? "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30"
        : "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30";

  return (
    <div className="h-full flex flex-col min-h-0 bg-white dark:bg-slate-950">
      {/* Status & Tabs Bar */}
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          {(
            [
              ["pretty", "Pretty"],
              ["raw", "Raw"],
              ["headers", `Headers (${response.headers.length})`],
            ] as [RespTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`text-xs font-medium px-2 py-1 rounded-md transition cursor-pointer ${
                tab === id
                  ? "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <span
            className={`px-2 py-0.5 rounded-full font-semibold border tabular-nums ${statusColor}`}
          >
            {response.status} {response.statusText}
          </span>
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            {response.durationMs} ms
          </span>
          <span className="text-slate-500 dark:text-slate-400 tabular-nums">
            {formatBytes(response.sizeBytes)}
          </span>

          {tab !== "headers" && (
            <>
              <div className="relative w-36">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="过滤行..."
                  className="w-full pl-6 pr-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-[11px] outline-none"
                />
              </div>

              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-500" />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    复制
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Response Content */}
      <div className="flex-1 overflow-auto p-3">
        {tab === "headers" ? (
          <table className="w-full text-xs border-collapse">
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {response.headers.map((h) => (
                <tr key={h.id}>
                  <td className="py-1.5 pr-4 font-mono font-semibold text-slate-700 dark:text-slate-300 w-56 align-top">
                    {h.key}
                  </td>
                  <td className="py-1.5 font-mono text-slate-600 dark:text-slate-400 break-all">
                    {h.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <pre className="text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words select-text">
            {filteredLines || "(空响应体)"}
          </pre>
        )}
      </div>
    </div>
  );
}
