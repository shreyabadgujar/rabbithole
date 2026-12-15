import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pin,
  Rabbit,
  RotateCcw,
  Settings,
  Sparkles,
  X,
} from "lucide-react";
import { DEFAULT_API_BASE_URL } from "@rabbithole/shared";
import {
  getLastSweep,
  getSettings,
  saveSettings,
  type ExtensionSettings,
  type LastSweepRecord,
} from "../lib/storage";
import { getEligibleTabs, sweepSpiral, undoLastSweep } from "../lib/sweep";

export function Popup() {
  const [settings, setSettings] = useState<ExtensionSettings>({
    apiBaseUrl: DEFAULT_API_BASE_URL,
    apiKey: "",
    ignorePinnedTabs: true,
  });
  const [eligibleCount, setEligibleCount] = useState<number>(0);
  const [lastSweep, setLastSweep] = useState<LastSweepRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [draftUrl, setDraftUrl] = useState<string>(DEFAULT_API_BASE_URL);
  const [draftKey, setDraftKey] = useState("");
  const [connectionStatus, setConnectionStatus] = useState<string | null>(null);

  const [sweeping, setSweeping] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const refreshState = useCallback(async (ignorePinned: boolean) => {
    const [tabs, recent] = await Promise.all([
      getEligibleTabs(ignorePinned),
      getLastSweep(),
    ]);
    setEligibleCount(tabs.length);
    setLastSweep(recent);
  }, []);

  useEffect(() => {
    void (async () => {
      const loaded = await getSettings();
      setSettings(loaded);
      setDraftUrl(loaded.apiBaseUrl);
      setDraftKey(loaded.apiKey);
      await refreshState(loaded.ignorePinnedTabs);
    })();
  }, [refreshState]);

  async function handleToggleIgnorePinned() {
    const nextValue = !settings.ignorePinnedTabs;
    const updated = await saveSettings({ ignorePinnedTabs: nextValue });
    setSettings(updated);
    await refreshState(updated.ignorePinnedTabs);
  }

  async function handleSweep() {
    setSweeping(true);
    setStatusMessage(null);
    try {
      const res = await sweepSpiral(settings);
      setStatusMessage({
        type: "success",
        text: `Swept ${res.tabCount} ${res.tabCount === 1 ? "tab" : "tabs"} into spiral ${res.spiralId.slice(0, 8)}.`,
      });
      await refreshState(settings.ignorePinnedTabs);
    } catch (err) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to sweep spiral.",
      });
    } finally {
      setSweeping(false);
    }
  }

  async function handleUndo() {
    setUndoing(true);
    setStatusMessage(null);
    try {
      const reopened = await undoLastSweep();
      setStatusMessage({
        type: "success",
        text: `Reopened ${reopened} ${reopened === 1 ? "tab" : "tabs"} from last sweep.`,
      });
      await refreshState(settings.ignorePinnedTabs);
    } catch (err) {
      setStatusMessage({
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
      const res = await fetch(`${target}/api/health`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setConnectionStatus("Connected to rabbithole API.");
    } catch (err) {
      setConnectionStatus(
        err instanceof Error ? `Error: ${err.message}` : "Connection failed"
      );
    }
  }

  async function handleOpenDashboard() {
    await chrome.tabs.create({ url: settings.apiBaseUrl, active: true });
  }

  return (
    <div className="relative flex min-h-[320px] w-[360px] flex-col bg-zinc-950 p-4 text-zinc-100">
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
              {eligibleCount} {eligibleCount === 1 ? "tab" : "tabs"} ready to
              sweep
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

      <main className="flex flex-1 flex-col justify-between gap-4 pt-4">
        <div className="space-y-3">
          <button
            type="button"
            disabled={sweeping || eligibleCount === 0}
            onClick={() => void handleSweep()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sweeping ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Extracting &amp; Sweeping...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Sweep Spiral ({eligibleCount})
              </>
            )}
          </button>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-900/50 px-3 py-2.5 text-xs">
            <span className="flex items-center gap-2 text-zinc-300">
              <Pin className="h-3.5 w-3.5 text-zinc-500" />
              Ignore Pinned Tabs
            </span>
            <input
              type="checkbox"
              checked={settings.ignorePinnedTabs}
              onChange={() => void handleToggleIgnorePinned()}
              className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-violet-500"
            />
          </label>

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
            Undo Last Sweep
            {lastSweep ? ` (${lastSweep.tabs.length})` : ""}
          </button>
        </div>

        {statusMessage && (
          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              statusMessage.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {statusMessage.type === "success" && (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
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
