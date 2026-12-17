import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

import {
  CodeSnippetModal,
  CurlImportModal,
  EnvModal,
  ImportExportModal,
} from "./components/Modals";
import { RequestPane } from "./components/RequestPane";
import { ResponsePane } from "./components/ResponsePane";
import { Sidebar } from "./components/Sidebar";
import { TabBar } from "./components/TabBar";
import { TopBar } from "./components/TopBar";
import type {
  ApiRequest,
  AppSettings,
  HttpMethod,
  HttpResponsePayload,
  ParsedCurl,
  RequestTab,
  WorkspaceData,
} from "./types/pingbox";
import {
  createBlankRequest,
  createDefaultWorkspace,
  createTabFromRequest,
} from "./utils/defaultData";
import {
  exportCollectionsJson,
  importCollectionsFromJson,
  isWorkspaceData,
} from "./utils/postmanImport";
import { parseQueryFromUrl, uid } from "./utils/urlParams";

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceData>(() =>
    createDefaultWorkspace(),
  );
  const [loaded, setLoaded] = useState(false);

  const [tabs, setTabs] = useState<RequestTab[]>(() => {
    const def = createDefaultWorkspace();
    const first = def.collections[0]?.requests[0] ?? createBlankRequest();
    return [createTabFromRequest(first, def.collections[0]?.id ?? null, first.id)];
  });
  const [activeTabId, setActiveTabId] = useState<string>(
    () => tabs[0]?.tabId ?? "",
  );

  const [envModalOpen, setEnvModalOpen] = useState(false);
  const [curlModalOpen, setCurlModalOpen] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [curlNotice, setCurlNotice] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Load persisted workspace on startup
  useEffect(() => {
    (async () => {
      try {
        const raw = await invoke<string | null>("load_workspace");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isWorkspaceData(parsed)) {
            setWorkspace(parsed);
            const firstCol = parsed.collections[0];
            const firstReq = firstCol?.requests[0];
            if (firstCol && firstReq) {
              const t = createTabFromRequest(firstReq, firstCol.id, firstReq.id);
              setTabs([t]);
              setActiveTabId(t.tabId);
            }
          }
        }
      } catch {
        // Fallback to default workspace if running outside Tauri or fresh install
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Apply theme class
  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      workspace.settings.theme === "dark",
    );
  }, [workspace.settings.theme]);

  // Debounced persistence
  useEffect(() => {
    if (!loaded) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      invoke("save_workspace", { data: JSON.stringify(workspace) }).catch(
        () => {},
      );
    }, 350);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [workspace, loaded]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.tabId === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  );

  const activeEnvVars = useMemo(() => {
    const env = workspace.environments.find(
      (e) => e.id === workspace.activeEnvId,
    );
    const map: Record<string, string> = {};
    if (env) {
      for (const v of env.variables) {
        if (v.enabled && v.key.trim()) {
          map[v.key.trim()] = v.value;
        }
      }
    }
    return map;
  }, [workspace.environments, workspace.activeEnvId]);

  const updateTab = useCallback(
    (tabId: string, updater: (prev: RequestTab) => RequestTab) => {
      setTabs((prev) => prev.map((t) => (t.tabId === tabId ? updater(t) : t)));
    },
    [],
  );

  const handleSaveActiveTab = useCallback(() => {
    if (!activeTab) return;
    const reqToSave = structuredClone(activeTab.request);

    setWorkspace((prev) => {
      // Update existing saved request
      if (activeTab.collectionId && activeTab.savedRequestId) {
        return {
          ...prev,
          collections: prev.collections.map((col) =>
            col.id === activeTab.collectionId
              ? {
                  ...col,
                  requests: col.requests.map((r) =>
                    r.id === activeTab.savedRequestId ? reqToSave : r,
                  ),
                }
              : col,
          ),
        };
      }

      // Otherwise save into first collection (or create one)
      const targetCol = prev.collections[0];
      if (targetCol) {
        const nextCols = prev.collections.map((col, idx) =>
          idx === 0
            ? { ...col, requests: [...col.requests, reqToSave] }
            : col,
        );
        updateTab(activeTab.tabId, (t) => ({
          ...t,
          collectionId: targetCol.id,
          savedRequestId: reqToSave.id,
          dirty: false,
        }));
        return { ...prev, collections: nextCols };
      }

      const newColId = uid("col");
      updateTab(activeTab.tabId, (t) => ({
        ...t,
        collectionId: newColId,
        savedRequestId: reqToSave.id,
        dirty: false,
      }));
      return {
        ...prev,
        collections: [{ id: newColId, name: "默认集合", requests: [reqToSave] }],
      };
    });

    updateTab(activeTab.tabId, (t) => ({ ...t, dirty: false }));
  }, [activeTab, updateTab]);

  const handleSendActiveTab = useCallback(async () => {
    if (!activeTab || activeTab.loading) return;
    const tabId = activeTab.tabId;
    const req = activeTab.request;

    updateTab(tabId, (t) => ({ ...t, loading: true, error: null }));

    try {
      const response = await invoke<HttpResponsePayload>("send_request", {
        payload: {
          requestId: tabId,
          method: req.method,
          url: req.url,
          params: req.params,
          headers: req.headers,
          auth: req.auth,
          body: req.body,
          timeoutMs: workspace.settings.timeoutMs,
          ignoreSsl: workspace.settings.ignoreSsl,
          envVars: activeEnvVars,
        },
      });

      updateTab(tabId, (t) => ({
        ...t,
        loading: false,
        response,
        error: null,
      }));

      setWorkspace((prev) => ({
        ...prev,
        history: [
          {
            id: uid("hist"),
            timestamp: Date.now(),
            request: structuredClone(req),
            status: response.status,
            durationMs: response.durationMs,
          },
          ...prev.history,
        ].slice(0, 50),
      }));
    } catch (err) {
      updateTab(tabId, (t) => ({
        ...t,
        loading: false,
        error: String(err),
      }));
    }
  }, [activeTab, activeEnvVars, updateTab, workspace.settings]);

  const handleCancelActiveTab = useCallback(async () => {
    if (!activeTab) return;
    await invoke("cancel_request", { requestId: activeTab.tabId }).catch(
      () => {},
    );
  }, [activeTab]);

  const handleNewTab = useCallback(() => {
    const t = createTabFromRequest(createBlankRequest());
    setTabs((prev) => [...prev, t]);
    setActiveTabId(t.tabId);
  }, []);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length <= 1) {
          const blank = createTabFromRequest(createBlankRequest());
          setActiveTabId(blank.tabId);
          return [blank];
        }
        const idx = prev.findIndex((t) => t.tabId === tabId);
        const next = prev.filter((t) => t.tabId !== tabId);
        if (tabId === activeTabId) {
          const fallback = next[Math.min(idx, next.length - 1)];
          setActiveTabId(fallback.tabId);
        }
        return next;
      });
    },
    [activeTabId],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "Enter") {
        e.preventDefault();
        handleSendActiveTab();
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveActiveTab();
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        handleNewTab();
      } else if (e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (activeTab) handleCloseTab(activeTab.tabId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTab,
    handleCloseTab,
    handleNewTab,
    handleSaveActiveTab,
    handleSendActiveTab,
  ]);

  const buildRequestFromParsedCurl = (
    parsed: ParsedCurl,
    existing?: ApiRequest,
  ): ApiRequest => {
    const isDefaultName =
      !existing?.name ||
      existing.name === "未命名接口" ||
      existing.name === "新接口";

    return {
      id: existing?.id ?? uid("req"),
      name: isDefaultName ? parsed.suggestedName : existing.name,
      method: (parsed.method as HttpMethod) || "GET",
      url: parsed.url,
      params: parseQueryFromUrl(parsed.url),
      headers: parsed.headers,
      auth: parsed.auth,
      body: parsed.body,
    };
  };

  const showCurlNotice = (parsed: ParsedCurl) => {
    const paramsCount = parseQueryFromUrl(parsed.url).length;
    const parts = [
      parsed.method,
      paramsCount > 0 ? `${paramsCount} 个参数` : null,
      parsed.headers.length > 0 ? `${parsed.headers.length} 个 Header` : null,
      parsed.auth.type !== "none" ? `Auth(${parsed.auth.type})` : null,
      parsed.body.type !== "none" ? `Body(${parsed.body.type})` : null,
    ].filter(Boolean);
    setCurlNotice(`已自动识别 cURL 并回填：${parts.join(" · ")}`);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setCurlNotice(null), 4500);
  };

  const handleFillCurlIntoCurrentTab = async (command: string) => {
    const parsed = await invoke<ParsedCurl>("parse_curl", { command });
    if (!activeTab) return;
    const filled = buildRequestFromParsedCurl(parsed, activeTab.request);
    updateTab(activeTab.tabId, (t) => ({
      ...t,
      request: filled,
      dirty: true,
      error: null,
    }));
    showCurlNotice(parsed);
  };

  const handleImportCurlNewTab = async (command: string) => {
    const parsed = await invoke<ParsedCurl>("parse_curl", { command });
    const req = buildRequestFromParsedCurl(parsed);
    const t = createTabFromRequest(req);
    setTabs((prev) => [...prev, t]);
    setActiveTabId(t.tabId);
    showCurlNotice(parsed);
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setWorkspace((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-hidden">
      <TopBar
        environments={workspace.environments}
        activeEnvId={workspace.activeEnvId}
        onSelectEnv={(activeEnvId) =>
          setWorkspace((prev) => ({ ...prev, activeEnvId }))
        }
        onOpenEnvModal={() => setEnvModalOpen(true)}
        onOpenCurlModal={() => setCurlModalOpen(true)}
        onOpenImportExportModal={() => setImportExportOpen(true)}
        settings={workspace.settings}
        onUpdateSettings={handleUpdateSettings}
      />

      <div className="flex-1 flex min-h-0">
        <Sidebar
          collections={workspace.collections}
          history={workspace.history}
          activeSavedId={activeTab?.savedRequestId ?? null}
          onOpenSavedRequest={(colId, req) => {
            const existing = tabs.find((t) => t.savedRequestId === req.id);
            if (existing) {
              setActiveTabId(existing.tabId);
              return;
            }
            const t = createTabFromRequest(req, colId, req.id);
            setTabs((prev) => [...prev, t]);
            setActiveTabId(t.tabId);
          }}
          onOpenHistoryItem={(item) => {
            const t = createTabFromRequest(item.request);
            setTabs((prev) => [...prev, t]);
            setActiveTabId(t.tabId);
          }}
          onCreateFolder={(name) =>
            setWorkspace((prev) => ({
              ...prev,
              collections: [
                ...prev.collections,
                { id: uid("col"), name, requests: [] },
              ],
            }))
          }
          onRenameFolder={(id, name) =>
            setWorkspace((prev) => ({
              ...prev,
              collections: prev.collections.map((c) =>
                c.id === id ? { ...c, name } : c,
              ),
            }))
          }
          onDeleteFolder={(id) =>
            setWorkspace((prev) => ({
              ...prev,
              collections: prev.collections.filter((c) => c.id !== id),
            }))
          }
          onCreateRequestInFolder={(colId) => {
            const req = createBlankRequest("新接口");
            setWorkspace((prev) => ({
              ...prev,
              collections: prev.collections.map((c) =>
                c.id === colId ? { ...c, requests: [...c.requests, req] } : c,
              ),
            }));
            const t = createTabFromRequest(req, colId, req.id);
            setTabs((prev) => [...prev, t]);
            setActiveTabId(t.tabId);
          }}
          onDuplicateRequest={(colId, req) => {
            const copy: ApiRequest = {
              ...structuredClone(req),
              id: uid("req"),
              name: `${req.name} (副本)`,
            };
            setWorkspace((prev) => ({
              ...prev,
              collections: prev.collections.map((c) =>
                c.id === colId ? { ...c, requests: [...c.requests, copy] } : c,
              ),
            }));
          }}
          onDeleteRequest={(colId, reqId) =>
            setWorkspace((prev) => ({
              ...prev,
              collections: prev.collections.map((c) =>
                c.id === colId
                  ? { ...c, requests: c.requests.filter((r) => r.id !== reqId) }
                  : c,
              ),
            }))
          }
          onClearHistory={() =>
            setWorkspace((prev) => ({ ...prev, history: [] }))
          }
        />

        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          <TabBar
            tabs={tabs}
            activeTabId={activeTab?.tabId ?? ""}
            onSelectTab={setActiveTabId}
            onCloseTab={handleCloseTab}
            onNewTab={handleNewTab}
          />

          {activeTab && (
            <div
              className={`flex-1 min-h-0 flex ${
                workspace.settings.splitDirection === "vertical"
                  ? "flex-col"
                  : "flex-row"
              }`}
            >
              <div
                className={`min-w-0 min-h-0 ${
                  workspace.settings.splitDirection === "vertical"
                    ? "h-1/2 border-b border-slate-200 dark:border-slate-800"
                    : "w-1/2 border-r border-slate-200 dark:border-slate-800"
                }`}
              >
                <RequestPane
                  request={activeTab.request}
                  loading={activeTab.loading}
                  dirty={activeTab.dirty}
                  curlNotice={curlNotice}
                  onDismissCurlNotice={() => setCurlNotice(null)}
                  onPasteCurl={handleFillCurlIntoCurrentTab}
                  onChange={(nextReq) =>
                    updateTab(activeTab.tabId, (t) => ({
                      ...t,
                      request: nextReq,
                      dirty: true,
                    }))
                  }
                  onSend={handleSendActiveTab}
                  onCancel={handleCancelActiveTab}
                  onSave={handleSaveActiveTab}
                  onOpenCodeModal={() => setCodeModalOpen(true)}
                />
              </div>

              <div
                className={`min-w-0 min-h-0 ${
                  workspace.settings.splitDirection === "vertical"
                    ? "h-1/2"
                    : "w-1/2"
                }`}
              >
                <ResponsePane
                  loading={activeTab.loading}
                  response={activeTab.response}
                  error={activeTab.error}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      <EnvModal
        open={envModalOpen}
        environments={workspace.environments}
        onClose={() => setEnvModalOpen(false)}
        onSave={(environments) =>
          setWorkspace((prev) => ({
            ...prev,
            environments,
            activeEnvId: environments.some((e) => e.id === prev.activeEnvId)
              ? prev.activeEnvId
              : (environments[0]?.id ?? null),
          }))
        }
      />

      <CurlImportModal
        open={curlModalOpen}
        onClose={() => setCurlModalOpen(false)}
        onFillCurrent={handleFillCurlIntoCurrentTab}
        onImportNewTab={handleImportCurlNewTab}
      />

      {activeTab && (
        <CodeSnippetModal
          open={codeModalOpen}
          request={activeTab.request}
          envVars={activeEnvVars}
          onClose={() => setCodeModalOpen(false)}
        />
      )}

      <ImportExportModal
        open={importExportOpen}
        exportJson={exportCollectionsJson(workspace.collections)}
        onClose={() => setImportExportOpen(false)}
        onImportJson={(raw) => {
          const imported = importCollectionsFromJson(raw);
          setWorkspace((prev) => ({
            ...prev,
            collections: [...prev.collections, ...imported],
          }));
        }}
      />
    </div>
  );
}
