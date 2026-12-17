import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Copy,
  FolderPlus,
  History,
  Folder,
  Plus,
  Trash2,
  Pencil,
} from "lucide-react";
import type {
  ApiRequest,
  CollectionFolder,
  HistoryItem,
} from "../types/pingbox";
import { methodBadgeColor } from "../utils/defaultData";

interface SidebarProps {
  collections: CollectionFolder[];
  history: HistoryItem[];
  activeSavedId: string | null;
  onOpenSavedRequest: (collectionId: string, req: ApiRequest) => void;
  onOpenHistoryItem: (item: HistoryItem) => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (id: string, name: string) => void;
  onDeleteFolder: (id: string) => void;
  onCreateRequestInFolder: (collectionId: string) => void;
  onDuplicateRequest: (collectionId: string, req: ApiRequest) => void;
  onDeleteRequest: (collectionId: string, reqId: string) => void;
  onClearHistory: () => void;
}

export function Sidebar({
  collections,
  history,
  activeSavedId,
  onOpenSavedRequest,
  onOpenHistoryItem,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateRequestInFolder,
  onDuplicateRequest,
  onDeleteRequest,
  onClearHistory,
}: SidebarProps) {
  const [section, setSection] = useState<"collections" | "history">(
    "collections",
  );
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(collections.map((c) => c.id)),
  );
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [search, setSearch] = useState("");

  const toggleFolder = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAddFolder = () => {
    const name = `新集合 ${collections.length + 1}`;
    onCreateFolder(name);
  };

  const q = search.trim().toLowerCase();

  return (
    <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col select-none">
      {/* Section Switch */}
      <div className="p-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1">
        <button
          onClick={() => setSection("collections")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
            section === "collections"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <Folder className="w-3.5 h-3.5" />
          集合
        </button>
        <button
          onClick={() => setSection("history")}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition cursor-pointer ${
            section === "history"
              ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
              : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
          }`}
        >
          <History className="w-3.5 h-3.5" />
          历史 ({history.length})
        </button>
      </div>

      {/* Filter & Actions */}
      <div className="p-2 flex items-center gap-1.5 border-b border-slate-200/70 dark:border-slate-800/70">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="过滤接口..."
          className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-indigo-500"
        />
        {section === "collections" ? (
          <button
            onClick={handleAddFolder}
            title="新建集合"
            className="p-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
        ) : (
          history.length > 0 && (
            <button
              onClick={onClearHistory}
              title="清空历史"
              className="p-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:text-rose-500 text-slate-500 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
        {section === "collections" ? (
          collections.length === 0 ? (
            <div className="text-center text-xs text-slate-400 py-8">
              暂无集合，点击右上角图标新建
            </div>
          ) : (
            collections.map((col) => {
              const isOpen = expanded.has(col.id) || q.length > 0;
              const filteredReqs = q
                ? col.requests.filter(
                    (r) =>
                      r.name.toLowerCase().includes(q) ||
                      r.url.toLowerCase().includes(q),
                  )
                : col.requests;

              if (q && filteredReqs.length === 0 && !col.name.toLowerCase().includes(q)) {
                return null;
              }

              return (
                <div key={col.id} className="space-y-0.5">
                  <div className="group flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800/70">
                    <button
                      onClick={() => toggleFolder(col.id)}
                      className="flex items-center gap-1.5 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      {editingFolderId === col.id ? (
                        <input
                          autoFocus
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          onBlur={() => {
                            if (editingName.trim()) {
                              onRenameFolder(col.id, editingName.trim());
                            }
                            setEditingFolderId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              if (editingName.trim()) {
                                onRenameFolder(col.id, editingName.trim());
                              }
                              setEditingFolderId(null);
                            }
                          }}
                          className="w-full px-1 py-0.5 text-xs rounded bg-white dark:bg-slate-900 border border-indigo-500 outline-none"
                        />
                      ) : (
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {col.name}
                        </span>
                      )}
                    </button>

                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                      <button
                        onClick={() => {
                          setExpanded((p) => new Set(p).add(col.id));
                          onCreateRequestInFolder(col.id);
                        }}
                        title="新建接口"
                        className="p-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => {
                          setEditingFolderId(col.id);
                          setEditingName(col.name);
                        }}
                        title="重命名集合"
                        className="p-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onDeleteFolder(col.id)}
                        title="删除集合"
                        className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="pl-4 space-y-0.5">
                      {filteredReqs.map((req) => {
                        const active = activeSavedId === req.id;
                        return (
                          <div
                            key={req.id}
                            onClick={() => onOpenSavedRequest(col.id, req)}
                            className={`group flex items-center justify-between px-2 py-1.5 rounded-md cursor-pointer transition ${
                              active
                                ? "bg-indigo-500/12 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200"
                                : "hover:bg-slate-200/60 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <span
                                className={`text-[10px] font-bold w-9 shrink-0 ${methodBadgeColor(req.method)}`}
                              >
                                {req.method}
                              </span>
                              <span className="text-xs truncate">{req.name}</span>
                            </div>

                            <div
                              className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                onClick={() => onDuplicateRequest(col.id, req)}
                                title="复制"
                                className="p-1 rounded hover:bg-slate-300/60 dark:hover:bg-slate-700 text-slate-500 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => onDeleteRequest(col.id, req.id)}
                                title="删除"
                                className="p-1 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )
        ) : history.length === 0 ? (
          <div className="text-center text-xs text-slate-400 py-8">
            发送请求后将自动记录历史
          </div>
        ) : (
          history
            .filter(
              (h) =>
                !q ||
                h.request.url.toLowerCase().includes(q) ||
                h.request.method.toLowerCase().includes(q),
            )
            .map((h) => (
              <div
                key={h.id}
                onClick={() => onOpenHistoryItem(h)}
                className="px-2.5 py-2 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800/70 cursor-pointer transition"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className={`font-bold ${methodBadgeColor(h.request.method)}`}>
                    {h.request.method}
                  </span>
                  {h.status !== undefined && (
                    <span
                      className={`font-mono ${
                        h.status < 300
                          ? "text-emerald-600 dark:text-emerald-400"
                          : h.status < 400
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {h.status} · {h.durationMs ?? 0}ms
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 truncate mt-0.5 font-mono">
                  {h.request.url || "(空 URL)"}
                </div>
              </div>
            ))
        )}
      </div>
    </aside>
  );
}
