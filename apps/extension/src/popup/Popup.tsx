import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Pin,
  Rabbit,
  RotateCcw,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { DEFAULT_API_BASE_URL, extractDomain } from "@rabbithole/shared";
import { getExclusionReason } from "../lib/exclusions";
import {
  getLastSweep,
  getSettings,
  saveSettings,
  type ExtensionSettings,
  type LastSweepRecord,
} from "../lib/storage";
import {
  getNonSystemTabs,
  sweepSelectedTabs,
  undoLastSweep,
} from "../lib/sweep";

function TabFavicon({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-500" />;
  }

  return (
    <img
      src={src}
      alt={alt}
      width={14}
      height={14}
      className="h-3.5 w-3.5 shrink-0 rounded-sm object-contain"
      onError={() => setFailed(true)}
    />
  );
}

interface ToastState {
  type: "success" | "error";
  text: string;
  dashboardUrl?: string;
}

export function Popup() {
  const [settings, setSettings] = useState<ExtensionSettings>({
    apiBaseUrl: DEFAULT_API_BASE_URL,
    apiKey: "",
    closeTabsOnSweep: true,
  });
  const [openTabs, setOpenTabs] = useState<chrome.tabs.Tab[]>([]);
  const [selectedTabIds, setSelectedTabIds] = useState<Set<number>>(new Set());
  const [lastSweep, setLastSweep] = useState<LastSweepRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [draftUrl, setDraftUrl] = useState<string>(DEFAULT_API_BASE_URL);
  const [draftKey, setDraftKey] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<string | null>(null);

  const [sweeping, setSweeping] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const loadTabsAndSweepState = useCallback(async (preserveSelection = false) => {
    const [tabs, recent] = await Promise.all([
      getNonSystemTabs(),
      getLastSweep(),
    ]);
    setOpenTabs(tabs);
    setLastSweep(recent);

    setSelectedTabIds((prev) => {
      if (preserveSelection && prev.size > 0) {
        const validIds = new Set(
          tabs.map((t) => t.id).filter((id): id is number => typeof id === "number")
        );
        return new Set(Array.from(prev).filter((id) => validIds.has(id)));
      }
      // Checked by default, except pinned tabs and excluded local/mail/calendar/auth/banking tabs
      return new Set(
        tabs
          .filter(
            (t) =>
              !t.pinned &&
              typeof t.id === "number" &&
              getExclusionReason(t.url) === null
          )
          .map((t) => t.id as number)
      );
    });
  }, []);

  useEffect(() => {
    void (async () => {
      const loaded = await getSettings();
      setSettings(loaded);
      setDraftUrl(loaded.apiBaseUrl);
      setDraftKey(loaded.apiKey);
      await loadTabsAndSweepState(false);
    })();
  }, [loadTabsAndSweepState]);

  const selectedTabs = useMemo(
    () =>
      openTabs.filter(
        (t) => typeof t.id === "number" && selectedTabIds.has(t.id)
      ),
    [openTabs, selectedTabIds]
  );

  const allSelected =
    openTabs.length > 0 && selectedTabs.length === openTabs.length;

  function handleToggleTab(tabId: number) {
    setSelectedTabIds((prev) => {
      const next = new Set(prev);
      if (next.has(tabId)) {
        next.delete(tabId);
      } else {
        next.add(tabId);
      }
      return next;
    });
  }

  function handleToggleAll() {
    if (allSelected) {
      setSelectedTabIds(new Set());
    } else {
      setSelectedTabIds(
        new Set(
          openTabs
            .map((t) => t.id)
            .filter((id): id is number => typeof id === "number")
        )
      );
    }
  }

  async function handleToggleCloseOnSweep() {
    const updated = await saveSettings({
      closeTabsOnSweep: !settings.closeTabsOnSweep,
    });
    setSettings(updated);
  }

  async function handleSweep() {
    setSweeping(true);
    setToast(null);
    try {
      const res = await sweepSelectedTabs(selectedTabs, settings);
      const shortId = res.spiralId.slice(0, 8);
      setToast({
        type: "success",
        text: `Swept ${res.tabCount} ${res.tabCount === 1 ? "tab" : "tabs"} into Spiral #${shortId}!`,
        dashboardUrl: settings.apiBaseUrl,
      });
      await loadTabsAndSweepState(!settings.closeTabsOnSweep);
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to sweep spiral.",
      });
    } finally {
      setSweeping(false);
    }
  }

  async function handleUndo() {
    setUndoing(true);
    setToast(null);
    try {
      const reopened = await undoLastSweep();
      setToast({
        type: "success",
        text: `Reopened ${reopened} ${reopened === 1 ? "tab" : "tabs"} from last sweep.`,
      });
      await loadTabsAndSweepState(false);
    } catch (err) {
      setToast({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to undo sweep.",
      });
    } finally {
      setUndoing(false);
    }
  }

  async function handleSaveSettings() {
    const updated = await saveSettings({
      apiBaseUrl: draftUrl,
      apiKey: draftKey,
    });
    setSettings(updated);
    setDraftUrl(updated.apiBaseUrl);
    setConnectionStatus("Saved.");
  }

  async function handleTestConnection() {
    const target = draftUrl.trim().replace(/\/+$/, "") || DEFAULT_API_BASE_URL;
    setConnectionStatus("Checking...");
    try {
      const headers: Record<string, string> = {};
      if (draftKey.trim()) {
        headers.Authorization = `Bearer ${draftKey.trim()}`;
        headers["x-api-key"] = draftKey.trim();
      }
      const res = await fetch(`${target}/api/health`, { headers });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          `HTTP ${res.status}${body.error ? ` — ${body.error}` : ""}`
        );
      }
      setConnectionStatus("Connected to rabbithole API.");
    } catch (err) {
      setConnectionStatus(
        err instanceof Error ? `Error: ${err.message}` : "Connection failed"
      );
    }
  }

  async function handleOpenDashboard(url?: string) {
    await chrome.tabs.create({ url: url ?? settings.apiBaseUrl, active: true });
  }

  return (
    <div className="relative flex w-[380px] flex-col bg-zinc-950 p-4 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-400">
            <Rabbit className="h-4 w-4" />
          </div>
          <div>
            <h1 className="font-mono text-sm font-semibold tracking-tight lowercase text-zinc-100">
              rabbithole
            </h1>
            <p className="text-[11px] text-zinc-500">
              {selectedTabs.length} of {openTabs.length}{" "}
              {openTabs.length === 1 ? "tab" : "tabs"} selected
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleOpenDashboard()}
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
            title="Open dashboard"
          >
            <ExternalLink className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setConnectionStatus(null);
              setDrawerOpen((prev) => !prev);
            }}
            className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-zinc-100"
            title="API settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex flex-col gap-3 pt-3">
        {/* Open Tabs Checklist */}
        <section className="rounded-lg border border-zinc-800/80 bg-zinc-900/40">
          <div className="flex items-center justify-between border-b border-zinc-800/70 px-3 py-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
              Open Tabs ({openTabs.length})
            </span>
            {openTabs.length > 0 && (
              <button
                type="button"
                onClick={handleToggleAll}
                className="text-[11px] font-medium text-violet-400 transition-colors hover:text-violet-300"
              >
                {allSelected ? "Deselect All" : "Select All"}
              </button>
            )}
          </div>

          {openTabs.length === 0 ? (
            <div className="px-3 py-5 text-center text-xs text-zinc-500">
              No sweepable HTTP/HTTPS tabs in this window.
            </div>
          ) : (
            <div className="max-h-[208px] divide-y divide-zinc-800/50 overflow-y-auto">
              {openTabs.map((tab) => {
                const tabId = tab.id!;
                const checked = selectedTabIds.has(tabId);
                const domain = tab.url ? extractDomain(tab.url) : "";
                const title = tab.title?.trim() || tab.url || "Untitled";
                const exclusionReason = getExclusionReason(tab.url);

                return (
                  <label
                    key={tabId}
                    className="flex cursor-pointer items-center gap-2.5 px-3 py-2 transition-colors hover:bg-zinc-800/40"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleTab(tabId)}
                      className="h-3.5 w-3.5 shrink-0 rounded border-zinc-700 bg-zinc-900 accent-violet-500"
                    />
                    <TabFavicon src={tab.favIconUrl} alt={domain} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-zinc-200">
                        {title}
                      </p>
                      <p className="truncate font-mono text-[10px] text-zinc-500">
                        {domain}
                      </p>
                    </div>
                    {exclusionReason && (
                      <span
                        className="inline-flex shrink-0 items-center rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300"
                        title={`Auto-excluded (${exclusionReason}); check to include`}
                      >
                        Excluded
                      </span>
                    )}
                    {tab.pinned && (
                      <span
                        className="inline-flex shrink-0 items-center gap-0.5 rounded border border-zinc-700/70 bg-zinc-800/80 px-1.5 py-0.5 text-[10px] text-zinc-400"
                        title="Pinned tab (unchecked by default)"
                      >
                        <Pin className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}
        </section>

        {/* Primary Action Row: Sweep Spiral + Close Tabs Toggle */}
        <div className="flex items-stretch gap-2">
          <button
            type="button"
            disabled={sweeping || selectedTabs.length === 0}
            onClick={() => void handleSweep()}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sweeping ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sweeping...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Sweep Spiral ({selectedTabs.length})
              </>
            )}
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.closeTabsOnSweep}
            onClick={() => void handleToggleCloseOnSweep()}
            title="Close selected tabs after sweeping"
            className="flex shrink-0 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-2.5 py-2 text-left transition-colors hover:border-zinc-700"
          >
            <div className="flex flex-col">
              <span className="text-[10px] font-medium leading-tight text-zinc-300">
                Close tabs
              </span>
              <span className="text-[10px] leading-tight text-zinc-500">
                {settings.closeTabsOnSweep ? "ON" : "Keep open"}
              </span>
            </div>
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                settings.closeTabsOnSweep ? "bg-violet-600" : "bg-zinc-700"
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  settings.closeTabsOnSweep ? "translate-x-3.5" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>
        </div>

        {/* Undo Last Sweep */}
        <button
          type="button"
          disabled={undoing || !lastSweep}
          onClick={() => void handleUndo()}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {undoing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" />
          )}
          {lastSweep
            ? `Undo Last Sweep (${lastSweep.tabs.length} ${lastSweep.tabs.length === 1 ? "tab" : "tabs"})`
            : "Undo Last Sweep"}
        </button>

        {/* Live Feedback Toast */}
        {toast && (
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
              toast.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="break-words leading-snug">{toast.text}</p>
              {toast.dashboardUrl && (
                <a
                  href={toast.dashboardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    void handleOpenDashboard(toast.dashboardUrl);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-emerald-300 underline decoration-emerald-500/50 underline-offset-2 hover:text-emerald-200"
                >
                  View on Dashboard &rarr;
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="shrink-0 rounded p-0.5 text-zinc-400 hover:text-zinc-200"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <footer className="flex items-center justify-between border-t border-zinc-900 pt-2 text-[11px] text-zinc-500">
          <span className="truncate font-mono">{settings.apiBaseUrl}</span>
          <span>MV3</span>
        </footer>
      </main>

      {drawerOpen && (
        <div className="absolute inset-0 z-10 flex flex-col bg-zinc-950 p-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Backend Settings
            </h2>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex-1 space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs text-zinc-400">
                API Endpoint URL
              </label>
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="http://localhost:3000"
                className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDraftUrl(DEFAULT_API_BASE_URL)}
                  className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-400 hover:text-zinc-200"
                >
                  Local (3000)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs text-zinc-400">
                API Token (optional)
              </label>
              <input
                type="password"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="RABBITHOLE_API_KEY"
                className="w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-violet-500 focus:outline-none"
              />
            </div>

            {connectionStatus && (
              <p className="text-xs text-zinc-400">{connectionStatus}</p>
            )}
          </div>

          <div className="flex gap-2 border-t border-zinc-800 pt-3">
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              className="flex-1 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
            >
              Test Health
            </button>
            <button
              type="button"
              onClick={() => void handleSaveSettings()}
              className="flex-1 rounded-md bg-violet-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
