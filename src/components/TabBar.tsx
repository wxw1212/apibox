import { Plus, X } from "lucide-react";
import type { RequestTab } from "../types/pingbox";
import { methodBadgeColor } from "../utils/defaultData";
import { MOD_KEY } from "../utils/platform";

interface TabBarProps {
  tabs: RequestTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
}

export function TabBar({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
}: TabBarProps) {
  return (
    <div className="h-9 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 flex items-center px-1.5 gap-1 overflow-x-auto select-none">
      {tabs.map((tab) => {
        const active = tab.tabId === activeTabId;
        return (
          <div
            key={tab.tabId}
            onClick={() => onSelectTab(tab.tabId)}
            className={`group flex items-center gap-2 px-2.5 h-7 rounded-md text-xs cursor-pointer max-w-[200px] shrink-0 transition ${
              active
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/50"
            }`}
          >
            <span
              className={`text-[10px] font-bold shrink-0 ${methodBadgeColor(tab.request.method)}`}
            >
              {tab.request.method}
            </span>
            <span className="truncate">{tab.request.name || "未命名接口"}</span>
            {tab.dirty && (
              <span
                title="未保存"
                className="h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0"
              />
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(tab.tabId);
              }}
              className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 opacity-60 group-hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}

      <button
        onClick={onNewTab}
        title={`新建标签页 (${MOD_KEY}+T)`}
        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
