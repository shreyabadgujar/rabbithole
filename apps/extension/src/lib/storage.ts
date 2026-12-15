import { DEFAULT_API_BASE_URL } from "@rabbithole/shared";

export interface ExtensionSettings {
  apiBaseUrl: string;
  apiKey: string;
  ignorePinnedTabs: boolean;
}

export interface SweptTabRecord {
  url: string;
  title: string;
  pinned: boolean;
}

export interface LastSweepRecord {
  spiralId: string;
  sweptAt: string;
  tabs: SweptTabRecord[];
}

export async function getSettings(): Promise<ExtensionSettings> {
  const stored = await chrome.storage.local.get([
    "apiBaseUrl",
    "apiKey",
    "ignorePinnedTabs",
  ]);

  return {
    apiBaseUrl:
      typeof stored.apiBaseUrl === "string" && stored.apiBaseUrl.trim()
        ? stored.apiBaseUrl.trim().replace(/\/+$/, "")
        : DEFAULT_API_BASE_URL,
    apiKey: typeof stored.apiKey === "string" ? stored.apiKey : "",
    ignorePinnedTabs:
      typeof stored.ignorePinnedTabs === "boolean"
        ? stored.ignorePinnedTabs
        : true,
  };
}

export async function saveSettings(
  partial: Partial<ExtensionSettings>
): Promise<ExtensionSettings> {
  const current = await getSettings();
  const next: ExtensionSettings = {
    apiBaseUrl:
      partial.apiBaseUrl !== undefined
        ? partial.apiBaseUrl.trim().replace(/\/+$/, "") ||
          DEFAULT_API_BASE_URL
        : current.apiBaseUrl,
    apiKey: partial.apiKey !== undefined ? partial.apiKey.trim() : current.apiKey,
    ignorePinnedTabs:
      partial.ignorePinnedTabs !== undefined
        ? partial.ignorePinnedTabs
        : current.ignorePinnedTabs,
  };

  await chrome.storage.local.set(next);
  return next;
}

export async function getLastSweep(): Promise<LastSweepRecord | null> {
  const stored = await chrome.storage.local.get("lastSweep");
  const candidate = stored.lastSweep as LastSweepRecord | undefined;
  if (!candidate || !Array.isArray(candidate.tabs) || candidate.tabs.length === 0) {
    return null;
  }
  return candidate;
}

export async function saveLastSweep(record: LastSweepRecord): Promise<void> {
  await chrome.storage.local.set({ lastSweep: record });
}

export async function clearLastSweep(): Promise<void> {
  await chrome.storage.local.remove("lastSweep");
}
