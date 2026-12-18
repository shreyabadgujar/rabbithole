import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Leaf,
  Pin,
  RotateCcw,
  Settings,
  X,
} from "lucide-react";
import { extractDomain } from "@rabbithole/shared";
import { getExclusionReason } from "../lib/exclusions";
import { DEFAULT_API_BASE_URL, LOCAL_API_BASE_URL } from "../lib/constants";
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
import { BunnyMascot } from "./BunnyMascot";

function TabFavicon({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Globe className="h-3.5 w-3.5 shrink-0 text-[#7C5338]" />;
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

  const excludedCount = useMemo(
    () =>
      openTabs.filter((t) => t.pinned || getExclusionReason(t.url) !== null)
        .length,
    [openTabs]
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
    <div className="relative flex w-[400px] flex-col bg-[#EFE5D5] text-[#261E18]">
      <header className="cedar-banner flex items-center justify-between border-b-2 border-[#8C6239] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <BunnyMascot mood={sweeping ? "sweeping" : "idle"} size={42} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-base font-bold tracking-tight lowercase text-[#FAF3E6]">
                rabbithole
              </h1>
              <span className="rounded-full border border-[#C89D6C] bg-[#F3D5A5] px-2 py-0.5 text-[10px] font-bold text-[#7C4718] shadow-sm">
                {selectedTabs.length}/{openTabs.length} tabs
              </span>
            </div>
            <p className="text-[11px] text-[#FAF3E6]/80">
              {sweeping
                ? "Hopping through your tabs..."
                : "Ready to tidy your burrow?"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleOpenDashboard()}
            className="rounded-full p-1.5 text-[#FAF3E6] transition-all hover:-translate-y-0.5 hover:bg-[#FAF3E6]/15 hover:text-[#F3D5A5]"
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
            className="rounded-full p-1.5 text-[#FAF3E6] transition-all hover:-translate-y-0.5 hover:bg-[#FAF3E6]/15 hover:text-[#F3D5A5]"
            title="API settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex flex-col gap-3 p-4 pt-3">
        {/* Exclusion & Quick-Select Chip Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#BDD0B9] bg-[#E3ECE1] px-3 py-2 shadow-sm">
          <div className="flex items-center gap-1.5 text-[11px] text-[#325033]">
            <span className="h-2 w-2 rounded-full bg-[#3F6240]" />
            <span>
              {excludedCount > 0
                ? `${excludedCount} auto-excluded`
                : "All tabs ready"}
            </span>
          </div>
          {openTabs.length > 0 && (
            <button
              type="button"
              onClick={handleToggleAll}
              className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[#325033] transition-colors hover:bg-[#D3E2D0]"
            >
              {allSelected ? "Deselect All" : "Select All"}
            </button>
          )}
        </div>

        {/* Open Tabs Checklist */}
        <section className="overflow-hidden rounded-2xl border border-[#D6C3A5] bg-[#FAF4E8] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_6px_18px_-8px_rgba(62,39,22,0.22)]">
          {openTabs.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-[#63584E]">
              No sweepable HTTP/HTTPS tabs in this window.
            </div>
          ) : (
            <div className="flex max-h-[208px] flex-col gap-1.5 overflow-y-auto p-2">
              {openTabs.map((tab) => {
                const tabId = tab.id!;
                const checked = selectedTabIds.has(tabId);
                const domain = tab.url ? extractDomain(tab.url) : "";
                const title = tab.title?.trim() || tab.url || "Untitled";
                const exclusionReason = getExclusionReason(tab.url);

                return (
                  <label
                    key={tabId}
                    className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#D6C3A5] bg-[#FAF4E8] px-3 py-2.5 transition-all duration-200 hover:translate-x-0.5 hover:border-[#8C6239] hover:shadow-sm"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleTab(tabId)}
                      className="tab-checkbox"
                    />
                    <TabFavicon src={tab.favIconUrl} alt={domain} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#261E18]">
                        {title}
                      </p>
                      <p className="truncate font-mono text-[10px] text-[#63584E]">
                        {domain}
                      </p>
                    </div>
                    {exclusionReason && (
                      <span
                        className="inline-flex shrink-0 items-center rounded-full border border-[#C89D6C] bg-[#F3D5A5] px-2 py-0.5 text-[10px] font-semibold text-[#7C4718]"
                        title={`Auto-excluded (${exclusionReason}); check to include`}
                      >
                        Excluded
                      </span>
                    )}
                    {tab.pinned && (
                      <span
                        className="inline-flex shrink-0 items-center rounded-full border border-[#C89D6C] bg-[#F3D5A5] px-1.5 py-0.5 text-[10px] text-[#7C4718]"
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

        {/* Primary Action Row: Gather & Hop Into Burrow + Close Tabs Toggle */}
        <div className="flex items-stretch gap-2">
          <button
            type="button"
            disabled={sweeping || selectedTabs.length === 0}
            onClick={() => void handleSweep()}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#3F6240] to-[#325033] px-4 py-2.5 text-xs font-bold text-[#FAF4E8] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_10px_rgba(50,80,51,0.24)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#496F4A] hover:to-[#325033] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sweeping ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Hopping Into Burrow...
              </>
            ) : (
              <>
                <Leaf className="h-4 w-4 text-[#F3D5A5]" />
                Gather &amp; Hop Into Burrow ({selectedTabs.length})
              </>
            )}
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.closeTabsOnSweep}
            onClick={() => void handleToggleCloseOnSweep()}
            title="Close selected tabs after sweeping"
            className="flex shrink-0 items-center gap-2 rounded-full border border-[#D6C3A5] bg-[#FAF4E8] px-3 py-2 text-left shadow-sm transition-all hover:border-[#8C6239] hover:shadow-md"
          >
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold leading-tight text-[#261E18]">
                Close tabs
              </span>
              <span className="text-[10px] leading-tight text-[#63584E]">
                {settings.closeTabsOnSweep ? "ON" : "Keep"}
              </span>
            </div>
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                settings.closeTabsOnSweep ? "bg-[#3F6240]" : "bg-[#D6C3A5]"
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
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
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#C8AF8B] bg-[#F5ECDC] px-3 py-2 text-xs font-semibold text-[#593A24] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#EADBC4] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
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
            className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
              toast.type === "success"
                ? "border-[#BDD0B9] bg-[#E3ECE1] text-[#325033]"
                : "border-[#C89D6C] bg-[#F2EAE1] text-[#7C4718]"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="break-words font-medium leading-snug">
                {toast.text}
              </p>
              {toast.dashboardUrl && (
                <a
                  href={toast.dashboardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.preventDefault();
                    void handleOpenDashboard(toast.dashboardUrl);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-[#325033] underline decoration-[#8C6239] underline-offset-2 hover:text-[#3F6240]"
                >
                  View on Dashboard &rarr;
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="shrink-0 rounded-full p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <footer className="flex items-center justify-between border-t border-[#D6C3A5] pt-2 text-[11px] text-[#63584E]">
          <span className="truncate font-mono">{settings.apiBaseUrl}</span>
          <span>MV3</span>
        </footer>
      </main>

      {drawerOpen && (
        <div className="absolute inset-0 z-10 flex flex-col bg-[#EFE5D5] p-4">
          <div className="flex items-center justify-between border-b border-[#D6C3A5] pb-3">
            <h2 className="font-serif text-sm font-bold tracking-wide text-[#593A24]">
              Backend Settings
            </h2>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-full p-1 text-[#63584E] hover:bg-[#EADBC4] hover:text-[#261E18]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex-1 space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#63584E]">
                API Endpoint URL
              </label>
              <input
                type="url"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder={DEFAULT_API_BASE_URL}
                className="w-full rounded-xl border border-[#D6C3A5] bg-[#FAF4E8] px-3 py-2 font-mono text-xs text-[#261E18] focus:border-[#3F6240] focus:outline-none focus:ring-2 focus:ring-[#3F6240]/20"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDraftUrl(LOCAL_API_BASE_URL)}
                  className="rounded-full border border-[#C8AF8B] bg-[#F5ECDC] px-2.5 py-0.5 font-mono text-[10px] text-[#593A24] hover:border-[#8C6239] hover:bg-[#EADBC4]"
                >
                  Local (3000)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#63584E]">
                API Token (optional)
              </label>
              <input
                type="password"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="RABBITHOLE_API_KEY"
                className="w-full rounded-xl border border-[#D6C3A5] bg-[#FAF4E8] px-3 py-2 font-mono text-xs text-[#261E18] focus:border-[#3F6240] focus:outline-none focus:ring-2 focus:ring-[#3F6240]/20"
              />
            </div>

            {connectionStatus && (
              <p className="text-xs font-medium text-[#63584E]">
                {connectionStatus}
              </p>
            )}
          </div>

          <div className="flex gap-2 border-t border-[#D6C3A5] pt-3">
            <button
              type="button"
              onClick={() => void handleTestConnection()}
              className="flex-1 rounded-full border border-[#C8AF8B] bg-[#F5ECDC] px-3 py-2 text-xs font-semibold text-[#593A24] hover:bg-[#EADBC4]"
            >
              Test Health
            </button>
            <button
              type="button"
              onClick={() => void handleSaveSettings()}
              className="flex-1 rounded-full bg-[#3F6240] px-3 py-2 text-xs font-semibold text-[#FAF4E8] shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#325033] active:scale-[0.98]"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
