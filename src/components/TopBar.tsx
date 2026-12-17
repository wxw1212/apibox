import { useState } from "react";
import {
  Columns2,
  Rows2,
  Sun,
  Moon,
  Terminal,
  FileJson,
  SlidersHorizontal,
  Layers,
  Zap,
} from "lucide-react";
import type { AppSettings, Environment } from "../types/pingbox";

interface TopBarProps {
  environments: Environment[];
  activeEnvId: string | null;
  onSelectEnv: (id: string | null) => void;
  onOpenEnvModal: () => void;
  onOpenCurlModal: () => void;
  onOpenImportExportModal: () => void;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export function TopBar({
  environments,
  activeEnvId,
  onSelectEnv,
  onOpenEnvModal,
  onOpenCurlModal,
  onOpenImportExportModal,
  settings,
  onUpdateSettings,
}: TopBarProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <header className="h-12 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 flex items-center justify-between gap-3 select-none">
      {/* Left: Brand + Quick Import */}
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2 pr-1">
          <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-600 flex items-center justify-center text-white shadow-xs">
            <Zap className="w-4 h-4 fill-current" />
          </div>
          <span className="font-semibold text-sm tracking-tight text-slate-900 dark:text-white">
            PingBox
          </span>
        </div>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />

        <button
          onClick={onOpenCurlModal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <Terminal className="w-3.5 h-3.5" />
          导入 cURL
        </button>

        <button
          onClick={onOpenImportExportModal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <FileJson className="w-3.5 h-3.5" />
          导入 / 导出
        </button>
      </div>

      {/* Right: Environment, Split Toggle, Settings, Theme */}
      <div className="flex items-center gap-2 relative">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 rounded-md p-0.5 border border-slate-200/70 dark:border-slate-700/70">
          <select
            value={activeEnvId ?? ""}
            onChange={(e) => onSelectEnv(e.target.value || null)}
            className="bg-transparent text-xs font-medium text-slate-700 dark:text-slate-200 px-2 py-1 outline-none cursor-pointer"
          >
            <option value="" className="bg-white dark:bg-slate-900">
              无环境
            </option>
            {environments.map((env) => (
              <option
                key={env.id}
                value={env.id}
                className="bg-white dark:bg-slate-900"
              >
                {env.name}
              </option>
            ))}
          </select>
          <button
            onClick={onOpenEnvModal}
            title="管理环境变量"
            className="p-1 rounded hover:bg-white dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Split layout toggle */}
        <button
          onClick={() =>
            onUpdateSettings({
              splitDirection:
                settings.splitDirection === "vertical"
                  ? "horizontal"
                  : "vertical",
            })
          }
          title={
            settings.splitDirection === "vertical"
              ? "当前：上下分栏（点击切换为左右分栏）"
              : "当前：左右分栏（点击切换为上下分栏）"
          }
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
        >
          {settings.splitDirection === "vertical" ? (
            <>
              <Rows2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">上下</span>
            </>
          ) : (
            <>
              <Columns2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">左右</span>
            </>
          )}
        </button>

        {/* Settings popover */}
        <button
          onClick={() => setSettingsOpen((o) => !o)}
          title="请求设置"
          className={`p-1.5 rounded-md transition cursor-pointer ${
            settingsOpen
              ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
              : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>

        {settingsOpen && (
          <div className="absolute right-0 top-10 z-40 w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-3.5 space-y-3 text-xs">
            <div className="font-semibold text-slate-800 dark:text-slate-100">
              请求设置
            </div>
            <div>
              <label className="block text-slate-500 dark:text-slate-400 mb-1">
                超时时间 (ms)
              </label>
              <input
                type="number"
                min={500}
                step={1000}
                value={settings.timeoutMs}
                onChange={(e) =>
                  onUpdateSettings({
                    timeoutMs: Math.max(500, Number(e.target.value) || 30000),
                  })
                }
                className="w-full px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 outline-none"
              />
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={settings.ignoreSsl}
                onChange={(e) =>
                  onUpdateSettings({ ignoreSsl: e.target.checked })
                }
                className="accent-indigo-600"
              />
              <span>忽略 SSL 自签名证书校验</span>
            </label>
          </div>
        )}

        {/* Theme toggle */}
        <button
          onClick={() =>
            onUpdateSettings({
              theme: settings.theme === "dark" ? "light" : "dark",
            })
          }
          title={settings.theme === "dark" ? "切换浅色模式" : "切换深色模式"}
          className="p-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
        >
          {settings.theme === "dark" ? (
            <Sun className="w-3.5 h-3.5" />
          ) : (
            <Moon className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </header>
  );
}
